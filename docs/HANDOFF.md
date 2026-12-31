# ControlPad App: handoff for Claude

**Read this whole file before writing code or proposing a plan.** It describes what ControlPad does today and what the new mobile app must be. Written Dec 30, 2026 from the code at commit `1e33468` (Nov 10, 2026) of `github.com/muazsad/ControlPad`.

How to use the labels in this file:

- **DECIDED**: the owners said this. Follow it.
- **PROPOSED**: a recommendation nobody has approved yet. Say so when you rely on it.
- **OPEN**: ask the owners before building anything that depends on it. The full list is in §12.
- **TODAY**: how the existing web app behaves. It is the starting point, not a rule for the new app.

When the owners change something, edit this file first, then the code. Log it in §13.

---

## 1. The short version

ControlPad is a school tool for Salaam Institute, an Islamic school in Springfield, MA. Staff record attendance, school grades and Quran lessons. ControlPad shows problems early and texts the right person automatically. It exists today as a website built with Next.js, Supabase and Twilio.

**DECIDED:**

1. Rebuild it from scratch as a mobile app in **React Native**, for **iOS and Android**.
2. **Teachers** download it and enter information. **Parents** download it too.
3. Keep the features ControlPad has now, then add new ones.
4. Every new Quran lesson gets a grade: **green = good, yellow = mistakes, red = fail**.
5. Lesson entry must be extremely easy: pick **one student**, then see a big, simple screen for their **sabaq**, **sabaq para** and **dhor**. No table of all students with rows and columns of boxes.

**Why the rebuild:** teachers stopped entering new lessons because the screen showed too much on a phone. Every alert, score and parent view depends on that data, so if entry is not effortless, the rest of the product is worthless. When a choice trades teacher speed against anything else, teacher speed wins.

---

## 2. Vocabulary

| Term | Meaning |
|---|---|
| **Sabaq** | The new lesson: new memorization, counted in **lines** |
| **Sabaq para** | Recent revision. Recorded as a juz and a page range |
| **Dhor** | Old revision. Recorded as one or more juz with page ranges |
| **Juz** | One of the 30 parts of the Quran |
| **Hifz** | Memorizing the Quran |
| **GCVS** | The outside online school students attend while at Salaam. ControlPad has **no** connection to it; staff copy numbers over by hand |
| **Moderator** | The code's name for a teacher. Show "Teacher" in the app |
| **Guardian** | A parent or other contact. May have no login at all |

The owners sometimes write or dictate "sabak bara" (sabaq para) and "door" (dhor).

**Two different things are called "grade".** A *course grade* is a 0–100 number from GCVS. A *lesson grade* is the new green/yellow/red mark on a Quran lesson. Keep them apart in code: use `lesson_result` for the Quran one, never `grade`.

---

## 3. Users

| Role | Does | Must never see |
|---|---|---|
| **Admin** (school director) | Everything: students, guardians, staff, settings, calendar, tuition, announcements, message log. Gets the daily digest and admin alerts | Other schools |
| **Moderator** (teacher) | Attendance, course grades, Quran lessons. Views students and guardians | Tuition, staff, settings, announcements, message log |
| **Parent** | Read only, own children only | Any other family, staff-only flags such as stale data and pace |
| **Platform admin** (the ControlPad owner) | Sees a list of schools with counts, approves live texting | Any school's student data |

- A child can have several guardians and a guardian several children.
- One login belongs to one school.
- Some parents are not comfortable with technology. Texting must keep working for parents who never install the app.

---

## 4. The most important screen: adding a lesson

### 4.1 What is wrong TODAY

`/quran` lists every active student. Each row has three text boxes plus a Save button. On a phone the boxes stack, so a class becomes a very long scroll. Worst of all, revision is typed as code-like text: `3: 1-5` for one section, `3: 1-5, 7: 10-20` for several. A missing colon or page range is an error.

### 4.2 The flow (DECIDED in outline, details PROPOSED)

1. **Pick a student.** Big rows with large names, search at the top, today's unlogged students first, a clear tick on the ones already done.
2. **One student fills the screen.** Name at the top, then three large sections: Sabaq, Sabaq para, Dhor. Nothing else competes for attention.
3. **Enter what was heard.** Taps, not typing:
   - Sabaq: number of lines, with large minus and plus buttons and quick picks.
   - Sabaq para: juz and pages, already filled in from last time.
   - Dhor: the same, with "add another juz".
4. **Tap a colour.** Three large buttons: green **Good**, yellow **Mistakes**, red **Fail**. Always show the word and an icon beside the colour, because some people cannot tell red from green.
5. **Save and next.** One large button saves and opens the next student.

