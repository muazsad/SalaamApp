/** One line of a text as the phone laid it out. */
export type TextLine = { text: string; width: number };

/** About how wide the letters of our fonts are at their widest, in times the size of the text. */
const LETTER = 0.62;

const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;
/** An email address has no place to go on to the next line, and may do so anywhere. */
const isAddress = (word: string) => word.includes('@');

/** Whether a word of this text may be too long for a room this wide. Most texts need no closer look. */
export function mayBreak(text: string, size: number, room: number): boolean {
  return text.split(/[\s-]+/).some((word) => !isAddress(word) && word.length * size * LETTER > room);
}

/**
 * How much smaller a text has to be for its longest word to fit on a line, such as 0.8. It is 1 when no
 * word was broken. A phone only breaks a word that is longer than a whole line.
 */
export function wordFit(text: string, lines: readonly TextLine[]): number {
  const isCut = cuts(text, lines);
  let fit = 1;
  for (let n = 0; n < lines.length; n += 1) {
    if (!isCut[n]) continue;
    const room = lines[n].width; // the word filled this line
    let needed = widthOf(lines[n], lastWord);
    let word = lastWord(lines[n].text);
    while (isCut[n]) {
      n += 1;
      needed += widthOf(lines[n], firstWord);
      word += firstWord(lines[n].text);
    }
    if (needed > room && !isAddress(word)) fit = Math.min(fit, room / needed);
  }
  return fit;
}

/** For each line, whether it ends in the middle of a word. Not every phone keeps the space at the end of a line. */
function cuts(text: string, lines: readonly TextLine[]): boolean[] {
  let end = 0;
  return lines.map((line, n) => {
    end = text.indexOf(line.text.trim(), end) + line.text.trim().length;
    return n < lines.length - 1 && LETTER_OR_NUMBER.test(text.charAt(end - 1)) && LETTER_OR_NUMBER.test(text.charAt(end));
  });
}

const firstWord = (text: string) => text.trim().split(/\s+/)[0];
const lastWord = (text: string) => text.trim().split(/\s+/).at(-1) ?? '';
const widthOf = ({ text, width }: TextLine, part: (text: string) => string) => (width * part(text).length) / Math.max(1, text.trim().length);
