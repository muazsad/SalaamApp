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

export const FLOWS = [
  // Signed out ------------------------------------------------------------------------------
  { name: 'sign-in', as: null, run: async (app) => {
    await app.see('Send me a code'); await app.shot('sign-in');
    await app.press('Send me a code'); await app.shot('sign-in-not-an-email');
    await app.focus('Email'); await app.shot('sign-in-keyboard', { keyboard: true }); await app.hideKeyboard('Email');
    await app.type('Email', 'nobody@example.com'); await app.press('Send me a code'); await app.see('6-digit code'); await app.sleep(1500);
    await app.shot('sign-in-code-keyboard', { keyboard: true });
    await app.type('6-digit code', '12'); await app.press('Sign in'); await app.hideKeyboard('6-digit code'); await app.shot('sign-in-code-short');
    await app.type('6-digit code', '000000'); await app.press('Sign in'); await app.sleep(800); await app.shot('sign-in-code-wrong');
  } },
  { name: 'sign-in-offline', as: null, run: async (app) => {
    await app.see('Send me a code'); app.mode('offline', { except: /nothing/, auth: true });
    await app.type('Email', 'nobody@example.com'); await app.press('Send me a code'); await app.sleep(900); await app.hideKeyboard('6-digit code'); await app.shot('sign-in-code-offline');
  } },
  { name: 'password', as: null, run: async (app) => {
    await app.see('Use a password'); await app.press('Use a password instead'); await app.shot('password');
    await app.type('Email', 'nobody@example.com'); await app.type('Password', 'wrong'); await app.press('Sign in'); await app.sleep(800); await app.shot('password-wrong');
    await app.focus('Password'); await app.shot('password-keyboard', { keyboard: true });
  } },
  { name: 'app-states', as: KAREEM, before: (app) => app.mode('hold', { except: /nothing/ }), run: async (app) => {
    await app.sleep(1500); await app.shot('app-loading', { max: 1 }); app.mode('offline', { except: /nothing/ }); await app.see('Could not load your account'); await app.shot('app-error');
  } },
  { name: 'no-view', as: 'nobody@example.com', run: async (app) => {
    await app.see('nothing here'); await app.shot('no-view'); await app.press('Delete my account'); await app.shot('no-view-delete');
  } },
  // Account ---------------------------------------------------------------------------------
  { name: 'account', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go('/account'); await app.see('Credits'); await app.shot('account');
    await app.press('Delete my account'); await app.shot('account-delete');
  } },
  { name: 'account-parent', as: PARENT, store: { 'stand-in-phone': null }, run: async (app) => {
    await app.see('Get messages'); await app.shot('messages-question'); await app.press('Not now'); await app.go('/account'); await app.see('Messages are off'); await app.shot('account-messages-off');
  } },
  // Record ----------------------------------------------------------------------------------
  { name: 'class', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.shot('class');
    await app.type('Search for a student', 'zzz'); await app.shot('class-nobody-found');
    await app.focus('Search for a student'); await app.shot('class-search-keyboard', { keyboard: true }); await app.hideKeyboard('Search for a student');
    await app.ask('press', { label: 'choose another day' }); await app.sleep(700); await app.shot('class-days', { max: 2 });
    const { presses } = await app.ask('report'); await app.press(presses.filter(({ label }) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(label))[1].label); await app.see('Earlier class'); await app.shot('class-earlier', { max: 3 });
  } },
  { name: 'class-marked', as: MARYAM, run: async (app) => { await app.see('Not here'); await app.shot('class-marked'); } },
  { name: 'class-none', as: 'idle@example.com', run: async (app) => { await app.see('do not have a class'); await app.shot('class-none'); await app.ask('tab', { to: '/staff/students' }); await app.sleep(500); await app.shot('students-no-class'); } },
  { name: 'class-empty', as: 'newcomer@example.com', run: async (app) => { await app.see('no students in this class'); await app.shot('class-empty'); await app.go(`/staff/attendance?classId=${C3}`); await app.shot('attendance-empty'); await app.ask('tab', { to: '/staff/students' }); await app.sleep(500); await app.shot('students-empty'); } },
  homeStates('class', KAREEM, 'staff', 'Could not load your classes'),
  { name: 'class-students-failed', as: KAREEM, before: (app) => app.mode('offline', { only: /students\?/ }), run: async (app) => { await app.see('Could not load the class'); await app.shot('class-students-error'); } },
  { name: 'sabaq', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(record(1, 'sabaq')); await app.see('Tap the last ayah'); await app.shot('sabaq');
    const { presses } = await app.ask('report'); await app.press(presses.filter(({ label }) => /^An-Nisa \d+,/.test(label))[2].label); await app.shot('sabaq-chosen');
    await app.press('Mistakes'); await app.press('Details'); await app.shot('sabaq-details');
    await app.press('Mistakes (parents never see this), one more'); await app.press('Mistakes (parents never see this), one more'); await app.shot('sabaq-counted');
    await app.press('Write a note'); await app.type('Note to parents', LONG); await app.sleep(900); await app.shot('sabaq-note-keyboard', { keyboard: true }); await app.fingers(' and then read it all again'); await app.shot('sabaq-note-typed', { keyboard: true }); await app.press('Done'); await app.sleep(400);
    await app.press('Change what is next'); await app.sleep(500); await app.shot('sabaq-next', { max: 2 }); await app.press('Close'); await app.sleep(400);
    app.mode('offline'); await app.press('Save'); await app.see('Not saved'); await app.shot('sabaq-not-saved');
    await app.press('Back to the class'); await app.shot('sabaq-leave');
  } },
  { name: 'sabaq-sheets', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(record(1, 'sabaq')); await app.see('Tap the last ayah');
    await app.press('From An-Nisa'); await app.sleep(500); await app.shot('sabaq-ayahs', { max: 2 }); await app.press('An-Nisa (change surah)'); await app.shot('sabaq-surahs', { max: 3 });
    await app.focus('Search for a surah'); await app.type('Search for a surah', 'baq'); await app.shot('sabaq-surahs-keyboard', { keyboard: true });
  } },
  { name: 'sabaq-lines', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(record(7, 'sabaq')); await app.see('Tap the last ayah'); await app.shot('sabaq-no-lines');
    const { presses } = await app.ask('report'); await app.press(presses.filter(({ label }) => /^Al-Baqarah \d+/.test(label))[1].label); await app.shot('sabaq-enter-lines');
    await app.press('Lines, Enter the lines, type a number'); await app.sleep(1500); await app.shot('sabaq-keypad', { keyboard: true }); await app.type('Lines', '9999'); await app.shot('sabaq-keypad-wrong', { keyboard: true });
  } },
  { name: 'para', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(record(1, 'sabaq_para')); await app.see('First page'); await app.shot('para');
    await app.press('Juz 5'); await app.sleep(500); await app.shot('para-juz', { max: 2 }); await app.press('Close'); await app.sleep(300);
    await app.press('Good'); await app.press('Details'); await app.press('Change what is next'); await app.sleep(500); await app.shot('para-next');
  } },
  { name: 'dhor', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(record(1, 'dhor')); await app.see('days since last heard'); await app.shot('dhor');
    await app.press('Good'); await app.press('Details'); await app.press('Change what is next'); await app.sleep(500); await app.shot('dhor-next');
  } },
  { name: 'dhor-second', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(record(1, 'dhor', { slot: 2 })); await app.see('days since last heard'); await app.shot('dhor-second', { max: 4 });
  } },
  { name: 'recorded', as: MARYAM, run: async (app) => {
    await app.see('Not here'); await app.go(record(11, 'sabaq', { classId: C2 })); await app.see('Already recorded'); await app.shot('sabaq-recorded'); await app.press('Delete this record'); await app.shot('sabaq-delete');
    await app.press('Keep it'); await app.go(record(13, 'sabaq', { classId: C2 })); await app.see('is marked'); await app.shot('record-absent');
  } },
  { name: 'record-others', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(`/staff/record/${S(99)}?classId=${C1}&day=${TODAY()}&kind=sabaq&slot=1`); await app.see('not set up yet'); await app.shot('record-not-set-up');
    await app.go(record(1, 'sabaq', { classId: C2 })); await app.see('not one of your classes'); await app.shot('record-not-your-class');
  } },
  { name: 'juz-tests', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(`/staff/record/juz-test?classId=${C1}&day=${TODAY()}`); await app.see('Who is taking a test'); await app.shot('juz-tests', { max: 4 });
    await app.type('Search for a student', 'zzz'); await app.shot('juz-tests-nobody');
    await app.go(record(1, 'juz_test')); await app.see('Booked'); await app.shot('juz-test'); await app.press('Change the booking'); await app.sleep(500); await app.shot('juz-test-book', { max: 2 }); await app.press('Another juz'); await app.shot('juz-test-book-juz', { max: 2 }); await app.press('Close'); await app.sleep(400);
    await app.press('Fail'); await app.press('Save'); await app.sleep(500); await app.shot('juz-test-again', { max: 2 });
  } },
  states('record', KAREEM, 'Still to record', () => record(3, 'sabaq', { day: yesterday() }), 'Could not load', undefined),
  // Attendance ------------------------------------------------------------------------------
  { name: 'attendance', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(`/staff/attendance?classId=${C1}&from=record`); await app.see('Everyone'); await app.shot('attendance');
    await app.press('Abdurrahman Muhammad Example'); await app.press('Aisha Example'); await app.press('Aisha Example'); for (let n = 0; n < 3; n += 1) await app.press('Ibrahim Example'); await app.shot('attendance-marked', { max: 4 });
    await app.press('Arrived'); await app.sleep(500); await app.shot('attendance-arrival'); await app.press('Close'); await app.sleep(400);
    app.mode('offline'); await app.press('Save attendance'); await app.see('Not saved'); await app.shot('attendance-not-saved'); await app.press('Back'); await app.shot('attendance-leave');
  } },
  { name: 'attendance-days', as: KAREEM, run: async (app) => { await app.see('Still to record'); await app.go(`/staff/attendance?classId=${C1}`); await app.see('Everyone'); await app.press('choose another day'); await app.sleep(600); await app.shot('attendance-days', { max: 2 }); } },
  { name: 'attendance-saved', as: MARYAM, run: async (app) => { await app.see('Not here'); await app.go(`/staff/attendance?classId=${C2}`); await app.see('Saved'); await app.shot('attendance-saved'); await app.go(`/staff/attendance?classId=${C1}`); await app.see('not one of your'); await app.shot('attendance-not-your-class'); } },
  states('attendance', KAREEM, 'Still to record', `/staff/attendance?classId=${C1}`, 'Could not load', undefined),
  // Students --------------------------------------------------------------------------------
  { name: 'students', as: KAREEM, run: async (app) => { await app.see('Still to record'); await app.ask('tab', { to: '/staff/students' }); await app.sleep(700); await app.shot('students'); await app.type('Search for a student', 'zzz'); await app.shot('students-nobody'); } },
  homeStates('students', KAREEM, 'staff', 'Could not load', { home: 'Still to record', href: '/staff/students' }),
  { name: 'student', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(`/staff/students/${S(1)}`); await app.see('Pace'); await app.shot('student', { max: 24 }); await app.press('Juz 2, finished'); await app.sleep(500); await app.shot('student-juz-open', { max: 24 });
  } },
  { name: 'student-setup', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(`/staff/students/${S(1)}`); await app.see('Pace'); await app.press('Change'); await app.shot('student-setup', { max: 12 });
    await app.press('Another print'); await app.focus('Publisher, if you know it'); await app.shot('student-setup-keyboard', { keyboard: true }); await app.hideKeyboard('Publisher, if you know it');
    app.mode('offline'); await app.press('Save the set-up'); await app.see('Not saved'); await app.shot('student-setup-not-saved', { max: 12 }); await app.press('Cancel'); await app.shot('student-setup-leave');
  } },
  { name: 'student-new', as: KAREEM, run: async (app) => { await app.see('Still to record'); await app.go(`/staff/students/${S(99)}`); await app.see('Set up'); await app.shot('student-new', { max: 12 }); } },
  { name: 'student-other', as: KAREEM, run: async (app) => { await app.see('Still to record'); await app.go(`/staff/students/${S(15)}`); await app.see('not in your class'); await app.shot('student-not-in-class'); } },
  states('student', KAREEM, 'Still to record', `/staff/students/${S(1)}`, 'Could not load'),
  { name: 'student-parts-failed', as: KAREEM, run: async (app) => { await app.see('Still to record'); app.mode('offline', { only: /course_students|recitations\?/ }); await app.ask('go', { to: `/staff/students/${S(1)}` }); await app.see('Could not load this week'); await app.sleep(1500); await app.shot('student-parts-error'); } },
  // School grades ---------------------------------------------------------------------------
  { name: 'grades', as: KAREEM, run: async (app) => {
    const to = `/staff/grades/${S(6)}?courseId=${COURSE.social}`;
    await app.see('Still to record'); await app.go(to); await app.see('Earlier grades'); await app.sleep(1500); await app.shot('grades-keyboard', { keyboard: true });
    const { fields } = await app.ask('report'); await app.hideKeyboard(fields[0].label); await app.shot('grades-closed');
    await app.type(fields[0].label, '101'); await app.shot('grades-wrong', { max: 2 }); await app.type(fields[0].label, '88.5'); app.mode('offline'); await app.press('Save'); await app.see('Not saved'); await app.shot('grades-not-saved', { max: 2 }); await app.press('Back'); await app.shot('grades-leave');
  } },
  { name: 'grades-done', as: MARYAM, run: async (app) => {
    await app.see('Not here'); await app.go(`/staff/students/${S(11)}`); await app.see('Pace'); await app.go(`/staff/grades/${S(11)}?courseId=${COURSE.english}`); await app.see('Earlier grades'); await app.sleep(700); const { fields } = await app.ask('report'); await app.hideKeyboard(fields[0].label); await app.shot('grades-done'); await app.press("Delete today's grade"); await app.shot('grades-delete');
  } },
  { name: 'grades-not-taking', as: MARYAM, run: async (app) => { await app.see('Not here'); await app.go(`/staff/grades/${S(20)}?courseId=${COURSE.english}`); await app.see('does not take'); await app.shot('grades-not-taking'); } },
  states('grades', KAREEM, 'Still to record', `/staff/grades/${S(6)}?courseId=${COURSE.math}`, 'Could not load'),
  // Parents ---------------------------------------------------------------------------------
  { name: 'parent', as: PARENT, run: async (app) => {
    await app.see('What is next'); await app.shot('parent', { max: 12 });
    await app.press('choose another child'); await app.sleep(600); await app.shot('parent-children'); await app.press('Close'); await app.sleep(400);
    await app.press('Announcements'); await app.sleep(600); await app.shot('parent-announcements'); await app.press('Close'); await app.sleep(400);
    await app.press('Take it back'); await app.shot('parent-take-back'); await app.press('Keep the report');
    await app.press('The week before'); await app.sleep(800); await app.shot('parent-week-before', { max: 9 });
    await app.press('The week before'); await app.sleep(800); const { presses } = await app.ask('report'); await app.press(presses.filter(({ label }) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(label))[1].label); await app.shot('parent-other-day', { max: 9 });
  } },
  { name: 'parent-report', as: PARENT, run: async (app) => {
    await app.see('What is next'); await app.press('Report an absence'); await app.sleep(700); await app.shot('report');
    const { presses } = await app.ask('report'); const days = presses.filter(({ label }) => /Today|(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(label)); await app.press(days[0].label); await app.sleep(600); await app.shot('report-month'); await app.press('The month after'); await app.shot('report-month-after'); await app.press('Close'); await app.sleep(500);
    await app.focus('Reason'); await app.type('Reason', `Fever since last night. ${LONG}`); await app.sleep(300); await app.shot('report-keyboard', { keyboard: true }); await app.hideKeyboard('Reason');
    app.mode('offline'); await app.press('Send to the school'); await app.see('Not sent'); await app.shot('report-not-sent');
  } },
  { name: 'parent-progress', as: PARENT, run: async (app) => { await app.see('What is next'); await app.ask('tab', { to: '/parent/progress' }); await app.see('Sabaq lines'); await app.press('Juz 2, finished'); await app.sleep(500); await app.shot('progress', { max: 14 }); } },
  { name: 'parent-grades', as: PARENT, run: async (app) => { await app.see('What is next'); await app.ask('tab', { to: '/parent/grades' }); await app.see('Last grade'); await app.shot('parent-grades', { max: 14 }); } },
  { name: 'parent-start', as: START, run: async (app) => { await app.see('Report an absence'); await app.shot('parent-empty', { max: 6 }); await app.ask('tab', { to: '/parent/progress' }); await app.sleep(900); await app.shot('progress-empty', { max: 9 }); await app.ask('tab', { to: '/parent/grades' }); await app.see('No school classes yet'); await app.shot('parent-grades-empty'); } },
  { name: 'parent-no-child', as: START, before: (app) => app.mode('change', { changes: [[/guardians\?/, () => []]] }), run: async (app) => { await app.see('No child is linked'); await app.shot('parent-no-child'); } },
  homeStates('parent', PARENT, 'parent', 'Could not load your children'),
  { name: 'parent-parts-failed', as: PARENT, before: (app) => app.mode('offline', { only: /next_portions|absence_reports|my_announcements/ }), run: async (app) => { await app.see('Could not load what is next'); await app.sleep(1500); await app.shot('parent-parts-error', { max: 9 }); app.mode('offline'); await app.press('The week before'); await app.see('Could not load the record'); await app.shot('parent-week-error', { max: 5 }); await app.ask('tab', { to: '/parent/progress' }); await app.see('Could not load the progress'); await app.shot('progress-error'); } },
  { name: 'parent-grades-failed', as: PARENT, run: async (app) => { await app.see('What is next'); app.mode('offline', { only: /course_students/ }); await app.ask('tab', { to: '/parent/grades' }); await app.see('Could not load the grades'); await app.shot('parent-grades-error'); } },
  // Admins ----------------------------------------------------------------------------------
  { name: 'admin-class', as: ADMIN, run: async (app) => { await app.see('Class 3'); await app.shot('admin-class', { max: 2 }); await app.ask('tab', { to: '/staff/students' }); await app.sleep(700); await app.shot('admin-students', { max: 4 }); } },
  { name: 'summary', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.ask('tab', { to: '/staff/summary' }); await app.see('Grades under 70'); await app.shot('summary', { max: 12 });
    await app.press('Ruqayya Example'); await app.sleep(600); await app.shot('summary-report'); app.mode('offline'); await app.press('Excused'); await app.sleep(800); await app.shot('summary-report-not-saved');
  } },
  homeStates('summary', ADMIN, 'staff', 'Could not load', { home: 'Class 3', href: '/staff/summary' }),
  { name: 'summary-parts-failed', as: ADMIN, run: async (app) => { await app.see('Class 3'); app.mode('offline', { only: /class_progress|early_warnings|low_grades|absence_reports|attendance/ }); await app.ask('tab', { to: '/staff/summary' }); await app.see('Could not load what is still'); await app.sleep(1500); await app.shot('summary-parts-error', { max: 9 }); } },
  { name: 'summary-none', as: ADMIN, before: (app) => app.mode('change', { changes: [[/class_progress|early_warnings|low_grades|absence_reports/, () => []]] }), run: async (app) => { await app.see('Class 3'); await app.ask('tab', { to: '/staff/summary' }); await app.sleep(900); await app.shot('summary-none'); } },
  { name: 'manage', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.ask('tab', { to: '/staff/manage' }); await app.see('School breaks'); await app.shot('manage');
    for (const [name, to, max] of [['students', 'students', 3], ['people', 'people', 4], ['classes', 'classes'], ['courses', 'school-classes'], ['breaks', 'breaks'], ['schedules', 'schedules'], ['announcements', 'announcements'], ['school', 'school', 14]]) { await app.go(`/staff/manage/${to}`); await app.sleep(400); await app.shot(`manage-${name}`, { max: max ?? 6 }); }
  } },
  { name: 'manage-forms', as: ADMIN, run: async (app) => {
    await app.see('Class 3');
    for (const [name, to, max] of [['class', `classes/${C2}`], ['class-new', 'classes/new'], ['course', `school-classes/${COURSE.social}`], ['course-new', 'school-classes/new'], ['schedule', `schedules/${SCHEDULE}`, 9], ['schedule-new', 'schedules/new', 9], ['break-new', 'breaks/new'], ['announcement', `announcements/${ANNOUNCEMENT}`], ['announcement-new', 'announcements/new'], ['student', `students/${S(1)}`, 9], ['student-new', 'students/new'], ['teacher-new', 'people/new?role=teacher'], ['parent-new', 'people/new?role=parent'], ['person', `people/${PERSON.maryam}`], ['person-parent', `people/${PERSON.parent}`], ['person-me', `people/${PERSON.admin}`]]) { await app.go(`/staff/manage/${to}`); await app.sleep(400); await app.shot(`manage-${name}`, { max: max ?? 7 }); }
  } },
  { name: 'manage-gone', as: ADMIN, run: async (app) => {
    await app.see('Class 3');
    for (const [name, to] of [['class', 'classes'], ['course', 'school-classes'], ['schedule', 'schedules'], ['break', 'breaks'], ['announcement', 'announcements'], ['student', 'students'], ['person', 'people']]) { await app.go(`/staff/manage/${to}/${P}00999`); await app.sleep(400); await app.shot(`manage-${name}-gone`); }
  } },
  { name: 'manage-empty', as: ADMIN, before: (app) => app.mode('change', { changes: [[/\/(classes|students|courses|school_breaks|schedules|announcements)\?/, () => []]] }), run: async (app) => {
    await app.sleep(1500); await app.ask('tab', { to: '/staff/manage' }); await app.see('To set up the school'); await app.shot('manage-start');
    for (const name of ['students', 'classes', 'school-classes', 'breaks', 'schedules', 'announcements', 'students/new', 'people/new?role=teacher']) { await app.go(`/staff/manage/${name}`); await app.sleep(400); await app.shot(`manage-empty-${name.replace(/\W.*/, name.includes('/') ? '-new' : '')}`); }
    await app.go('/staff/manage/people/new?role=parent'); await app.press('Choose the children'); await app.sleep(500); await app.shot('manage-empty-children');
  } },
  { name: 'manage-break', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.go('/staff/manage/breaks'); await app.press('Made-up break'); await app.sleep(400); await app.shot('manage-break'); const { presses } = await app.ask('report'); await app.press(presses.filter(({ label }) => /(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(label))[0].label); await app.sleep(600); await app.shot('manage-break-month'); await app.press('Close'); await app.sleep(400);
    await app.press('Delete the break'); await app.shot('manage-break-delete'); await app.press('Keep the break');
    await app.type('Name of the break', 'Winter holidays and teacher training'); app.mode('offline'); await app.press('Save the break'); await app.see('Not saved'); await app.shot('manage-break-not-saved'); await app.press('Back'); await app.shot('manage-break-leave');
  } },
  { name: 'manage-announce', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.go('/staff/manage/announcements/new'); await app.focus('What parents read'); await app.type('What parents read', `${LONG}\n\n${LONG}`); await app.sleep(300); await app.shot('manage-announcement-keyboard', { keyboard: true }); await app.hideKeyboard('What parents read'); await app.press('Hifz Intensive, Mornings');
    app.mode('offline'); await app.press('Post the announcement'); await app.see('Not saved'); await app.shot('manage-announcement-not-saved');
  } },
  { name: 'manage-announcement-delete', as: ADMIN, run: async (app) => { await app.see('Class 3'); await app.go(`/staff/manage/announcements/${ANNOUNCEMENT}`); await app.press('Delete the announcement'); await app.shot('manage-announcement-delete'); } },
  { name: 'manage-students-more', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.go(`/staff/manage/students/${S(1)}`); await app.press('Delete for good'); await app.shot('manage-student-delete'); await app.press('Delete for good'); await app.sleep(300); await app.shot('manage-student-delete-sure'); await app.press('Keep the student');
    await app.focus('Name of the student'); await app.shot('manage-student-keyboard', { keyboard: true }); await app.type('Name of the student', ''); await app.hideKeyboard('Name of the student'); await app.shot('manage-student-no-name', { max: 3 });
  } },
  { name: 'manage-person-forms', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.go(`/staff/manage/people/${PERSON.maryam}`); await app.press('Change the name or contact'); await app.type('Email', 'not an email'); await app.press('Save the changes'); await app.shot('manage-person-details'); await app.focus('Email'); await app.shot('manage-person-keyboard', { keyboard: true }); await app.hideKeyboard('Email'); await app.press('Cancel'); await app.press('Leave');
    await app.press('Change the teaching'); await app.shot('manage-person-teaching', { max: 9 }); await app.press('Cancel'); await app.press('Link children'); await app.press('Choose the children'); await app.sleep(600); await app.press('Aisha Example'); await app.shot('manage-person-children', { max: 3 }); await app.focus('Search for a student'); await app.shot('manage-person-children-keyboard', { keyboard: true }); await app.type('Search for a student', 'zzz'); await app.shot('manage-person-children-nobody'); await app.press('Done'); await app.sleep(400); await app.shot('manage-person-children-chosen');
    app.mode('offline'); await app.press('Save the children'); await app.see('Not saved'); await app.shot('manage-person-not-saved'); await app.press('Cancel'); await app.press('Leave'); await app.press('Remove this login'); await app.shot('manage-person-remove');
  } },
  { name: 'manage-new-person', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.go(`/staff/manage/people/new?role=parent&childId=${S(1)}`); await app.type('Email', 'x'); await app.type('Phone number, for texts', '12'); await app.press('Add the parent'); await app.shot('manage-parent-new-wrong'); await app.focus('Phone number, for texts'); await app.shot('manage-parent-new-keyboard', { keyboard: true });
  } },
  { name: 'manage-takers', as: ADMIN, run: async (app) => {
    await app.see('Class 3'); await app.go(`/staff/manage/schedules/${SCHEDULE}`); await app.press('Change the students'); await app.sleep(600); await app.shot('manage-schedule-students', { max: 3 }); await app.press('Done'); await app.sleep(400); await app.press('Delete the schedule'); await app.shot('manage-schedule-delete');
  } },
  { name: 'manage-school-save', as: ADMIN, run: async (app) => { await app.see('Class 3'); await app.go('/staff/manage/school'); await app.type('Name of the school', 'A Made-up Quran School With a Long Name'); app.mode('offline'); await app.press('Save the settings'); await app.see('Not saved'); await app.shot('manage-school-not-saved', { max: 14 }); } },
  states('manage', ADMIN, 'Class 3', '/staff/manage/people', 'Could not load the school'),
  { name: 'manage-load-again', as: ADMIN, run: async (app) => { await app.see('Class 3'); await app.go('/staff/manage/students'); app.mode('offline'); await app.ask('refetch'); await app.see('Could not load the school'); await app.shot('manage-again-error', { max: 2 }); } },
  { name: 'broken', as: ADMIN, before: (app) => app.mode('change', { changes: [[/\/announcements\?/, (rows) => rows.map((row) => ({ ...row, text: null }))]] }), run: async (app) => { await app.see('Class 3'); await app.ask('go', { to: '/staff/manage/announcements' }); await app.sleep(1500); await app.shot('something-went-wrong'); } },
  // These save, so they come last.
  { name: 'finished-juz', as: KAREEM, run: async (app) => {
    await app.see('Still to record'); await app.go(record(3, 'juz_test')); await app.see('Juz test'); const { presses } = await app.ask('report'); await app.press(presses.find(({ label }) => /^Juz 3(,|$)/.test(label)).label); await app.press('Full juz').catch(() => {}); await app.press('Good'); await app.press('Save'); await app.see('as finished?'); await app.sleep(500); await app.shot('finished-juz');
    await app.press('Yes, Juz 3 is finished'); await app.shot('finished-juz-next', { max: 3 }); app.mode('offline'); await app.press('Juz 4 is next'); await app.sleep(900); await app.shot('finished-juz-not-saved', { max: 3 });
  } },
];