### 4.3 Rules for this screen

- Any section can be left blank. A teacher may hear only sabaq that day.
- Date defaults to today in the school's time zone. Changing it is possible but tucked away.
- No required notes, no surah or ayah fields, no confirmation pop-ups on save. Offer **Undo** after saving instead.
- Never make the teacher type punctuation or remember a format.
- Touch targets at least 48 points high; the colour buttons much larger.
- Usable one-handed, standing up.
- Never lose an entry. If the connection drops, keep it on the phone, show "waiting to send", and send it later. Give each entry an id made on the phone so a retry cannot save it twice. (PROPOSED)
- If a student already has a lesson today, open it for editing rather than silently adding a second. (PROPOSED. TODAY: nothing prevents duplicates.)
- A student on an open **juz test** (§6.4) shows that clearly, and no lesson is expected.

**Acceptance test (PROPOSED):** a teacher who has never seen the app logs a normal lesson in under 15 seconds without help, and a repeat lesson in 5 taps or fewer after opening the student. Test with a real Salaam teacher before building the other teacher screens.

### 4.4 What the colours do

Only the meanings are decided: green good, yellow mistakes, red fail. Everything else is OPEN (§12, questions 1–4). PROPOSED defaults, to use only once approved:

- Sabaq, sabaq para and dhor each get their own colour.
- Sabaq: green and yellow count toward memorized lines. **Red does not**; the student repeats it.
- A red lesson still counts as "a lesson happened", so it does not trigger the "no lesson recorded" text.
- A red revision does not reset that juz's "last revised" clock, and does not add the juz to the memorized list.
- Lessons from before the app have no colour. Show them as "not graded", never as green.

---

## 5. Everything else that exists TODAY

Defaults in this section are per-school settings unless stated. Do not hard-code them.

### 5.1 Students and guardians
- Student: first and last name, date of birth, grade level, status (active, inactive, withdrawn), GCVS reference, schedule group, linked guardians.
- Student profile: classes and course grades, Quran and attendance snapshot, performance score.
- Guardian: name, phone (E.164, the texting address), email, optional login created by an admin.

### 5.2 Course grades (from GCVS)
- Each student has their own courses. Each grade is a new **snapshot**; old ones are never overwritten, so trends can be seen.
- A snapshot can also hold **% complete** and **missing assignments**. Blank fields carry forward the last known value.
- **Weekly sweep:** one table of every active student × course, for updating all grades in one sitting. Rounds to 1 decimal, skips unchanged values, keeps a local draft. This is a keyboard feature. Do not copy it to a phone as is (OPEN, question 9).
- **Course pace:** expected % = the student's school days elapsed ÷ total school days in the term (or the course's own dates). Gap = expected − actual. Warning at 10 points, danger at double that.
- **Stale data:** no update in more than 10 of the student's own school days. Staff only.
- **Dropping fastest:** ranks students by the biggest change over 14 calendar days.

### 5.3 Attendance
- One record per student per day: present, tardy, absent or excused, plus arrival time and an optional note.
- **Arrived now** button: records the time and decides present or tardy from the student's schedule.
- **Schedule groups** (for example *Full time*, *Quran only*): for each weekday, whether the group attends, start time, tardy grace, and the time to check for absences. A group can have a responsible teacher.
- Students without a group use the school-wide week and start time.
- Only students expected that day are listed.

### 5.4 School calendar
- Default week: Monday to Thursday plus Saturday. Friday and Sunday off. Editable.
- **Breaks:** named date ranges with no school.
- **Special days:** no school, half day, schedule change, no GCVS, field trip, other. Can cover the whole school or chosen groups, move the start time, pause parent attendance texts, and text parents at 6 PM the evening before or on demand. One special day per date.

### 5.5 Tuition (admin)
- Monthly fee marked paid or unpaid by hand. No online payments. Parents see the current month only.

### 5.6 Announcements (admin)
- One text to all parents or chosen groups, 450 characters at most, sent now or scheduled between 8:00 AM and 6:50 PM. Each phone gets it once.

### 5.7 Parents texting in an absence
- A parent texts "Amina sick today" to the school number. ControlPad works out the child and the day, creates a pending report and replies. If it is unclear which child, it asks.
- An admin marks it excused, unexcused or dismissed. While it is pending, the parent is not sent a "not checked in" text.
- Anything that is not an absence is forwarded to the admin.

