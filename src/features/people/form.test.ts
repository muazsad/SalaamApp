import { hasLeft, isChanged, linksToSave, missingFromSettings, onlyClass, quartersOf, readDetails, readPhone, clockText, phoneText, settingsToSave, tidyName, timeOf, toggled, zonesToChoose, childrenToChoose } from './form';
import type { ManagedStudent, Settings } from './types';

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
  expect(childrenToChoose(students, [], '2026-12-30').map(({ id }) => id)).toEqual(['here', 'leaving']);
  expect(childrenToChoose(students, ['gone'], '2026-12-30')).toHaveLength(3);
});

describe('school settings', () => {
  const settings: Settings = { school_name: 'School', time_zone: 'America/New_York', school_days: [1, 2, 3, 4, 6], daily_message_at: '17:00:00', absence_alert_minutes: 60, study_days_per_year: 200 };

  test('the message time moves by a quarter of an hour', () => {
    expect(quartersOf('17:00:00')).toBe(68);
    expect(timeOf(69)).toBe('17:15:00');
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
  test("the school's own time zone can always be chosen", () => {
    expect(zonesToChoose('America/New_York')).toHaveLength(7);
    expect(zonesToChoose('Europe/London')[0]).toEqual({ zone: 'Europe/London', name: 'Europe/London' });
  });
});
