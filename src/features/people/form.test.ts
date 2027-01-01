import { changesSince, hasLeft, isChanged, LAST_QUARTER, linksToSave, missingFromBreak, missingFromSettings, onlyClass, quartersOf, readDetails, readPhone, clockText, phoneText, settingsToSave, sortBreaks, startingOn, startTeaching, teachersToChoose, tidyName, timeOf, toggled, WEEKDAYS, withAll, zonesToChoose, studentsToChoose } from './form';
import type { ManagedStudent, Person, Settings } from './types';

test.each([
  ['(413) 555-0123', '+14135550123'],
  ['413.555.0123', '+14135550123'],
  ['1 413 555 0123', '+14135550123'],
  ['+1 (413) 555-0123', '+14135550123'],
  ['+44 20 7946 0123', '+442079460123'],
  ['555-0123', null],
  ['0135550123', null],
  ['44 20 7946 0123', null],
  ['+0 123 456 789', null],
  ['413 555 0123 ext. 4', null],
  ['', null],
])('a phone number typed as "%s" is saved as %s', (typed, saved) => {
  expect(readPhone(typed)).toBe(saved);
});

test('a phone number is shown the way it is written here', () => {
  expect(phoneText('+14135550123')).toBe('(413) 555-0123');
  expect(phoneText('+442079460123')).toBe('+442079460123');
  expect(readPhone(phoneText('+14135550123'))).toBe('+14135550123');
});

test('names lose spaces around and doubled inside', () => {
  expect(tidyName('  Yusuf   Example ')).toBe('Yusuf Example');
});

describe('who someone is', () => {
  const draft = { name: ' Amina Example ', email: ' Amina@Example.com ', phone: '' };

  test('is tidied', () => {
    expect(readDetails(draft, { email: true })).toEqual({ details: { full_name: 'Amina Example', email: 'amina@example.com', phone: null } });
  });
  test('a parent may have only a phone number, but staff need an email', () => {
    const onlyPhone = { ...draft, email: ' ', phone: '413 555 0123' };
    expect(readDetails(onlyPhone, { email: false })).toEqual({ details: { full_name: 'Amina Example', email: null, phone: '+14135550123' } });
    expect(readDetails(onlyPhone, { email: true })).toEqual({ problems: { email: 'An email is needed to sign in.' } });
  });
  test('says everything that is wrong at once', () => {
    const wrong = readDetails({ name: ' ', email: 'amina', phone: '12' }, { email: false });
    expect(Object.keys('problems' in wrong ? wrong.problems : {})).toEqual(['name', 'email', 'phone']);
    expect(readDetails({ name: 'Amina', email: '', phone: '' }, { email: false })).toHaveProperty('problems.email');
  });
});

test('only what was added or taken away is sent', () => {
  expect(linksToSave(['a', 'b'], ['b', 'c'])).toEqual({ add: ['c'], remove: ['a'] });
  expect(toggled(['a'], 'b')).toEqual(['a', 'b']);
  expect(toggled(['a', 'b'], 'a')).toEqual(['b']);
  expect(withAll(['a', 'c'], ['a', 'b'])).toEqual(['a', 'c', 'b']); // some were missing
  expect(withAll(['a', 'c', 'b'], ['a', 'b'])).toEqual(['c']); // all were there
});

test('a form is changed only when what it would save is', () => {
  const opened = { name: 'A', ids: ['1', '2'], on: true };
  expect(isChanged(opened, { ...opened, ids: ['2', '1'] })).toBe(false);
  expect(isChanged(opened, { ...opened, ids: ['1'] })).toBe(true);
  expect(isChanged(opened, { ...opened, on: false })).toBe(true);
});

test('the only class is chosen already', () => {
  expect(onlyClass([{ id: 'a', name: 'A' }])).toBe('a');
  expect(onlyClass([])).toBeNull();
  expect(onlyClass([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }])).toBeNull();
});

test('a student who has left can stay linked, but not be chosen anew', () => {
  const student = (id: string, left_on: string | null): ManagedStudent => ({ id, full_name: id, class_id: 'a', left_on });
  const students = [student('here', null), student('gone', '2026-12-30'), student('leaving', '2026-12-31')];
  expect(students.map((one) => hasLeft(one, '2026-12-30'))).toEqual([false, true, false]);
  expect(studentsToChoose(students, [], '2026-12-30').map(({ id }) => id)).toEqual(['here', 'leaving']);
  expect(studentsToChoose(students, ['gone'], '2026-12-30')).toHaveLength(3);
});