### 5.8 Dashboards and scores
- **Admin dashboard:** today's problems in order of severity, critical students, staff checklist, setup checklist for new schools.
- **Critical students:** scored over 30 days across grades, attendance, Quran, payments, pace, missing work and revision, giving `ok`, `watch` or `critical`.
- **Staff checklist:** for each responsible teacher, attendance marked and Quran logged today, with the missing students named.
- **Daily digest:** a text to admins at 3:00 PM on school days.
- **Performance score:** the average of the course-grade score and the Quran score. Attendance is left out on purpose. Needs data for both, otherwise "not enough data". 75 and above is green, 50 and above amber, below 50 red.
- **Quran score:** compares sabaq lines in the last 14 days with the 14 before. More = 90, equal = 70, fewer = 40, none = 10. It ignores lesson quality today; the colours could improve it (OPEN, question 5).
- **Top Performers:** a leaderboard with adjustable weights, attendance included. It never changes the main score.

### 5.9 Several schools
- Since November 2026 anyone can sign up and create a school. Each school's data is separated in the database, and each school connects its own Twilio account. Whether the app keeps this is OPEN (question 7).

### 5.10 What parents really get TODAY
The parent side is unfinished, so do not treat it as a model:
- The parent home page lists children's names, grade level and enrollment status. Its "Attendance: Clear" and "Needs attention: 0" cards are **fixed text, not real data**.
- Parent versions of the grades, attendance, Quran and tuition pages exist, but the parent home page does not link to them.
- The app needs a real parent home. See §7.

---

## 6. Quran rules that must survive the rebuild

1. **Only sabaq counts as memorization.** Sabaq para and dhor never add to totals.
2. **Totals are always summed from the individual entries.** The `cumulative_lines` column is dead. Never use it.
3. **Pages are counted inside the juz**, 1 to 30, so any printing of the Quran works.
4. **Juz test:** a teacher starts a test for one juz and finishes it later. While it is open, no lessons are expected, Quran alerts pause and the Quran score is frozen. Finishing marks the juz memorized. One open test per student.
5. **Memorized juz grid:** 30 cells. Green = revised recently, amber = past 70% of the limit, red = overdue. Revising a juz marks it memorized automatically.
   - These colours mean *how recently it was revised*. The new lesson colours mean *how well it went*. Do not let the two be confused on one screen.
6. **Revision overdue:** more than 21 school days since that juz was last revised (or since it was marked memorized).
7. **Sabaq without revision:** 3 or more sabaq and no revision in the last 10 school days. Staff see it; no text is sent.
8. **Breaks and days off never count** as missed days.

---

## 7. What the app contains (PROPOSED)

**Teacher (build first):**
1. Today: my students, who still needs a lesson, who is not checked in.
2. Add lesson (§4).
3. Attendance: big **Arrived** button per student; absent and excused one tap further.
4. Student: recent lessons with colours, juz grid, attendance, course grades.
5. Course grades for one student at a time.

**Parent:**
1. My children: one card per child with today's attendance, last lesson and its colour, anything that needs attention. Real data only.
2. Child: lesson history, juz grid, attendance, course grades, this month's tuition.
3. Notifications, and reporting an absence from the app.

**Admin:** needs everything in §5, but settings, calendar and staff setup are awkward on a phone. PROPOSED: phone screens for daily work first, setup stays on the existing website for now (OPEN, question 6).

Look: navy `#1E2A5E` and brass gold `#C8922E`, with orange `#EA8A00` for warnings so it is not mistaken for the gold. Status colours are green, amber, red and grey, always with a word beside them.

---

## 8. Technical plan (PROPOSED)

| Part | Choice | Why |
|---|---|---|
| App | React Native with **Expo** and TypeScript, using Expo Router | React Native's own docs recommend a framework such as Expo for new apps |
| Version | Stable Expo SDK at the start. On Dec 30, 2026 that is SDK 58 (React Native 0.88). SDK 59 is in beta, stable planned for early January 2027 | Check again on the day; do not start on a beta |
| Database and login | **Supabase**, same table design | The rules, isolation and history model already work |
| Server work | Supabase Edge Functions, or the existing Next.js server during the changeover | See the warning below |
| Texting | Twilio, server only | Must reach parents without the app |
| Push | Expo push notifications | One service for both iOS and Android |
| Repo | A new repository | "From scratch", and the live site stays untouched |

**Warning: the app cannot do what the website's server does.** Today, saving happens in Next.js server actions, and the same code then sends alerts. A phone app has no server of its own. So:

