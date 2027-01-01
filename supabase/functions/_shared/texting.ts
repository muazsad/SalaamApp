// The words of texts, and how replies are read, from section 23 of docs/SPEC.md. Nothing here knows about Twilio's
// server or the database, and it imports nothing.

export type TextKind = 'confirmation' | 'absence' | 'absence_correction' | 'daily_record';

/** What the queue hands out. The title and the body are those of the app's message, and empty for a confirmation. */
export type DueText = { kind: TextKind; school_name: string; title: string | null; body: string | null };

const HOW_TO_STOP = 'Reply STOP to opt out.';

/** One text, whole. Every one begins with the school's name. */
export function textOf({ kind, school_name, title, body }: DueText): string {
  const school = `${school_name.trim()}:`;
  switch (kind) {
    case 'confirmation':
      return plain(
        `${school} You're signed up for texts about your child's school day, such as absences. Message frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to cancel.`,
      );
    case 'absence':
      return plain(`${school} ${title}. ${body} ${HOW_TO_STOP}`);
    case 'absence_correction':
      return plain(`${school} ${title}. ${body}`);
    case 'daily_record':
      return fitToParts(plain(`${school} ${title}\n${body}`), `\n${HOW_TO_STOP}`);
  }
}

// Length ------------------------------------------------------------------------

/** A text with one letter outside this set is billed by 70 letters a part, and otherwise by 160. */
const GSM =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM_DOUBLE = '^{}\\[~]|€';
const PLAIN: Record<string, string> = { '‘': "'", '’': "'", 'ʼ': "'", 'ʿ': "'", 'ʾ': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '\u00a0': ' ', '\u202f': ' ' };

/** Typographic signs as plain ones. Letters stay as they are: a name is never spelled differently to save money. */
export const plain = (text: string): string => text.normalize('NFC').replace(/[‘’ʼʿʾ“”–—…\u00a0\u202f]/g, (sign) => PLAIN[sign]);

/** How many parts a text is billed as. */
export function partsOf(text: string): number {
  const letters = [...text];
  if (letters.every((letter) => GSM.includes(letter) || GSM_DOUBLE.includes(letter))) {
    const length = letters.reduce((sum, letter) => sum + (GSM_DOUBLE.includes(letter) ? 2 : 1), 0);
    return length <= 160 ? 1 : Math.ceil(length / 153);
  }
  return text.length <= 70 ? 1 : Math.ceil(text.length / 67);
}

export const MOST_PARTS = 4;
const THE_REST = '... Ask the school for the rest.';

/** Long notes are cut at a word, and the text says so. What it ends with is always there. */
function fitToParts(text: string, end: string): string {
  if (partsOf(text + end) <= MOST_PARTS) return text + end;
  const letters = [...text];
  let [fits, tooMany] = [0, letters.length];
  while (tooMany - fits > 1) {
    const half = Math.floor((fits + tooMany) / 2);
    if (partsOf(letters.slice(0, half).join('') + THE_REST + end) <= MOST_PARTS) fits = half;
    else tooMany = half;
  }
  return letters.slice(0, fits).join('').replace(/\s+\S*$/, '') + THE_REST + end;
}

// Replies -------------------------------------------------------------------------

export type Word = 'stop' | 'start' | 'help';

/** The words that Twilio knows, and answers by itself. */
const STOPS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'REVOKE', 'OPTOUT'];
const STARTS = ['START', 'UNSTOP'];
/** What may stand around one of those in a sentence that can only mean "stop texting me". */
const AROUND = 'PLEASE THANKS THANK YOU TEXTING TEXT TEXTS MESSAGING MESSAGE MESSAGES SENDING ALL THE THESE THIS IT NOW ME MY PHONE NUMBER TO FROM'.split(' ');

/**
 * What a reply asks for, or null when it is anything else. "Stop.", "please stop texting me" and "opt out" stop the
 * texts. "He will stop by the office" does not, because every word has to be one that is expected here.
 */
export function readReply(body: string): Word | null {
  const words = body.toUpperCase().replace(/['’]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim().replace(/\bOPT (ME )?OUT\b/g, 'OPTOUT').split(' ');
  if (words.some((word) => STOPS.includes(word)) && words.every((word) => STOPS.includes(word) || AROUND.includes(word))) return 'stop';
  if (words.length !== 1) return null;
  if (STARTS.includes(words[0])) return 'start';
  return words[0] === 'HELP' || words[0] === 'INFO' ? 'help' : null;
}

/** Whether Twilio stops a number for this reply, and answers it, also without any setting. Case and spaces around it do not matter. */
export const twilioKnows = (body: string): boolean => [...STOPS, ...STARTS].includes(body.trim().toUpperCase());

export const stopped = (school_name: string): string =>
  plain(`${school_name.trim()}: You are unsubscribed from our texts, including those about absences. No more texts will be sent. Reply START and contact the school to sign up again.`);

export const help = (school_name: string, contact: string | null): string =>
  plain(`${school_name.trim()}: For help with our texts, contact the school${contact ? `: ${contact.trim()}` : ''}. Message frequency varies. Msg & data rates may apply. Reply STOP to cancel.`);