describe('school settings', () => {
  const settings: Settings = { school_name: 'School', time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], daily_message_at: '17:00:00', absence_alert_minutes: 60, study_days_per_year: 200 };

  test('the message time moves by a quarter of an hour', () => {
    expect(quartersOf('17:00:00')).toBe(68);
    expect(timeOf(69)).toBe('17:15:00');
    expect([timeOf(0), timeOf(LAST_QUARTER)]).toEqual(['00:00:00', '23:45:00']);
    expect(timeOf(quartersOf('17:10:00'))).toBe('17:10:00'); // one that was set some other way
    expect(timeOf(quartersOf('17:10:00') + 1)).toBe('17:25:00');
    expect(['00:00:00', '09:05:00', '12:30:00', '17:00:00', '23:45:00'].map(clockText)).toEqual(['12:00 am', '9:05 am', '12:30 pm', '5:00 pm', '11:45 pm']);
  });
  test('needs a name and at least one school day', () => {
    expect(missingFromSettings(settings)).toBeNull();
    expect(missingFromSettings({ ...settings, school_name: '  ' })).toBe('Enter the name of the school');
    expect(missingFromSettings({ ...settings, school_days: [] })).toBe('Choose the school days');
    expect(settingsToSave({ ...settings, school_name: ' A  B ', school_days: [6, 1] })).toMatchObject({ school_name: 'A B', school_days: [1, 6] });
  });
  test('the days are numbered from Monday, 1, to Sunday, 7', () => {
    expect(WEEKDAYS[0]).toEqual({ day: 1, name: 'Monday' });
    expect(WEEKDAYS[6]).toEqual({ day: 7, name: 'Sunday' });
  });
  test("the school's own time zone can always be chosen", () => {
    expect(zonesToChoose('America/New_York')).toHaveLength(7);
    expect(zonesToChoose('Europe/London')[0]).toEqual({ zone: 'Europe/London', name: 'Europe/London' });
  });
});

test('a new teacher is active and no admin, and only teachers who work here can be given a class', () => {
  expect(startTeaching()).toEqual({ display_name: '', is_admin: false, is_active: true, class_ids: [] });
  const someone = (id: string, is_active: boolean | null) =>
    ({ id, staff: is_active === null ? null : { display_name: id, is_admin: false, is_active, class_ids: [] } }) as unknown as Person;
  const people = [someone('here', true), someone('gone', false), someone('still in this class', false), someone('parent', null)];
  expect(teachersToChoose(people, ['still in this class']).map(({ id }) => id)).toEqual(['here', 'still in this class']);
});

test('a later try sends what any earlier one had different, and nothing else', () => {
  const opened = { name: 'Spring', starts_on: '2027-02-01', ends_on: '2027-02-05' };
  expect(changesSince([], opened)).toEqual({});
  expect(changesSince([opened], opened)).toEqual({});
  expect(changesSince([opened], { ...opened, ends_on: '2027-02-08' })).toEqual({ ends_on: '2027-02-08' });
  // The try with the 8th may have arrived, so going back to the 5th has to be said.
  expect(changesSince([opened, { ...opened, ends_on: '2027-02-08' }], { ...opened, name: 'Break' })).toEqual({ name: 'Break', ends_on: '2027-02-05' });
});

test('a break needs a name and a day, and never lasts longer than a year', () => {
  const draft = { name: 'Spring break', starts_on: '2027-02-01', ends_on: '2027-02-05' };
  expect(missingFromBreak(draft)).toBeNull();
  expect(missingFromBreak({ ...draft, name: '  ' })).toBe('Enter the name of the break');
  expect(missingFromBreak({ name: 'Spring break', starts_on: null, ends_on: null })).toBe('Choose the first day');
  expect(missingFromBreak({ ...draft, ends_on: '2028-02-02' })).toBeNull(); // as many days as the database takes
  expect(missingFromBreak({ ...draft, ends_on: '2028-02-03' })).toBe('Longer than a year');
});

test('the first day of a break is its last day too, until another one is chosen', () => {
  expect(startingOn({ name: '', starts_on: null, ends_on: null }, '2027-02-01')).toEqual({ starts_on: '2027-02-01', ends_on: '2027-02-01' });
  const draft = { name: '', starts_on: '2027-02-01', ends_on: '2027-02-05' };
  expect(startingOn(draft, '2027-02-05')).toEqual({ starts_on: '2027-02-05' });
  expect(startingOn(draft, '2027-02-06')).toEqual({ starts_on: '2027-02-06', ends_on: '2027-02-06' });
});

test('breaks that are over come last, the latest first. One that ends today is not over', () => {
  const made = (id: string, starts_on: string, ends_on: string) => ({ id, name: id, starts_on, ends_on });
  const breaks = [made('autumn', '2026-10-05', '2026-10-09'), made('november', '2026-11-26', '2026-11-27'), made('winter', '2026-12-24', '2026-12-30'), made('spring', '2027-02-01', '2027-02-05')];
  const ids = ({ coming, over }: ReturnType<typeof sortBreaks>) => [coming.map(({ id }) => id), over.map(({ id }) => id)];
  expect(ids(sortBreaks(breaks, '2026-12-30'))).toEqual([['winter', 'spring'], ['november', 'autumn']]);
  expect(ids(sortBreaks(breaks, '2026-12-31'))).toEqual([['spring'], ['winter', 'november', 'autumn']]);
});