- The phone may read and write ordinary records directly through Supabase, because Row Level Security (RLS) limits what each person can touch.
- These must run on a server, never on the phone: sending texts, checking alert rules after a save, creating staff or parent logins, storing or checking Twilio details, scheduled jobs, the incoming-text webhook, anything using the service-role key.
- Trigger alerts from the database or a server function, not from the phone after saving. Otherwise closing the app would skip the alert.
- **Never** put the service-role key, Twilio tokens or the cron secret in the app. Anything shipped in an app can be extracted.
- Store the login session with encrypted storage, not plain AsyncStorage. SecureStore has a size limit of about 2 KB, so use Supabase's documented approach of an encrypted session with the key in SecureStore.

### 8.1 Rewrite the screens, reuse the rules

"From scratch" should mean new screens and a new app. These files are plain TypeScript with no screens in them, and most have tests. Port them with their tests instead of reinventing them:

| Area | Files in the old repo under `src/lib/` |
|---|---|
| Lessons, revision, juz test | `quran/lessons.ts`, `quran/revision.ts`, `quran/juz-test.ts` |
| Who is expected when, tardy or not | `schedule/calendar.ts`, `schedule/student-schedule.ts` |
| Pace, trends, stale data | `grades/pace.ts`, `grades/trend.ts`, `grades/staleness.ts` |
| Scores | `people/performance.ts`, `people/escalation.ts` |
| Staff checklist | `people/staff-accountability.ts` |
| Reading parents' absence texts | `absence-reports/parse.ts` |
| Duplicate-text protection | `sms/send-sms.ts` (`decideDedupe`) |
| Time zones | `schools/clock.ts` |

### 8.2 Running beside the website

If the app uses the same database, the website and app can run together while teachers move over. Then every schema change must be additive, or the website breaks. Whether to share the database or start a new one is OPEN (question 8).

---

## 9. Data model

Postgres on Supabase. Every school table also has `school_id` and RLS. The authoritative version is `supabase/migrations/` in the old repo; `docs/DATA_MODEL.md` explains it.

| Table | Main columns |
|---|---|
| `schools` | name, sms_name (prefix on every text), time_zone, archived |
| `profiles` | id (= auth user), role, full_name, phone, school_id |
| `students` | first_name, last_name, date_of_birth, grade_level, enrollment_status, gcvs_reference, schedule_group_id |
| `guardians` | full_name, phone, email, user_id (null if no login) |
| `student_guardians` | student_id, guardian_id, relationship, is_primary |
| `courses` | student_id, name, gcvs_course_code, start_date, end_date |
| `grades` | course_id, student_id, grade_value 0–100, percent_complete, missing_assignments, note, recorded_by, recorded_at |
| `attendance` | student_id, date, status, arrived_at, note; unique per student and date |
| `quran_progress` | student_id, date, lesson_type, juz, from_page, to_page, lines_memorized, note, recorded_by, recorded_at. Old columns surah, from_ayah, to_ayah and cumulative_lines are not used for new entries |
| `student_memorized_juz` | student_id, juz, marked_at; unique per student and juz |
| `juz_tests` | student_id, juz, started_on, finished_on, started_by, finished_by |
| `payments` | student_id, period_month, amount, status, paid_at |
| `settings` | one row per school, see §10 |
| `schedule_groups`, `schedule_group_days` | name, teacher_id; per weekday start_time, tardy_grace_minutes, absence_check_time |
| `school_weekly_patterns`, `school_breaks`, `school_special_days` | the calendar in §5.4 |
| `notifications` | log of every text: recipient, trigger, body, status, dedupe_key, delivery_mode |
| `inbound_messages`, `absence_reports` | parents' texts and the reports made from them |
| `announcements` | message, audience, status, send_at, results |
| `school_sms_config`, `platform_admins` | server only, no access from any login |

Enums: `lesson_type` = sabaq, sabaq_para, dhor. `attendance_status` = present, tardy, absent, excused. `role` = admin, moderator, parent.

### 9.1 New for the app (PROPOSED)

```sql
create type lesson_result as enum ('good', 'mistakes', 'fail');  -- green, yellow, red

alter table quran_progress
  add column result    lesson_result,  -- null = recorded before colours existed
  add column client_id uuid;           -- made on the phone; stops double saves

create unique index quran_progress_client_id
  on quran_progress (school_id, client_id) where client_id is not null;
```

Push notifications also need a table of device tokens per user, with RLS so people manage only their own.

### 9.2 Security rules (not negotiable)

- RLS on every table. Never turn it off to make something work.
- Every school table has `school_id`, and every policy checks it against the signed-in user's school.
- Parents reach a child only through the `parent_has_student()` helper. Do not query `student_guardians` directly inside a policy; it causes infinite recursion.
- Server code using the service-role key bypasses RLS, so it must filter by school itself.
- These are children's records. No names or phone numbers in logs, crash reports, analytics or push text shown on a lock screen beyond what is needed.
- Test with two schools and two families that neither can see the other.

