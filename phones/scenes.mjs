// Scratch only. Every screen and every state.
const P = '00000000-0000-4000-8000-0000000';
const S = (n) => `${P}003${String(n).padStart(2, '0')}`;
const C1 = `${P}00201`, C2 = `${P}00202`, C3 = `${P}00203`;
const COURSE = { english: `${P}00401`, math: `${P}00402`, science: `${P}00403`, social: `${P}00404` };
const PERSON = { admin: `${P}00001`, kareem: `${P}00002`, maryam: `${P}00003`, parent: `${P}00101` };
const SCHEDULE = `${P}00401`;
const ANNOUNCEMENT = `${P}00602`;
const TODAY = () => globalThis.schoolToday;
const yesterday = () => new Date(Date.parse(TODAY()) - 86400000).toISOString().slice(0, 10);
const KAREEM = 'kareem@example.com', MARYAM = 'maryam@example.com', ADMIN = 'admin@example.com', PARENT = 'parent01@example.com', START = 'start@example.com';
const LONG = 'The whole portion was fluent, but the long vowels in the third ayah need care. Please listen to it twice tonight, and once before school.';

const record = (student, kind, { slot = 1, classId = C1, day = TODAY() } = {}) => `/staff/record/${S(student)}?classId=${classId}&day=${day}&kind=${kind}&slot=${slot}`;
const has = (...names) => new RegExp(names.join('|'));

/** Loading and failing, for a screen that opens over another one. */
const states = (name, as, home, to, seen, only) => ({
  name: `${name}-states`, as,
  run: async (app) => {
    await app.see(home);
    app.mode('hold', only && { only });
    await app.ask('go', { to: typeof to === 'function' ? to() : to });
    await app.sleep(700);
    await app.shot(`${name}-loading`, { max: 1 });
    app.mode('offline', only && { only });
    await app.see(seen);
    await app.shot(`${name}-error`);
  },
});
/** The same for a home screen, which is there when the app opens. */
const homeStates = (name, as, view, seen, to) => ({
  name: `${name}-states`, as, store: { 'last-view': view },
  before: (app) => to ? undefined : app.mode('hold'),
  run: async (app) => {
    if (to) { await app.see(to.home); app.mode('hold'); await app.ask('clear'); await app.ask('tab', { to: to.href }); }
    await app.sleep(1500);
    await app.shot(`${name}-loading`, { max: 1 });
    app.mode('offline');
    await app.see(seen);
    await app.shot(`${name}-error`);
  },
});

const WHO = (n) => `/staff/manage/people/${P}001${String(n).padStart(2, '0')}`;
export const FLOWS = [
  { name: 'agreed', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.go(WHO(1)); await app.see('Agreed on'); await app.shot('agreed');
    await app.press('Stop the texts'); await app.sleep(400); await app.shot('agreed-question'); await app.press('Keep the agreement');
    app.mode('offline', { only: /end_text_agreement/ }); await app.press('Stop the texts'); await app.sleep(400); await app.ask('press', { label: 'Stop the texts' }); await app.see('Not saved'); await app.shot('agreed-not-saved');
  } },
  { name: 'form', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.go(WHO(4)); await app.see('have not agreed'); await app.shot('none');
    await app.press('Record an agreement'); await app.sleep(300); await app.shot('form');
    await app.press('Choose the day'); await app.sleep(600); await app.shot('form-month'); await app.press('The month before');
    const { presses } = await app.ask('report'); await app.press(presses.filter(({ label }) => / 15 /.test(label))[0].label); await app.sleep(400);
    await app.press('The enrollment form'); await app.press('January 2027, with the day'); await app.shot('form-filled');
    app.mode('offline'); await app.press('Save the agreement'); await app.see('Not saved'); await app.shot('form-not-saved');
    await app.press('Cancel'); await app.sleep(300); await app.shot('form-leave');
  } },
  { name: 'others', as: ADMIN, run: async (app) => {
    await app.see('Class 3');
    for (const [n, name] of [[2, 'stopped'], [3, 'failed'], [5, 'new-number'], [6, 'no-number'], [7, 'another-country']]) { await app.go(WHO(n)); await app.see('Texts'); await app.sleep(500); await app.shot(name); }
  } },
  states('texts', ADMIN, 'Class 3', WHO(1), 'Could not load whether', /text_status/),
];
