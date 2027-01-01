// Scratch only. The pictures for the two stores, from the app itself, with the made-up school.
const P = '00000000-0000-4000-8000-0000000';
const S = (n) => `${P}003${String(n).padStart(2, '0')}`;
const C1 = `${P}00201`;
const TODAY = () => globalThis.schoolToday;
const KAREEM = 'kareem@example.com', ADMIN = 'admin@example.com', PARENT = 'parent02@example.com';
const one = { max: 1 };
export const FLOWS = [
  { name: 'teacher', as: KAREEM, store: { 'last-view': 'staff' }, run: async (app) => {
    await app.see('Still to record'); await app.shot('teacher-1-class', one);
    await app.go(`/staff/record/${S(1)}?classId=${C1}&day=${TODAY()}&kind=sabaq&slot=1`); await app.see('Tap the last ayah');
    const { presses } = await app.ask('report'); await app.press(presses.filter(({ label }) => /^An-Nisa \d+,/.test(label))[1].label); await app.press('Good'); await app.sleep(400); await app.shot('teacher-2-lesson', one);
  } },
  { name: 'teacher-attendance', as: KAREEM, store: { 'last-view': 'staff' }, run: async (app) => { await app.see('Still to record'); await app.go(`/staff/attendance?classId=${C1}&from=record`); await app.sleep(800); await app.shot('teacher-3-attendance', one); } },
  { name: 'teacher-student', as: KAREEM, store: { 'last-view': 'staff' }, run: async (app) => { await app.see('Still to record'); await app.go(`/staff/students/${S(1)}`); await app.see('Pace'); await app.sleep(1200); await app.shot('teacher-4-student', { max: 3 }); } },
  { name: 'parent', as: PARENT, run: async (app) => {
    await app.see('Report an absence'); const { presses } = await app.ask('report'); const day = presses.find(({ label }) => /^Thu/.test(label)); if (day) await app.press(day.label); await app.sleep(600); await app.shot('parent-1-record', { max: 2 });
    await app.press('Report an absence'); await app.sleep(900); await app.shot('parent-4-report', one);
  } },
  { name: 'parent-progress', as: PARENT, run: async (app) => { await app.see('Report an absence'); await app.ask('tab', { to: '/parent/progress' }); await app.see('Sabaq lines'); await app.sleep(600); await app.shot('parent-2-progress', one); } },
  { name: 'parent-grades', as: PARENT, run: async (app) => { await app.see('Report an absence'); await app.ask('tab', { to: '/parent/grades' }); await app.see('Last grade'); await app.sleep(600); await app.shot('parent-3-grades', one); } },
  { name: 'admin', as: ADMIN, run: async (app) => {
    await app.see('Class 2'); await app.ask('tab', { to: '/staff/summary' }); await app.see('Grades under 70'); await app.sleep(600); await app.shot('admin-1-summary', { max: 2 });
    await app.ask('tab', { to: '/staff/manage' }); await app.see('School breaks'); await app.sleep(600); await app.shot('admin-2-manage', one);
  } },
];