---

## 10. Alerts and settings

| Alert | When | Goes to |
|---|---|---|
| Low grade | A saved grade is below the floor (70) | Admin only. The code can text parents too (`includeGuardians`) but passes `false` |
| Behind pace | Gap reaches the limit (10 points); once per course per week | Parent and admin |
| Missing work | Reaches the limit (3); once per course per week | Parent and admin |
| Absence check | At the group's check time, one text per group | Admin |
| Not checked in or absent | 60 minutes after that, if still unresolved | Parent |
| Tardies | 3 in the student's last 7 school days | Parent |
| No new sabaq | 7 school days without one | Parent and admin |
| Revision overdue | More than 21 school days; once per week | Parent and admin |
| Tuition overdue | After the 5th, at most weekly | Parent and admin |
| Special day, announcement | As scheduled | Parents in scope |
| Daily digest | 3:00 PM on school days | Admin |

Numbers are defaults an admin can change. Other settings: school start (8:00 AM), tardy window for students without a group (2 hours), term start and end dates.

How texting behaves:
- Each school has a mode: **off** (log only), **test** (all texts go to one test number) or **live** (needs platform approval).
- Every text is logged and checked for duplicates first. Dry runs and failed sends do not block a real one. Give up after 3 failures.
- Time-based checks run every 10 minutes from the database scheduler, in each school's own time zone. Tuition runs once a day.
- **As of the last status note, texting was not live**: no Twilio number had been bought and carrier (A2P 10DLC) registration was not done. Ask the owners for the current state.

Should a parent with the app get a push, a text or both? OPEN (question 10). PROPOSED: push if they have the app, text if they do not, and always text for absences.

---

## 11. Getting into the app stores

| Item | Detail |
|---|---|
| Apple | $99 a year. An organization needs a D-U-N-S number. Nonprofits and accredited schools can ask Apple to waive the fee |
| Google Play | $25 once. A **personal** account created after Nov 13, 2023 must run a closed test with 12 testers for 14 days in a row before release |
| Account deletion | Apple requires apps that let people create an account to let them delete it inside the app |
| Review login | Apple needs a working demo account. Use a fake school with fake students, never real data |
| Privacy | A public privacy policy is needed. Be exact about children's data in both stores' privacy forms |

Register as an **organization**, not a personal account. Start early: the D-U-N-S number and checks can take weeks. The owners create all accounts and enter all passwords and keys. Claude never does.

---

## 12. OPEN questions for the owners

The owners' own document, "ControlPad app: features and new ideas", lists the same questions in a different order, with an answer column. Ask for a current copy before assuming a question is still open.

1. Does each of sabaq, sabaq para and dhor get its own colour, or one colour for the whole lesson?
2. Does a red sabaq count toward memorized lines? (Proposed: no.)
3. Do parents see the colours? Right away, or only good news and repeated reds?
4. Should repeated reds alert someone? How many?
5. Should colours change the Quran score?
6. Do admins get the whole app, or daily work in the app and setup on the website?
7. Only Salaam Institute, or many schools as today?
8. Same database as the website, or a clean start?
9. Do teachers enter GCVS grades on the phone, or is that kept on a computer?
10. For parents with the app: push, text or both?
11. How do parents sign in: a code by text, or email and password made by the admin?
12. Is sabaq always counted in lines, or also in pages?

---

## 13. Working agreement and change log

**Build order (PROPOSED):**
1. Expo project, sign-in, roles, test data.
2. Add-lesson screen with colours. Put it in a real teacher's hands before going on.
3. Teacher Today list, attendance, student page.
4. Parent app with real data, then push notifications.
5. Server side: alerts, scheduled jobs, texting.
6. Admin screens, course grades.
7. Store accounts, privacy pages, test release, launch.

**For every change:** one small branch at a time, tests for every rule, named constants instead of loose numbers, database changes only as migration files, tested on a non-production project first. If a request conflicts with this file, say so before building.

**What this file is based on:** the old repo's `docs/PROJECT_PLAN.md`, `docs/DATA_MODEL.md` and the source files for the Quran, attendance, scoring, alert and parent screens. The app was not run and the live database was not checked. Parts of `CLAUDE.md` and `docs/SETUP.md` were not reviewed, so read those in the repo before touching server code. The old plan's status section (§10) is out of date in places.

| Date | Change |
|---|---|
| 2026-12-30 | First version: current features, app goals, lesson colours, one-student entry |
