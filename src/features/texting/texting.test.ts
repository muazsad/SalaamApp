// The words of texts, how long they are, and how replies are read.
import { help, MOST_PARTS, partsOf, plain, readReply, stopped, textOf, twilioKnows } from '../../../supabase/functions/_shared/texting';
import { describeDay } from '../../../supabase/functions/_shared/describe';

const school_name = 'Salaam Institute';
const absence = { kind: 'absence' as const, school_name, title: 'Yusuf is absent today', body: 'If you think this is a mistake, please contact the school.' };

test('each text, as section 23 of the spec has it', () => {
  expect(textOf({ kind: 'confirmation', school_name, title: null, body: null })).toBe(
    "Salaam Institute: You're signed up for texts about your child's school day, such as absences. Message frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to cancel.",
  );
  expect(textOf(absence)).toBe('Salaam Institute: Yusuf is absent today. If you think this is a mistake, please contact the school. Reply STOP to opt out.');
  expect(textOf({ kind: 'absence_correction', school_name, title: 'Yusuf is at school', body: 'Arrived late today.' })).toBe('Salaam Institute: Yusuf is at school. Arrived late today.');
  expect(textOf({ kind: 'daily_record', school_name, title: 'Yusuf, Wednesday 6 January', body: 'Sabaq: An-Nisa 75 to 76. Good\nUstadh Kareem: Fluent today.' })).toBe(
    'Salaam Institute: Yusuf, Wednesday 6 January\nSabaq: An-Nisa 75 to 76. Good\nUstadh Kareem: Fluent today.\nReply STOP to opt out.',
  );
});

test('every text and every answer begins with the name of the school', () => {
  for (const kind of ['confirmation', 'absence', 'absence_correction', 'daily_record'] as const) {
    expect(textOf({ ...absence, kind, school_name: ' Salaam Institute ' })).toMatch(/^Salaam Institute: \S/);
  }
  expect(stopped(school_name)).toMatch(/^Salaam Institute: You are unsubscribed/);
  expect(help(school_name, ' office@school.example ')).toBe(
    'Salaam Institute: For help with our texts, contact the school: office@school.example. Message frequency varies. Msg & data rates may apply. Reply STOP to cancel.',
  );
  expect(help(school_name, null)).toContain('contact the school. Message');
});

describe('how long a text is', () => {
  test.each([
    ['160 letters', 'a'.repeat(160), 1],
    ['161 letters', 'a'.repeat(161), 2],
    ['two full parts', 'a'.repeat(306), 2],
    ['one more', 'a'.repeat(307), 3],
    ['signs that count twice', '€'.repeat(81), 2],
    ['70 Arabic letters', 'ق'.repeat(70), 1],
    ['71 Arabic letters', 'ق'.repeat(71), 2],
    ['one Arabic letter makes all of it cost more', `${'a'.repeat(133)}ق`, 2],
  ])('%s', (_, text, parts) => expect(partsOf(text)).toBe(parts));

  test('an absence is one part, also with a long name', () => {
    expect(partsOf(textOf(absence))).toBe(1);
    expect(partsOf(textOf({ ...absence, title: 'Abdurrahman Example-Examplesson is absent today' }))).toBe(1);
  });

  test('typographic signs become plain ones, and letters stay', () => {
    expect(plain('“He’s – well…”\u00a0José, Zoë, قرآن')).toBe('"He\'s - well..." José, Zoë, قرآن');
    expect(partsOf(textOf({ ...absence, title: 'Mu’adh is absent today' }))).toBe(1);
  });

  test.each([['a'], ['ق'], ['😀'], ['word ']])('a long note of %s is cut, and the text says where the rest is', (letter) => {
    const cut = textOf({ kind: 'daily_record', school_name, title: 'Yusuf, Wednesday 6 January', body: `Sabaq: An-Nisa 75. Good\nUstadh Kareem: ${letter.repeat(700)}` });
    expect(partsOf(cut)).toBeLessThanOrEqual(MOST_PARTS);
    expect(cut).toMatch(/\.\.\. Ask the school for the rest\.\nReply STOP to opt out\.$/);
    expect(cut).toContain('An-Nisa 75. Good');
    expect(cut).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/); // no letter is cut in half
  });

  test('a day of four lessons and a short note is not cut', () => {
    const lesson = { slot: 1, result: 'good' as const, note: null, teacher: 'Ustadh Kareem' };
    const body = describeDay(
      [
        { ...lesson, kind: 'sabaq', start_surah: 1, start_ayah: 1, end_surah: 1, end_ayah: 7, note: 'Fluent sabaq today. Please listen to the first half of Juz 2 at home tonight.' },
        { ...lesson, kind: 'sabaq_para', juz: 5, page_from: 82, page_to: 89 },
        { ...lesson, kind: 'dhor', juz: 2, quarters: [1, 2] },
        { ...lesson, kind: 'dhor', slot: 2, juz: 3, quarters: [1, 2, 3, 4] },
      ],
      ['Al-Fatihah'],
    );
    const text = textOf({ kind: 'daily_record', school_name, title: 'Yusuf, Wednesday 6 January', body });
    expect(text).toContain(body);
    expect(partsOf(text)).toBe(2);
  });
});

describe('what a reply asks for', () => {
  test.each([
    ...['STOP', 'stop', ' Stop. ', 'STOP!!', 'StopAll', 'stop all', 'UNSUBSCRIBE', 'end', 'Quit', 'CANCEL', 'revoke', 'OptOut', 'opt out', 'Please opt me out', 'opt-out'],
    ...['please stop', 'Stop texting me', 'STOP THESE MESSAGES PLEASE', 'Stop stop stop', 'stop, thank you', 'Cancel texts to my phone', '\nSTOP\n'],
  ])('"%s" stops the texts', (reply) => expect(readReply(reply)).toBe('stop'));
  test.each(['START', 'start', 'Unstop', ' start. '])('"%s" starts them', (reply) => expect(readReply(reply)).toBe('start'));
  test.each(['HELP', 'help', 'Help?', 'info'])('"%s" asks for help', (reply) => expect(readReply(reply)).toBe('help'));
  test.each([
    ...['', ' ', '👍', 'ok', 'Thank you', 'yes', 'He will stop by the office', 'Please do not stop', "Don't stop", 'start stop watch', 'When does school end?', 'Is this the end of term'],
    ...['Please start', 'Can you help me', 'nonstop', 'Yusuf is sick, please cancel his test', 'لا'],
  ])('"%s" is none of these', (reply) => expect(readReply(reply)).toBeNull());

  test('which ones Twilio answers by itself', () => {
    expect(['STOP', 'stop ', 'Unsubscribe', 'START', 'optout'].every(twilioKnows)).toBe(true);
    expect(['stop texting me', 'STOP.', 'HELP', 'opt out', ''].some(twilioKnows)).toBe(false);
  });
});
