# ControlPad app: build specification, version 1

Written 30 December 2026, for Claude Code. Revised the same day; Appendix C lists what changed and why. Save this file as `docs/SPEC.md` in an empty project folder.

**What we are building.** One phone app for Salaam Institute in Springfield, Massachusetts. Teachers record each recitation in a few taps. Parents get the day's record as a message and can look back at past days in the app.

**Why.** The school already has a website, ControlPad, that records Quran lessons. Teachers stopped using it because it showed too much on a phone. When a choice trades teacher speed against anything else, teacher speed wins.

**What version 1 is.** Quran lessons, attendance, and the parent's view of both. Before the pilot, school grades and five more features are added, in the order given in section 13. The rest of ControlPad (tuition, scores and top performers) stays on the website and moves over later.

**Who it is for.** One school with a few teachers. The first draft assumed about 10 students per class, but ControlPad was planned for 50 or more students, sometimes under one teacher. Every list must work for both. **Confirm the real class sizes before Phase 2.**

**Other documents.** `docs/HANDOFF.md` describes the old website. For version 1, this file wins wherever the two disagree.

**How to use this file**

1. Start Claude Code in the project folder and say: "Read docs/SPEC.md and do Phase 0 only."
2. After each phase, check its "Done when" list on a real phone before asking for the next one.
3. If the school changes its mind, change this file first, then ask for the code to follow.

**Contents:** 1 Decisions · 2 People · 3 Recording a recitation · 4 Screens · 5 Messages to parents · 6 Look and feel · 7 How it is built · 8 Rules for the code · 9 Build phases · 10 Tests that must exist · 11 Release and running costs · 12 Left out on purpose · 13 The website's other features · 14 School grades · 15 Early warnings and school breaks · 16 The admin's daily summary · 17 Fuller attendance · 18 Parents reporting an absence · 19 Announcements · 20 Speed · 21 Who can reach what · 22 The web pages · 23 Texting · 24 The pilot kit · 25 The stores · Appendix A Database · Appendix B Quran index script · Appendix C Changes

---

## 1. Decisions

### Settled so far

| Topic | Decision |
|---|---|
| App | One app on the App Store and Google Play. Teachers and parents sign in to different views. |
| Stack | React Native with Expo, and Supabase for the database and sign-in. |
| Results | **Good** (green), **Mistakes** (yellow) or **Fail** (red), for every recitation. Good and Mistakes move on. Fail sets the same portion again. |
| Entering a lesson | One student at a time, on a big, simple screen. Never a grid of the whole class to fill in. |
| Mushaf | Every student may use a different print from a different publisher. Nothing may depend on one publisher's page layout. |
| What is recorded | Sabaq: how many lines. Sabaq para: how many pages and which ones. Dhor: which juz and how much of it. The teacher can also count mistakes, but never has to. |
| What parents see | The result and the teacher's note. Never the number of mistakes. |
| Messages | One message a day with the day's record, and an alert when a student is absent. Admins hear when a parent reports an absence, and that parent when it is decided. Parents hear when there is a new announcement for them. The reason of an absence is never in a message, and neither is the text of an announcement. Past days are in the app. No signature. |
| Internet | The classroom Wi-Fi is reliable, so there is no offline mode. |
| School | Salaam Institute only. The app will not serve other schools. |
| Database | A new, empty one. Nothing is copied from the website. |
| Absences | Admins are told first. Parents are told an hour later, unless it has been corrected. |
| Texting | Version 1 starts with app notifications. Texting is built and switched off, until the school's number is approved and Muaz says so. Section 23. |
| Lessons and attendance | Muaz tried both on his phone and approved them on 31 December 2026. The lesson screens are connected to the database now. A teacher tries the app on the test site (section 7). |
| Before the pilot | School grades first, then early warnings with school breaks, the admin's daily summary, fuller attendance, parents reporting an absence, and announcements. |
| When a juz was last heard | The app works it out from what was recorded. It never asks. Until something is recorded, it shows "Not heard". |
| School grades | Entered like a lesson: one student, one school class after the other, never a table of all students. Old grades are kept. A grade under 70 is pointed out to admins only. Section 14. |
| Early warnings | No new sabaq for 7 school days, a finished juz not heard for more than 21, and several Fails in a row. School breaks do not count. For admins only. Section 15. |
| Daily summary | One screen for admins: today's problems, and which classes still have attendance or lessons to enter. Section 16. |
| Fuller attendance | Schedules, such as Quran only, for students who come on fewer days or start later. The time a late student arrived, and how often someone was late. Section 17. |
| Reporting an absence | A parent reports it in the app, with a reason. An admin decides whether it is excused. Section 18. |
| Announcements | An admin writes to all parents, or to those of chosen classes. Parents get a message that there is one, and read it in the app. Section 19. |

### Assumed until someone confirms

Build with these. The last column shows what changes if one is wrong.

| # | Assumption | If it is wrong |
|---|---|---|
| A1 | Once texting is on, a parent gets a text only where the app's message cannot arrive, and never both. By default only absences are texted (section 23). | One setting for the day's record. Both ways at once would be a change in `hand_over_to_texts`. |
| A2 | Attendance is taken once a day: present, late, absent or excused. Excused means the school already knows, so no alert goes out. | `attendance` table and its screen. |
| A3 | The class teacher or an admin hears juz tests. They are recorded like dhor. | The juz test form. |
| A4 | School runs Monday to Thursday and Saturday, as on the website. The daily message goes out at 5:00 pm. | School settings. No code. |
| A5 | Everyone who signs in has an email address. A parent who only gets texts needs just a phone number. | Sign-in screen and Supabase Auth settings. |
| A6 | The app is in English only. | Every screen, so ask before Phase 2. |
| A7 | The book's Salah, Home Learning, Signature and Parent's Comments columns are not needed. | New tables. Nothing existing changes. |
| A8 | The school is in Massachusetts, so the Supabase region is US East and the time zone is `America/New_York`. The school still has to check which student privacy rules apply to it. | Moving region later means moving the whole database. |
| A9 | The app is called "ControlPad", because it will grow beyond Hifdh. | The name and icon can change at any time. **Choose the bundle ID in Phase 0** (for example `org.yourschool.controlpad`), because it is permanent once the app is in a store. |
| A10 | Sabaq lines marked Fail do not count toward the student's total or pace. | One rule in `features/recitations`. |
| A11 | Messages are kept for 30 days and then deleted (section 5). The records in the app stay. | One number in the school settings, `keep_messages_days`. No code. |

---

## 2. People

| | Parent | Teacher | Admin |
|---|---|---|---|
| See a student's records | Own children | Own class | Everyone |
| See mistake counts | No | Own class | Everyone |
| Record or correct recitations and attendance | No | Own class | Everyone |
| Set a student's mushaf, current juz and finished juz | No | Own class | Everyone |
| See school grades | Own children | Own class | Everyone |
| Enter school grades, and correct today's | No | Own class | Everyone |
| See which grades are under 70, as an alert | No | No | Yes |
| See early warnings, and the daily summary | No | No | Yes |
| Add students, parents, teachers, classes and school classes | No | No | Yes |
| Change school settings and school breaks | No | No | Yes |

- An admin creates every account. There is no public sign-up.
- One person can be both a teacher and a parent. They get a "Switch view" button on the account screen. A teacher whose child is in another class sees that child as any parent would, without mistake counts.
- A child can have several parents, each with their own login. A parent can have several children.
- An admin is a member of staff with extra tools, so an admin can also teach a class.
- Store only what the app needs: names, parents' and teachers' emails, parents' phone numbers for texting, attendance and recitations. No birth dates, photos, addresses or ID numbers. Students have no login.

---

## 3. Recording a recitation

This is the heart of the app. A normal sabaq must take four taps: student, last ayah, result, Save. Sabaq para and dhor are already filled in, so when nothing changed they take two each: result, Save. A whole student is then eight taps and should take under 15 seconds.

### What each kind needs

| Kind | The teacher enters | Already filled in |
|---|---|---|
| Sabaq | Last ayah, lines | Start, from what was set as next. Lines are estimated. |
| Sabaq para | First and last page, as printed in the student's own mushaf | The pages from last time |
| Dhor 1 and Dhor 2 | Juz, and which quarters of it | What was set as next for that dhor |
| Juz test | Juz, and which quarters of it | The booked test, full juz |

Every kind also takes a result, an optional count of mistakes, and an optional note to parents (up to 500 characters).

- **The result is the teacher's judgement.** The app never works it out from the count.
- **Not counted is not zero.** If the teacher did not count, send `p_mistakes` as null and show nothing. Never show "0 mistakes" for a lesson that was not counted.
- **When a juz was last heard is never asked for,** not in the form and not in a student's set-up. The app works it out from the recorded dhor and juz tests. Until there is one, the juz shows "Not heard".
- **Second dhor.** Ask for Dhor 2 only if one is set as next for that student. Otherwise show a small "Add a second dhor" button.

- **Stopped partway.** A long ayah can take several days. For sabaq, a checkbox records that the student stopped inside the last ayah.
- **Order of surahs.** Some students work through Juz 30 backwards, from An-Nas to An-Naba. Each student is set to forwards or backwards.
- **Corrections.** Saving the same student, day, kind and dhor number again replaces the first save.
- **Deletions.** Deleting today's record also puts what is next back to the deleted portion. Otherwise the student would skip a lesson nobody heard. Deleting a past record leaves what is next alone.

### What comes next

The app suggests the next portion and the teacher can change it in the same form. It is saved together with the recitation.

| Kind | After Good or Mistakes | After Fail |
|---|---|---|
| Sabaq | The ayah after the last one. If stopped partway, the rest of that ayah. At the end of a surah, the next surah, or the one before it for a student working backwards. | The same ayahs |
| Sabaq para | From the same first page to the latest sabaq (`page_to` is left empty) | The same pages |
| Dhor | See the rules below | The same juz and quarters |
| Juz test | Nothing, until a test is booked | The same juz, and the teacher picks a date |

Dhor, after Good or Mistakes:

1. If the portion did not reach the 4th quarter, continue in the same juz with the same number of quarters, or as many as are left.
2. Otherwise move to the finished juz that has waited longest since it was last heard, starting at its 1st quarter, with the same number of quarters. Skip the juz just heard and the juz set for the other dhor. A juz never heard has waited longest. On a tie, take the lower number.
3. If no other juz is left to choose, repeat the same one.

When a teacher fills in or corrects a **past** day, do not touch what is set as next (send `p_next` as null). The one exception is a juz test filled in late: it clears a booking that was due by that day.

### Estimating lines for any mushaf

Publishers break pages differently, so the app stores no page layouts. It estimates lines from the number of letters in the ayahs and the lines per page of the student's print. The teacher can correct the number, and the corrected number is what gets saved.

This was tested against line-by-line data for the printed 15-line Madani mushaf. For a sabaq of 3 to 10 lines, the estimate was within one line about 97% of the time. No other print was available to test, so check the others with real students in the pilot.

```ts
// src/features/quran/lines.ts
import surahs from './surahs.json'; // made by scripts/build-quran-index.mjs (Appendix B)

export type Ayah = { surah: number; ayah: number };

/** Typical page count of a print, by its lines per page. Publishers differ by a page or two. */
export const PAGES: Record<number, number> = { 9: 1890, 13: 848, 14: 731, 15: 606, 16: 548, 17: 487 };
const HEADING_LINES = 230; // surah titles and basmalas, which nobody counts as sabaq
const ALL_LETTERS = surahs.reduce((sum, s) => sum + s.letters.reduce((a, b) => a + b, 0), 0);

export const ayahCount = (surah: number) => surahs[surah - 1].letters.length;

/** Every ayah from start to end. An end in an earlier surah means the student works backwards. */
export function passage(start: Ayah, end: Ayah): Ayah[] {
  const step = end.surah < start.surah ? -1 : 1;
  const out: Ayah[] = [];
  for (let s = start.surah; ; s += step) {
    const first = s === start.surah ? start.ayah : 1;
    const last = s === end.surah ? end.ayah : ayahCount(s);
    for (let ayah = first; ayah <= last; ayah++) out.push({ surah: s, ayah });
    if (s === end.surah) return out;
  }
}

/** Lines the passage takes up in the student's print, or null if we do not know the print. */
export function estimateLines(start: Ayah, end: Ayah, linesPerPage: number | null): number | null {
  if (linesPerPage === null || !(linesPerPage in PAGES)) return null;
  const letters = passage(start, end).reduce((sum, a) => sum + surahs[a.surah - 1].letters[a.ayah - 1], 0);
  const textLines = PAGES[linesPerPage] * linesPerPage - HEADING_LINES;
  return Math.max(1, Math.round((letters / ALL_LETTERS) * textLines));
}
```

If the print is "another print" (null), show no estimate and let the teacher enter the lines.

### Estimated finish

Years to finish = (juz left ÷ 30) × pages × lines per page ÷ lines per day ÷ study days per year.

This is how the record book's Memorisation Timescale works, and it agrees with the book to within about a month on every row except 3 lines a day. For lines per day, use the student's own pace: lines from sabaqs not marked Fail over the last four weeks, divided by days attended. Staff only.

### Worked cases

Turn every row into a test. They were produced by running this logic.

**Lines**

| Passage | 13-line | 15-line | 16-line |
|---|---|---|---|
| Al-Mulk 1 to 5 | 8 | 7 | 7 |
| An-Nisa 71 to 74 | 9 | 7 | 7 |
| An-Nisa 75 to 76 | 8 | 6 | 6 |
| Ya-Sin 1 to 12 | 12 | 10 | 9 |
| Al-Kahf 1 to 10 | 14 | 11 | 11 |
| Al-Baqarah 282 | 18 | 15 | 14 |
| An-Nas 1 back to Al-Falaq 5 | 5 | 4 | 4 |

**Next sabaq**

| Recited | Result | Next |
|---|---|---|
| An-Nisa 75 to 76 | Good | From An-Nisa 77 |
| An-Nisa 75 to 76 | Mistakes | From An-Nisa 77 |
| An-Nisa 75 to 76 | Fail | An-Nisa 75 to 76 again |
| An-Nisa 170 to 176, forwards | Good | From Al-Ma'idah 1 |
| Al-Falaq 1 to 5, backwards | Good | From Al-Ikhlas 1 |
| Al-Baqarah 282, stopped partway | Good | The rest of Al-Baqarah 282 |
| An-Nas 1 to 6, forwards | Good | Nothing left. Ask the teacher. |

**Next dhor**, when the days since last heard are Juz 1: 2, Juz 2: 6, Juz 3: 5, Juz 4: 1, Juz 30: 2

| Recited | Result | Next |
|---|---|---|
| Juz 2, 1st quarter | Good | Juz 2, 2nd quarter |
| Juz 2, first half | Good | Juz 2, second half |
| Juz 2, second half | Good | Juz 3, first half |
| Juz 2, full, with the other dhor set to Juz 3 | Good | Juz 1, full |
| Juz 2, first half | Fail | Juz 2, first half again |
| Juz 30, full, with no other juz finished | Good | Juz 30, full |

**Finish**

| Print | Lines a day | App | Book |
|---|---|---|---|
| 13-line | 13 | 4 years 3 months | 4 years 3 months |
| 13-line | 39 | 1 year 5 months | 1 year 6 months |
| 15-line | 10 | 4 years 7 months | 4 years 6 months |

**Words for results**

| Saved as | Teachers see | Parents see |
|---|---|---|
| `good` | Good | Good |
| `mistakes` | Mistakes | Passed with mistakes |
| `fail` | Fail | To repeat |

**Wording of portions**, used in the app and in messages

| Portion | Text |
|---|---|
| 4:75 to 4:76 | An-Nisa 75 to 76 |
| 4:75 only | An-Nisa 75 |
| 113:1 to 114:6 | Al-Falaq 1 to An-Nas 6 |
| 2:282, stopped partway | Al-Baqarah 282 (in part) |
| Juz 5, pages 82 to 89 | Juz 5, pages 82 to 89 |
| Juz 2, all quarters | Juz 2 |
| Juz 2, quarters 1 and 2 | First half of Juz 2 |
| Juz 2, quarters 1 to 3 | First three quarters of Juz 2 |
| Juz 2, quarter 1 | 1st quarter of Juz 2 |
| Juz 2, quarters 1 and 3 | 1st and 3rd quarters of Juz 2 |

---

## 4. Screens

```
Sign in
├─ Staff view    Record · Students · Summary (admins only) · Manage (admins only)
├─ Parent view   Daily record · Progress · Grades
└─ Account       opened from the header in either view
```

If `docs/screens/` holds pictures of the design, follow them for layout. Where a picture and this file disagree, this file wins. Every screen needs loading, empty and error states, and every list can be pulled down to refresh. If a screen cannot be drawn at all, the app says that something went wrong and offers to try again, instead of a blank page.

### Sign in

Enter an email, then the 6-digit code sent to it. Always answer "If this email is registered with the school, a code is on its way", so nobody can find out who has an account. A small "Use a password instead" link exists for the app store reviewers' accounts.

### Record (staff home)

- Title "Today's class", the date, and how many students are here. Tapping the date opens an earlier day, to fill in what was missed. Future days cannot be chosen.
- A list with one large row per student: the name, and a small mark for each part of the lesson (Sabaq, Para, Dhor). The marks only show progress and cannot be tapped.
- Students who still need something recorded come first. Finished students move below. A search box appears when the class has more than 15 students.
- One tap anywhere on the row opens the record form at the first part not yet recorded. A small arrow on the row opens the student page.

| Mark | Looks like |
|---|---|
| Not recorded | A hollow bead |
| Good | A green bead, with a tick |
| Mistakes | A yellow bead, with an exclamation mark |
| Fail | A red bead, with a repeat arrow |
| No finished juz yet | A dash for dhor |

- An absent student's row sits at the bottom. It says "Absent" and how the parents' alert went: "Parents will be told at 9:05", "Parents told", "Not reached, please call" or "No parent to alert". An excused student's row says "Excused". Neither opens the record form until attendance is corrected.
- Until attendance is taken, a "Take attendance" button takes the place of the count. Lessons can still be recorded first. Tapping the count opens the attendance again, to correct it.
- A student without a set-up stands in a group of their own, "Not set up yet". Tapping the row opens the student page, which asks for the set-up first.
- "Record a juz test" below the list picks a student, then opens the form.
- Admins, and teachers with more than one class, get a class picker.

### Attendance

Everyone starts as Present. Tap a student to switch between Present, Late, Absent and Excused, then save once. Late also notes the time (section 17). It can be reopened and corrected, from the class list, and under Students when someone is not here.

### Record form

- One student fills the screen, one part at a time. From top to bottom: the student's name in large type, tabs for the parts (with a tick on the ones done), the portion, three large result buttons, Save.
- The result buttons are the biggest things on the screen: green Good, yellow Mistakes, red Fail, each with its word and an icon.
- The mistake counter, the note and what is next sit in one closed row called "Details". What is next also shows there as one short line, so the teacher can see it without opening anything.
- **Save moves on by itself:** to the student's next part, and after the last part to the next student who still needs a lesson. Any part can be skipped by tapping another tab or going back to the list.
- The lower half is the same component in the same place on every kind.
- **Sabaq:** beads for the next 15 ayahs, each with its number and the estimated lines up to it. Tapping one marks everything from the start to there. "More" adds 15. Where the beads pass into another surah, show its name. Tapping "From An-Nisa 75" opens a surah and ayah picker. The lines have their own minus and plus.
- **Sabaq para:** first page and last page with minus and plus. Tapping a number opens the keypad. The juz can be changed.
- **Dhor:** finished juz only, each showing the days since it was last heard, or "Not heard" when nothing has been recorded for it yet. Four quarters to tap, with shortcuts for full juz, first half and second half.
- **Juz test:** like dhor, but the current juz can also be chosen. When a test on the current juz is passed, ask "Mark Juz 5 as finished?" If yes, add it to finished juz and ask which juz is next. A test can be booked with a date.
- Save needs a portion and a result. If saving fails, keep everything on screen, say "Not saved. Check the connection and try again", and offer Retry. If the student is not in one of this teacher's classes any more, say that instead of blaming the connection. Leaving with unsaved changes asks first. The app gives up on an answer after 15 seconds, so that a dead connection says "Not saved" instead of waiting. If someone else marks the student absent meanwhile, what was entered can still be saved.
- Opening a part that is already recorded shows the saved record, to correct or delete. When someone else records the part while the form is still untouched, the form shows that record. What was entered always stays, and Save then corrects the other record.

### Students, and the student page

- A searchable list. Admins see all classes.
- **School grades:** the student's school classes, each with the last grade. Section 14.
- **Set-up:** lines per page, publisher, current juz, finished juz, forwards or backwards. A new student has no set-up yet, so ask for it first.
- **History:** a week at a time, laid out like the record book, with the week's total sabaq lines.
- **Juz:** 30 beads showing finished, current and not yet. Tapping a finished one shows when it was finished and last heard.
- **Juz tests:** results, and any booked test.
- **Pace and estimated finish** (section 3).

### Summary (admins)

Today's problems on one screen. Section 16.

### Manage (admins)

- **Students:** add, move class, mark as left, delete for good. Deleting asks twice, because it removes every record.
- **People:** add a parent or teacher, link parents to children, remove a login. Each person shows "Messages on" or "No messages yet", so the school can see who still needs help with the app. "Share invitation" opens the phone's share sheet with a ready-written message: the app link and the email to sign in with. A parent's page also says whether they agreed to texts, and an admin records that there. Section 23.
- **Classes:** add, rename, choose teachers. Adding a second teacher covers an absent one.
- **School classes:** math, English and so on, and who takes them. Section 14.
- **School breaks:** the holidays, which early warnings leave out. Section 15.
- **Schedules:** for students who come on fewer days, or start later. Section 17.
- **School:** name, time zone, school days, when the school starts, message time, how long to wait before telling parents of an absence, study days per year.

### Daily record (parent home)

- The child's name, which becomes a switcher for a parent with several children. The date, and whether the child was present, late or absent.
- A row of the week's school days to tap, and arrows to other weeks. It opens on the latest day with a record.
- What was recited, with the result for each, and the teacher's notes under the teacher's display name.
- What is next, on the latest day only, including any booked juz test.
- For an empty day: "Nothing was recorded on this day."

### Progress (parent)

The 30 juz beads, juz test results, the booked test, and sabaq lines for each of the last eight weeks.

### Grades (parent)

The child's school classes, each with the last grade and the ones before it. Section 14.

### Account

Name and email, switch view, whether messages are on (with a link to the phone's settings), sign out, delete account, privacy policy, and credits.

---

## 5. Messages to parents

### The daily record

Sent at the school's message time on school days, once per child to each parent, and only if something was recorded that day.

```
Title   Yusuf, Wednesday 6 January
Body    Sabaq: An-Nisa 75 to 76. Good
        Sabaq para: Juz 5, pages 82 to 89. Passed with mistakes
        Dhor 1: First half of Juz 2. To repeat
        Dhor 2: Juz 3. Good
        Ustadh Kareem: Fluent sabaq today. Please listen to the first half of Juz 2 at home tonight.
```

Give each note its own line, starting with the teacher's display name. Tapping the message opens that day in the app. If a record is corrected afterwards, the app shows the correction and no second message goes out.

### Absence

- **Admins first.** Saving a student as absent today tells every active admin about two minutes later. The short wait lets a teacher undo a slip. If several students are absent, each admin gets one notification with all the names.
- **Then parents.** "Yusuf is absent today" goes to each parent 60 minutes after the student was marked absent. The wait is a school setting (`absence_alert_minutes`).
- Correcting attendance to Present, Late or Excused before then stops the parents' alert.
- Parents are told on time even if no admin has seen the notice. A parent who reported the absence is not told of it again (section 18).
- If the absence is corrected after the alert went out, parents get a follow-up: the student arrived late, or the alert was a mistake.
- If the student is then marked absent again, parents are alerted again. This time it takes two minutes, because they believe the child is at school. The last message a parent gets must always be the true one.
- Excused students send nothing. Changing Absent to Excused stops an alert that has not gone out, and sends no "is at school" message.
- Late arrivals show in the app only, unless the parents had already been told that the student was absent.
- Filling in a past day sends nothing.
- Recording a recitation never cancels an absence. A slip on the wrong row must not tell a parent that an absent child is at school.
- A phone can be off or have notifications disabled. This alert does not replace the school's own way of reaching parents about a missing child, and staff see when it was not delivered.

### Reported absences

Section 18 is about the reports themselves. Two messages belong to them. **Neither ever says the reason,** in its title, in its text or in what travels with it, because it can be read on a locked phone. It only says that the app has more.

**To the admins, when a parent reports an absence.**

```
Title   Absence reported for Yusuf
Body    Open the app to see the days and to answer.
```

- It goes to every active admin about two minutes after the report, whatever day the report is for. Reports that are due at the same moment are one notification, with all the names: "3 absences reported".
- An admin who reports an absence of their own child is not told about it. The other admins are.
- A report that is taken back or answered before the notice goes out takes the notice with it. One that is corrected to other days adds no second notice: the first says nothing that has changed.
- A tap opens the summary, where the reports are on top.

**To the parent who reported it, when an admin has decided.**

```
Title   Yusuf: absence excused
Body    Monday 4 January to Friday 8 January.

Title   Yusuf: absence not excused
Body    Monday 4 January. If you have a question, please contact the school.
```

- It goes out two minutes after the decision, so that an admin can undo a slip. It names the days, because a parent can have reported more than one absence, and never says "today", because a phone can be off until tomorrow.
- **When the decision is changed,** the parent hears the new one, again after two minutes. If the first has not gone out yet, only the new one does. On the phone the new one takes the place of the old one. The last message is always the decision that stands, also when the decision changes back and forth, or changes while a message is on its way.
- Only the parent who reported it hears. The other parent sees the decision in the app. An admin who decides about a report of their own hears nothing.
- When the report is taken back, a message that has not gone out goes with it.
- A tap opens the child's daily record, where the reports are. When the absence is over, it opens on its last day.

### Announcements

Section 19 is about the announcements themselves. **The message never holds the text,** not even the first words, because it can be read on a locked phone, and an admin may have written why somebody is away. It only says that there is one.

```
Title   New announcement
Body    Open the app to read it.
```

- It goes to every parent who can read that announcement in the app: those with a child who is at the school now, in one of its classes, or in any class when it is for everyone. A parent of several children gets one message, not one for each child. Announcements that are due at the same moment are one message too: "2 new announcements".
- It goes out two minutes after the announcement is posted, so that an admin can undo a slip.
- **Right before it goes out, the sender asks the database once more** whom it is still for. A parent who cannot read the announcement any more, or has read it already, gets nothing. Neither does anyone when it is more than two weeks old, because then it is not new in the app either.
- **A correction of the text sends nothing again.** When it is corrected before the message goes out, that one message opens the corrected text.
- **When it is corrected to other classes,** the parents who can read it only since then get a message, again after two minutes. Nobody gets a second one, and those who cannot read it any more get none if theirs has not gone out yet.
- **When it is deleted,** every message that has not gone out goes with it. One that is on a phone already cannot be taken back. It says nothing about what was in it, and a tap opens the app, where the announcement is gone.
- An admin who is a parent is not told about what they posted themselves.
- A tap opens the daily record, where the new announcement is on top.

### How delivery works

The database rules in Appendix A already queue absence alerts and stop duplicates. Migration 0017 does the same for reported absences, and 0018 for announcements. `send-messages` runs every minute and does three things:

1. **Queue the daily record.** On a school day, once the school's local time has reached the message time, write one message per child and parent. Skip students with nothing recorded, and wait until a student's records have not changed for 15 minutes, so a teacher who is still typing at 5:00 pm does not send half a day. The unique rule on `messages` makes this safe to repeat.
2. **Send what is due.** Take messages with `claim_due_messages()`. Send to every phone the parent has, at most 100 per request to Expo's push service. Combine an admin's `absence_review` messages into one notification, and their `absence_report` messages into another, because they open different screens. Combine a parent's `announcement` messages into one as well. Mark `sent_at` once Expo accepts it, even if `send_after` was changed meanwhile. If the parent has no phone registered, set `last_error` to `no_phone` and leave it unsent.
3. **Settle.** Check tickets older than 15 minutes. If Expo answers `DeviceNotRegistered`, delete that phone. If none of a parent's phones got the message, set `last_error` to `not_delivered`, so that staff see "Not reached, please call".

Right before each request to Expo, look at the list of phones once more. Someone may have signed out or deleted their account since the run began, or someone else may have signed in on the phone.

Ask for notification permission after the first sign-in, with one sentence on why. If the answer is no, the app still works and the account screen says that messages are off.

### What is kept, and for how long

A message repeats what the app shows anyway, with a child's name and a teacher's notes in it. So it is deleted when nobody needs the copy any more.

| What | Deleted | Why then |
|---|---|---|
| A message that was sent, that was given up after five tries, or that was put aside | 30 days after the last thing that happened to it | A parent or an admin can ask "was I told?" for about a month, also after a school break. The absence, the lesson and the announcement themselves are in the app and stay. |
| A message that can still be sent or tried again | Never | It still has to arrive. |
| A push ticket | As soon as Expo says what became of it, and after a day at the latest. When the sender does not run, after two days. | Expo forgets its answer after 24 hours, so an older ticket is good for nothing. |
| A phone's address (its push token) | When its owner signs out, turns messages off or deletes their account, when an admin removes or switches them off (section 21), and when Expo says that the app is gone | It is of no use after that. |

- **The 30 days are a suggestion,** and not Muaz's decision yet (A11). The one place to change it is `keep_messages_days` in the school settings, from 7 to 365 days. It is not on a screen: `update public.school_settings set keep_messages_days = 60;`
- **Nothing that still matters goes, however short the time is set.** The queue also keeps people from being told twice. So a message about today stays, and so does one about an announcement that is still new in the app (two weeks). Whether an alert arrived shows on the day itself only, so nothing on a screen changes.
- Who has read an announcement, lessons, grades, attendance and reports are not touched.
- **The database does it by itself,** every hour and at most 1,000 messages and 1,000 tickets at a time. A night that was missed is made up for in the hours after. It skips whatever someone else is working on, so it never holds up the sender, and two at once do no harm.
- **When it stops, somebody notices.** If it has not finished for a day, each run of the sender answers with an error that names `clean_up`, and writes it in its log.

**A phone's address is in one place in the database,** the list of phones (`push_tokens`). A ticket names the phone by a number that means nothing by itself. No message holds an address, and nobody can read one in the app, not even an admin. When the account goes, its phones, messages and tickets go in the same step. On the phone itself the app then forgets the address, takes the messages that were already shown off the lock screen, and asks the phone to make the address useless. Signing out clears the lock screen too. When an admin has removed someone, the app does this the next time it is open. If their login has run out by then, which takes about an hour, the address stays in the app on that one phone until the next person signs in there. It is on no list any more.

All the places where an address or the text of a message can be:

| Place | What is there |
|---|---|
| `push_tokens` | The address |
| `messages` | The text |
| `push_tickets`, and the log of the schedule in the database | Neither |
| The sender's log and its answers | Neither: numbers and error codes only |
| Supabase's log of requests | Neither. It holds the address (URL) of each request, so the app and the sender never put a phone's address in one. |
| The phone | Both: the app keeps the address, and the phone shows the messages |

**What we cannot reach:**

- **A message that is already on its way.** The sender looks at the list of phones right before each request. What it hands over in that same moment can still arrive.
- **Expo.** It says that it keeps the content of a message only until it has handed it over, and its answer for 24 hours. It does not say how long it keeps an address.
- **Apple and Google.** For a phone that is off they hold a message for up to four weeks.
- **Supabase.** It keeps its logs for a day on the free plan and 7 days on Pro, and daily backups for 7 days on Pro. The free plan has no backups.
- **The phone's own system,** and what someone has copied or photographed.

### Texting (Phase 8)

Section 23 says who is texted, about what, and how it is switched on. It uses the same messages: what cannot reach a parent in the app is handed over to a second sender, for parents who agreed to it.

The school wants this as soon as possible, so **register the number now, not when everything else is ready.** Twilio currently gives about 72 hours or more for the business profile and up to 5 business days for the campaign, and a rejection starts the wait again. It needs the school's legal name and EIN, a public website with a privacy policy and texting terms, and proof of how parents agree to be texted. Add that agreement to the enrolment form now.

An admin can add a parent with only a phone number. That parent never signs in, and gets texts once the agreement is recorded.

---

## 6. Look and feel

**The idea:** beads on a thread, the way a lesson is counted. A round bead is one thing: an ayah, a day, a juz, a part of the lesson. A hollow bead is still open and a filled one is chosen or done. The thread joins what belongs together. Everything sits on plain white, with no cards, no boxes around groups and no shadows. Space, the size of the type and the thread do that work.

Green, yellow and red are only ever used for results.

| Token | Value | Used for |
|---|---|---|
| `paper` | `#FFFFFF` | The background of everything |
| `ink` | `#0B2530` | Main text, and the ring around the chosen result |
| `quiet` | `#3E5A65` | Secondary text, and things that cannot be tapped now |
| `thread` | `#00566F` | The thread, beads, main buttons, headings, anything to tap or chosen |
| `wash` | `#CDE8EE` | Hairlines, such as the one above a bar at the bottom, and a button that cannot be pressed yet |
| `faint` | `#9DB9C2` | The edge of a bead or button that cannot be tapped now |
| `good` / `goodTint` | `#1B7A43` / `#DCF2E3` | Good: button and mark, and the button when another result is chosen |
| `mistakes` / `mistakesTint` | `#FFC93C` / `#FFF1C7` | Mistakes: the same, always with `ink` or `mistakesInk` on it, never white |
| `mistakesInk` | `#6B4E00` | Words about mistakes on white or `mistakesTint` |
| `fail` / `failTint` | `#B3261E` / `#FADCD9` | Fail: the same as Good |

- **Type:** Markazi Text, bold or semibold, for what is read first: titles (42), what is recited (34), names and portions in a list (28) and headings (26). Readex Pro, 400, 500 and 600, for everything else: 17 controls, 16 body, 15 labels, and 13 at the smallest. Both are free to use under the Open Font License. Markazi looks small for its size, which is why its numbers are large.
- **Headings** stand in the middle, in `thread`, with nothing around the group under them. Lists and forms start at the left.
- **Spacing:** 4, 8, 12, 20, 32.
- **Shapes:** round beads, and buttons with round ends. Main buttons are filled. Other buttons have a line around them, and turn filled when they are the chosen one of a set. A text field is a line to write on. The one box is a question that asks before something is lost.
- **Icons** are our own, drawn with the same round line as the thread. The account is a word, not an icon.
- **The app icon** is a string of three beads in white on `thread`, two filled and the next one hollow, like a lesson that goes on tomorrow. The opening screen shows the same string in `thread` on white. `assets/images/icon.svg` is the drawing.
- No gradients, glows, emoji or decorative Arabic text.
- Touch targets are at least 48 points. The three result buttons are circles of at least 72 points. The plus button for mistakes is wider, because it is tapped while listening. In the calendar, where seven days share a line, a day on a phone of 320 points is 45 wide. On a phone under 376 points the calendar uses the whole width for that.
- A word always goes with a colour, so nothing depends on seeing colour.
- Text follows the phone's text size setting. Titles and names grow by as many points as the body text does, not by as many times. Screens scroll rather than cut text off. With large text, what stood side by side goes under each other, and beads on a thread take fewer to a line. What stays in view around a list, such as the title and the button of a sheet, then scrolls along with it.
- The field that is being typed in always stays above the keyboard, on a screen and in a sheet.
- A word is never broken in the middle. A text with a word that is too long for its line gets smaller until the word fits, down to the size of our smallest text. Only an email address may go on to the next line.
- The words in the bar at the bottom stop growing where two of them no longer fit beside each other, at about one and a half times their size on the smallest phone. So the bar takes two lines at most, and never half of the screen.
- Every icon and mark has a screen reader label, such as "Yusuf, sabaq, not recorded".
- Use the student's name or "the student", never "he" or "she".
- Light theme only.

---

## 7. How it is built

### Stack

| Part | Choice | Notes |
|---|---|---|
| App | Expo SDK 58, TypeScript in strict mode | The latest stable version today. SDK 59 is in beta. If 59 is stable when you start, use it. Do not start on a beta. Needs Node 22.13 or later. |
| Navigation | Expo Router, in `src/app` | Protect the staff and parent areas with its route guards. |
| Server data | TanStack Query | The only cache. No other state library. |
| Backend | Supabase | Postgres, Auth, Edge Functions, Cron and Vault. |
| Session | `expo-sqlite` local storage | As in Expo's Supabase guide. |
| Checks on input | Zod | For forms and Edge Function input. |
| Dates | `date-fns` with `@date-fns/tz` | The school's time zone and the server's clock decide what "today" is, never the phone's. |
| Notifications | `expo-notifications` with Expo's push service | Needs a development build. Expo Go cannot receive them. |
| Styling | React Native `StyleSheet` and `src/theme.ts` | No UI kit. |
| Tests | Jest (`jest-expo`), React Native Testing Library, pgTAP, Maestro | |

### Folders

```
src/
  app/                    routes only: each file arranges feature components
    sign-in.tsx
    account.tsx
    staff/                record, students, manage
    parent/               daily record, progress
  features/
    auth/  attendance/  recitations/  students/  people/  messages/  quran/  grades/  texting/
                          each has api.ts (the only place that calls Supabase),
                          hooks.ts (TanStack Query), rules and their tests, components/
  components/             Button, Beads, Stepper, ResultPicker, Tile, Section, EmptyState, ErrorState
  lib/                    supabase.ts, dates.ts, query.ts
  theme.ts
  types/database.ts       generated by Supabase, never edited
supabase/
  migrations/  tests/  seed.sql
  functions/
    _shared/              describe.ts (wording), surah-names.ts, dates.ts, messages.ts and people.ts, used by the app as well. texting.ts and text-settings.ts
    send-messages/  send-texts/  text-replies/  manage-people/  delete-my-account/
  real/                   the school's own project: sign-in settings, and a look at whether it is set up right
scripts/                  build-quran-index.mjs, create-first-admin.mjs, paperwork-pages.mjs, build-real-site.mjs, records.mjs
.maestro/                 the whole-app flows (section 10)
docs/                     SPEC.md, screens/, paperwork/ (section 22), pilot/ (section 24)
CLAUDE.md
```

Give staff and parent routes real folders, as above. Two route groups with the same screen name, such as `(staff)/record` and `(parent)/record`, would share one address and clash. Files in `_shared` import nothing, so both the app and the Edge Functions can load them. `describePortion(portion, surahNames)` is handed the names for that reason.

### Sign-in

- Send a code with `signInWithOtp({ email, options: { shouldCreateUser: false } })` and check it with `verifyOtp({ email, token, type: 'email' })`.
- Turn off public sign-ups. Put `{{ .Token }}` in both the magic link and confirm sign-up email templates.
- Connect an email service (SMTP) before the pilot. Supabase's built-in one sends two emails an hour.

### Database

Appendix A is the first migration. In short:

| Table | Holds |
|---|---|
| `profiles`, `staff`, `guardians` | Every login, who is staff, and which children a parent has |
| `classes`, `class_teachers`, `students`, `schedules` | The school |
| `student_setup`, `finished_juz` | Each student's print, current juz and finished juz |
| `attendance`, `recitations`, `next_portions` | The daily record and what comes next |
| `absence_reports` | What parents reported, and what an admin decided (section 18) |
| `announcements`, `announcement_reads` | What the school told parents, and who has read it (section 19) |
| `recitation_mistakes` | Mistake counts, kept apart so parents can never read them |
| `courses`, `course_students`, `grades` | School classes, who takes them, and every grade (section 14) |
| `messages`, `push_tokens`, `push_tickets` | The message queue, and the phones of parents and admins. Old messages go by themselves (section 5). |
| `text_agreements`, `text_wordings`, `text_stops`, `texts` | Who agreed to texts and to which words, the numbers that replied STOP, and the queue of texts (section 23) |
| `school_settings` | One row: name, time zone, school days, message time |

Three points that are easy to undo by accident:

- **Mistakes have their own table.** Row rules in Postgres hide whole rows, not columns. If `mistakes` moved into `recitations`, every parent's phone could read it, even with nothing on screen.
- **Recitations are saved through `save_recitation` and deleted through `delete_recitation`.** The first writes the record, the mistakes, attendance and what is next in one step, with the caller's own rights. The second deletes the record and puts what is next back.
- **Absence alerts are queued by a database trigger,** so they always match what was saved. So are the messages about reported absences and about announcements.

Supabase's performance advisor will mention overlapping select rules. That is expected, and harmless: each rule looks a student up in a list that is made once (section 20).

### Edge Functions

| Function | Called by | Does |
|---|---|---|
| `send-messages` | Cron, every minute | Section 5 |
| `send-texts` | Cron, every minute, once texting is on | Section 23 |
| `text-replies` | Twilio | STOP, START and HELP, and what became of a text. Answers only to a request that Twilio signed. |
| `manage-people` | Admins, from the app | Creates, changes and removes logins. Checks that the caller is an admin. Creates the login already confirmed, then its rows, and removes the login again if a row fails. |
| `delete-my-account` | Any signed-in person | Deletes their login and personal details. Students' records stay with the school. |

Schedule the sender like this, with a secret key named `cron` kept in Vault. Migration 0004 does it, and also makes it do nothing while the address or the key is missing:

```sql
select cron.schedule('send-messages', '* * * * *', $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
               || '/functions/v1/send-messages',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_key'))
  );
$$);
```

The sender gets the address of the push service from the secret `PUSH_SERVICE_URL`, and has no default. A local database may only send to the stand-in in `scripts/fake-push.mjs`, and a hosted project only to Expo.

Set `verify_jwt = false` for `send-messages` and `send-texts`, and accept only that key, using `withSupabase({ auth: 'secret:cron' }, …)` from `@supabase/server`. It is false for `text-replies` as well, which looks at Twilio's signature instead.

### Environments and keys

- Three places: your computer (Supabase CLI with Docker), the test site, and production. Real students exist only in production.
- **The test site** is the free Supabase project `controlpad-test` in US East, and the web version of the app on the free Vercel project `salaamapp-test`, published from the branch `next`. Anyone with the link can sign in there as a teacher, a parent or an admin, so its database only ever holds made-up data. Every screen says so. It sends no messages, asks search engines not to list it, and starts again every night. A build for a phone never contains these logins, and a test proves it. `supabase/test-site/README.md` explains the rest.
- The old website's Supabase project, Vercel project and repository are not part of this app. Never touch them.
- `eas integrations:supabase:connect` links Expo and Supabase. The app gets only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Use publishable and secret keys. The older `anon` and `service_role` keys are being retired.
- Secret keys and `EXPO_ACCESS_TOKEN` live only in Edge Function secrets and Vault. Turn on Expo's enhanced push security, so that a leaked phone token is useless on its own.

---

## 8. Rules for the code

Copy this section into `CLAUDE.md` in Phase 0, so that it is read in every session.

1. Read `docs/SPEC.md` before starting a task. If the code and the spec disagree, stop and ask.
2. Do one phase, or one feature from section 13, at a time. Do not build ahead.
3. Routes in `src/app` only arrange components. Only `features/*/api.ts` calls Supabase.
4. Access rules live in the database. Hiding a button is not security. Every new table gets row level security, its own grants, and a test proving that a parent cannot read what they should not. Every new function gets its own grants too.
5. Never edit a migration that has been applied. Add a new one, then regenerate the types.
6. Secret keys never go in the app or in git.
7. Rules about lines, what is next, wording and dates are plain functions with tests beside them. No rules inside components.
8. "Today" comes from `lib/dates.ts`, in the school's time zone.
9. Never type Quran text, surah names or ayah counts by hand or from memory. They come from `surahs.json`, made by the script in Appendix B.
10. TypeScript stays strict. No `any`. No ignored errors without a comment saying why.
11. Before adding a package, check that Expo or something already installed cannot do the job. Install with `npx expo install`.
12. Expo and Supabase change often. Check their current docs or skills before using an API.
13. Every screen handles loading, empty and error.
14. Made-up names only, outside production. No student names in logs or error reports.
15. `npm run check` (types, lint, tests) passes before every commit. Keep commits small.
16. Work on a branch of your own, made from the latest `next`, and open one small pull request into `next` for each piece of work. It goes in when every GitHub check passes and someone other than its author, or a separate Claude task, has reviewed it. Only one piece of work at a time may add a migration.
17. Only Muaz merges into `main`. At most once a day, one pull request brings `next` to `main`.

---

## 9. Build phases

### Phase 0: Foundations

- Settle A9, then create the Supabase projects in US East.
- Install the official skills: `claude plugin install expo@claude-plugins-official`, then `claude plugin marketplace add supabase/agent-skills` and `claude plugin install supabase@supabase-agent-skills`.
- Create the app from Expo's default template and remove the demo screens. Set up the local Supabase stack.
- Write `CLAUDE.md` from section 8. Add the theme, the font and the shared components.
- Add `npm run check`, and run it on GitHub for every pull request.
- Make a development build for one iPhone and one Android phone. The iPhone build needs the paid Apple account. Until that is ready, use Expo Go, which is enough until Phase 5.
- Start two slow jobs now: the school's D-U-N-S number (section 11) and the texting registration (section 5).

**Done when:** the app opens on both phones and shows the shared components at normal and largest text size, and `npm run check` passes on GitHub.

### Phase 1: Database and sign-in

- Apply Appendix A. Turn the database checks in section 10 into pgTAP tests.
- Seed a made-up school: two classes, 25 students, three staff, parents, and one teacher who is also a parent.
- `create-first-admin.mjs`: makes the first admin and the school settings row, run from your own computer.
- Sign-in, the two views, switching between them, and the account screen.

**Done when:** every database check passes, a seeded teacher and a seeded parent each land in the right view on a phone, and an unknown email gets the same answer as a known one.

### Phase 2: Recording

- Run the script in Appendix B. Build the rules in section 3 with every worked case as a test.
- The student list and the record form for all four kinds, including corrections and deletion.

**Done when:** all worked cases pass, a normal sabaq takes four taps, a whole student with nothing to change takes eight, and switching on flight mode before Save loses nothing.

Muaz tried the lesson screens on his phone and approved them on 31 December 2026, so they are connected to the database without waiting for a teacher.

**Then let a Salaam teacher try the test site,** without instructions. Time them. Ask whether tapping the last ayah is easier than just typing the number of lines, which is all the website asked for.

### Phase 3: Attendance and student pages

- The Attendance, Students and student page screens from section 4.

**Done when:** a teacher can take attendance for ten students in under 30 seconds, set up a new student's mushaf, and read a past week as they would in the book.

### Phase 4: Parent view

- Daily record and Progress from section 4, including the switcher for several children.

**Done when:** a parent sees only their own children, can open any past day, and the data sent to the phone contains no mistake counts.

### Phase 5: Messages

- All of section 5: registering phones, `send-messages`, its schedule, and the alert status on absent students' rows.

**Done when:** marking a student absent reaches an admin's locked phone within about three minutes, parents are told only after the school's wait, correcting it before then sends parents nothing, the daily record arrives once at the set time, a test covers the day the clocks change, and a phone that deleted the app is removed from the list.

### Phase 6: Admin tools

- Manage from section 4, with the `manage-people` and `delete-my-account` functions.

**Done when:** an admin can set up a class, a teacher, two students and their parents using only the app.

### Before the pilot: school grades and more

- The features in the first table of section 13, one at a time and in that order. Write each one into this file first, then build it.

**Done when:** each works on the test site for a teacher, a parent and an admin, and a parent still sees only their own children.

### Phase 7: Pilot and release

- During the pilot, stop recording Quran lessons and attendance on the website, and keep its texting off. Otherwise the website will report students as missing.
- Run one class for two weeks alongside the paper book, and compare the two every day.
- Note every time a teacher corrects the estimated lines, and in which print. Adjust `PAGES` if one print is always off in the same direction.
- Complete section 11.

**Done when:** the teachers agree that the app matches the book, and the school approves the release.

### Phase 8: Texting

- Section 23. It is built and switched off. What is left is the school's: its registration, its words, and the steps under "Switching it on".

**Done when:** a parent without the app gets an absence alert by text, a parent with the app does not get one as well, STOP is respected, and nobody without a recorded agreement is texted.

---

## 10. Tests that must exist

**Database.** The first draft of Appendix A passed 62 checks on 30 December 2026, on plain Postgres 16 with a stand-in for Supabase sign-in. It was then changed (Appendix C), and the changed version passed 42 checks aimed at the changes and the main privacy rules, on PGlite. Turn the whole list into pgTAP tests and run it on Supabase. It covers:

- A parent sees only their own child, and that child's records and what is next.
- A parent cannot read mistake counts, directly or by joining tables.
- A parent cannot change a result, delete a record, save a recitation, change attendance, link themselves to another child, or make themselves staff.
- A parent cannot see other people's emails, the class list, or the message queue.
- A teacher sees and records only their own class. They cannot move students or make themselves admin. They cannot record anything in the name of another teacher.
- A teacher who is also a parent cannot see mistakes or change records for their own child in another class.
- A teacher made inactive loses access at once. Their phones are signed out, and stay out when the teacher works here again.
- The wrong people of section 21 get nothing out of any table or function, and change nothing. A table or function that is not on the list there fails the tests.
- Someone signed out can read nothing.
- Saving twice corrects the record and does not duplicate it. Leaving `p_next` empty keeps the old next portion.
- These are refused: a future date, a dhor without quarters, a fifth quarter, and a last page before the first page.
- Taking a juz test clears its booking. A Fail books it again. Saving one for a past day leaves an upcoming booking alone.
- Marking absent queues a notice for each active admin and, after the school's wait, one alert per parent. Undoing it in time removes both. Saving twice or filling in a past day adds none. A late arrival after the alert sends a follow-up.
- Marking absent again after a correction alerts parents again. Undoing an alert while it is being sent still sends the correction, and never sends the alert afterwards. Excused sends nothing.
- Saving without a mistake count stores no count, and removes an earlier one.
- Two senders running at once never pick up the same message.
- A phone moves to whoever signed in on it last.
- Old messages and tickets go after their time, and none a minute earlier. What can still be sent, what is about today and what is about a new announcement stays. Two runs at once, or one beside a sender, wait for nobody.
- Once someone's account is gone, their phone's address is nowhere in the database and in no log, also when two people used the phone, and when it happens while a message is being sent.
- Deleting a teacher's or parent's login keeps the students' records.
- School grades: everything under "Who may do what" in section 14, also for someone who asks the database without the app.
- The access rules as a whole: everyone reads every table and tries every way to write, and gets what the plain rule says. Each table about students is in that test.
- Speed: how much work each screen gives the database with a class of 60 and a year of lessons (section 20).
- Early warnings: each warning on the day before it is due and on the day itself, with a break, a day off and a booked test in between. Nobody but an active admin gets an answer.
- Reported absences: a notice for every active admin but the one who reported it, and one for the reporting parent about the decision that stands. None holds the reason. Sending a report or a decision twice adds none.
- Announcements: one message for every parent who can read it in the app, and for nobody else, however many children they have. None holds the text. Posting it twice, correcting it or a lost answer adds none. A parent who is unlinked, or whose child changes class or leaves, gets none that has not gone out yet.

- Texting: each thing that stops a text, one at a time: no agreement, one that ended, another number, a STOP before or after the agreement or while the text waits, no child any more, the hour, a correction, a wrong switch, and the test site. STOP, START and HELP with a right, a wrong and no signature. Two senders, a lost answer and a sender that was cut off text nobody twice. Nothing leaves while either switch is off, and a local copy never reaches Twilio.

**Rules.** Every worked case in section 3. "Today" just before and after midnight in the school's time zone. The right day on a phone whose own date is wrong. The daily message on the day the clocks change.

**Whole app (Maestro).**

1. A teacher signs in, records a sabaq, and sees that part marked as done and the next part open.
2. A parent signs in, sees that record without a mistake count, and opens the day before.
3. A teacher marks a student absent, then corrects it.

The flows are in `.maestro/`, and `npm run app:test` runs all three. They press through the web version of the app in Chrome, as a teacher and a parent would, with real codes from the local test inbox and the local database behind it. It empties that database, and says so before it starts. GitHub runs them on every pull request.

- **The same every time.** Each run starts again from the made-up school, with one difference: every day is a school day that began at midnight, for every student. So the flows find the same on a Friday and at night.
- **Words first.** A flow finds things by the words on the screen, or by what a screen reader says. It gets a label of its own only where neither will do, and so far none has been needed.
- **Not covered:** the iPhone and Android apps themselves. That means their keyboards, scrolling and back button, real push messages, and a session kept on the phone. The window is wider and much taller than a phone, because Maestro cannot scroll the app's lists in a browser. Sizes are tested apart from this. Before a release, go through the same three flows by hand on one iPhone and one Android phone.

---

## 11. Release and running costs

**Start these early, in the school's name.** Both stores need the school's D-U-N-S number for an organisation account, and checks take time.

- **Apple:** $99 a year. Nonprofits and accredited schools can ask for the fee to be waived.
- **Google Play:** $25 once. A personal account would first have to run a 14-day test with 12 people, so use an organisation account.

**Plan for an unlisted app on Apple's side.** Apple often refuses public listings for apps made for one organisation. Submit the finished app for review with a note asking for *unlisted* distribution, and send the separate request form. People still install it from the App Store, through a link. Some developers report slow approvals, so leave time.

**Reviewers need to get in,** without a code by email. Section 25 says how: a made-up school in a database of its own. It waits for Muaz's yes. The first idea was a demo class in production, with passwords.

**Everything for the two stores is drafted in `docs/store`:** the listing, the answers for the privacy forms, the notes for the reviewers, the app ID, and every step up to the release.

**Also needed:** a privacy policy page and a page to ask for account deletion (section 22), the stores' data forms (names, emails, learning records; no ads, no tracking), and working account deletion.

| Running cost | |
|---|---|
| Supabase Pro, for production | $25 a month. Free projects pause after a week of low use, such as a school holiday, and have no backups. |
| The test site (Supabase and Vercel) | Free plans |
| Expo, including push messages | Free plan to start |
| Email service for sign-in codes | A free tier is usually enough at this size |

---

## 12. Left out on purpose

Do not add these without asking: offline mode, a parent signature, salah and home learning, parent comments, chat, Quran pages or text on screen, student logins, photos, dark theme, other languages, and anything in the second table of section 13.

---

## 13. The website's other features

ControlPad does more than sections 3 to 5 cover. Until a feature moves, it stays on the website. `docs/HANDOFF.md` explains how each one works today.

**Built now, before the pilot,** one at a time and in this order. Each is written into this file before it is built.

| Order | Feature | Notes |
|---|---|---|
| 1 | School grades | Section 14. |
| 2 | Early warnings | Section 15. |
| 3 | Admin's daily summary | Section 16. |
| 4 | Fuller attendance | Section 17. |
| 5 | Parents reporting an absence | Section 18. In the app only. |
| 6 | Announcements | Section 19. |

**Later.** Do not build these early, and do not design the app in a way that blocks them.

| Order | Feature | Notes |
|---|---|---|
| 7 | Tuition | Paid or unpaid each month. |
| 8 | Scores and top performers | Only after grades have moved. |

---

## 14. School grades

The students go to an outside online school, GCVS, for math, English, science and so on. Nothing connects it to this app, so a teacher copies the numbers by hand. It works like a lesson: open one student, tap a class, type the grade, save, and the next class opens.

**A school class is not a class.** "Class" in this app is the Quran class that a student belongs to. Math is a "school class" on every screen, and a `course` in the code. A "grade" is always a number from school. The green, yellow and red of a lesson is a "result".

### What is kept

| | |
|---|---|
| School class | A name, such as Math, that no other school class has, also not in other capitals. Every student who takes math takes the same one. |
| Who takes it | Any number of students, from any class. |
| Grade | One for each student, school class and day, with up to three numbers, and at least one of them: the **grade**, from 0 to 100 with at most one decimal; **percent complete**, a whole number from 0 to 100; and **missing work**, a whole number of pieces from 0 to 999. |

- **Old grades are kept.** A new day is a new grade, and the ones before it never change. That is how a trend shows.
- **Today's grade can be corrected or deleted,** because a typing mistake is not a trend. Nobody can change or delete one from an earlier day.
- **A number left empty is not zero.** It means that nothing new was entered, so the last known number still counts, with the day it is from.
- **The day is the server's.** The app does not send one, and a grade cannot be entered for another day.
- A student who no longer takes a school class keeps its grades. They show again if the student takes it again.

### Entering grades

- The student page starts with "School grades": the student's school classes in order of name, each with its last grade and the day it is from, and a tick when something was entered today.
- Tapping one opens the form: the student's name, tabs for the school classes with a tick on the ones done today, and three boxes next to each other, **Grade**, **% complete** and **Missing work**, each with the last number under it. The keypad is open on the grade. Only one of the three is needed.
- **Save moves on by itself** to the next school class without a grade today, with the keypad open. After the last one it goes back to the student page.
- A first grade takes four taps, counting the typing of a number as one: student, school class, number, Save. Every next class takes two: number, Save. That is the same as a lesson.
- Under the form are the earlier grades of that school class, the newest first, each with a bar so that the trend shows.
- Opening a school class that has a grade today shows that grade, to correct or delete.
- A list of school classes is only ever about one student. There is no table of all students, and no screen that enters the same class for everyone.

What holds for a lesson holds here:

- If saving fails, everything stays on the screen with "Not saved" and Retry. Each press of Save has a number of its own, which Retry sends again, so a save that arrives twice counts once. It never undoes a newer grade, and never brings back a deleted one.
- While nothing is entered, the form shows what someone else saves meanwhile. What was entered always stays.
- The last save wins. Save sends only the boxes that were changed. A box that was not touched stays as it is now, also when someone else has changed it since, and a box that was emptied loses its number. At least one number has to be left. To take away the whole grade, delete it.
- Leaving with something entered asks first.

### Setting up school classes (admins)

- Manage has a page "School classes": add one, rename one, and choose the students who take it, one by one or a whole class at once.
- A school class cannot be deleted. Take its students out, and it shows nowhere but here.

### What parents see

A third tab, "Grades", for the chosen child: each school class with the last grade, percent complete, missing work, the day it is from, and the earlier grades. Parents see a grade as soon as it is saved. No message goes out.

### Grades under 70

- An admin sees them in the daily summary (section 16): each student whose last grade in a school class is under 70, with the class and the grade. Tapping one opens the student page. It goes away with a grade of 70 or more, when the student no longer takes the class, or when the student leaves the school.
- It is for admins only. Teachers and parents see the grade itself like any other, with no mark, no colour and no word about the limit. The database answers the question "who is under 70" only for an active admin.
- Five students show at first, and "Show all" opens the rest.
- The limit stands in one place, the function `low_grades`. Only the title over the list, "Grades under 70", names it as well.

### Who may do what

| | Parent | Teacher | Admin |
|---|---|---|---|
| Read the grades of | Own children | Own class | Everyone |
| See who takes a school class | Own children | Own class | Everyone |
| Read the names of school classes | Those of their own children | All | All |
| Enter a grade, and correct or delete today's | No | Own class | Everyone |
| Add and rename school classes, and choose who takes them | No | No | Yes |
| Ask who is under 70 | No | No | Yes |

A teacher whose child is in another class sees that child's grades as any parent would, and cannot change them. Grades are only written through `save_grade` and `delete_grade`: nobody can write to the table itself, so nobody can backdate a grade, change an old one, or enter one in another person's name. `save_grade` also refuses a school class that the student does not take now, whoever asks.

### Choices that are not Muaz's yet

Each is the simplest one. Nothing else is built on them.

- The limit of 70 is fixed, not a school setting.
- An admin sees low grades in the app. No notification goes to a phone.
- Left out from the website: the weekly table of all students, a note on a grade, the dates and the GCVS code of a school class, expected pace, "no update for 10 days", the fastest drops, and alerts about missing work.
- Who takes a school class is chosen on the page of that school class only. A new student is added there, once for each.
- A wrong grade that is only noticed a day later stays in the list. The right one is entered as a new grade.

---

## 15. Early warnings and school breaks

The app shows an admin which students are falling behind, before it becomes a problem. Nobody has to look for it, and nobody gets a message.

### School breaks

- Manage has a page "School breaks": add one, change one, delete one. A break has a name, such as Spring break, a first day and a last day. A break of one day has the same day twice.
- **A school day** is a day of the week on which the school is open (section 4, School), and that is not in a break.
- Breaks only matter where school days are counted. Lessons and attendance can still be recorded in a break, and everything that was recorded shows as always.
- A change counts at once, also for a break in the past: the warnings are worked out anew each time they are loaded.

### The warnings

| Warning | When |
|---|---|
| No new sabaq | 7 school days have gone by since the last sabaq. |
| Juz not heard | More than 21 school days have gone by since a finished juz was last heard, in a dhor or a juz test. |
| Fails in a row | The last 3 sabaqs, the last 3 sabaq paras or the last 3 dhors were all Fail. |

- **Today never counts,** because today's lesson may still come. So a warning about 7 school days comes on the day after the seventh.
- A sabaq counts whatever its result. Three Fails have a warning of their own.
- For a student without any sabaq, the days count from when the student was added. For a juz that was never heard, or was marked as finished after it was last heard, they count from when it was marked as finished.
- Days on which the student was absent do count. A student who has been ill for two weeks is behind as well, and the admin can see why.
- While a juz test is booked for today or a later day, the first two wait: the student is preparing for the test.
- A student with all 30 juz finished gets no warning about sabaq.
- A student who has left the school gets no warnings. If they come back, the days they were away are left out, like a break.
- Juz tests do not count as Fails in a row. They are rare, and the admin sees them on the student page.

### Where they show

- In the daily summary (section 16), for admins only: each student with a warning, and what it is about. One row for each student, however many warnings there are. Students without a new sabaq or with Fails in a row come first. A tap opens the student page.
- A warning goes away by itself, with the next sabaq, the next time the juz is heard, or the next result that is not Fail.
- Teachers and parents see nothing about it. The database answers only an active admin.
- Five students show at first, and "Show all" opens the rest.

### Choices that are not Muaz's yet

Each is the simplest one. Nothing else is built on them.

- Three Fails in a row. The list of features says "several".
- Days on which a student was absent count toward the first two warnings.
- The 7, the 21 and the 3 are fixed, not school settings. They stand in one place, the function `early_warnings`.
- For admins only, like the grades under 70. The website also texted parents about the first two.
- Breaks do not show to parents, and the days of a break can still be tapped in the daily record.
- Left out from the website: half days, days with another start time, and days off for only some students.

---

## 16. The admin's daily summary

A tab "Summary" for admins. It answers two questions: what is wrong today, and who still has something to enter. It is the same screen all day, and it follows what teachers save within a minute. From top to bottom:

1. **Still to enter.** One row for each class that is not done, with its teachers, for how many students attendance is missing, and which students have no lesson yet. A tap opens that class under Record. When every class is done, it says so.
2. **Not here today.** Who is absent or excused, how telling the parents went, and the button to correct it. The same as under Students.
3. **Early warnings** (section 15).
4. **Grades under 70** (section 14).

- A part with nothing in it does not show.
- **Attendance is still to be taken** as long as one student of the class who is expected (section 17) has none for today.
- **No lesson yet** means that nothing was recorded for the student today. One part is enough, because a teacher may hear only the sabaq on a day. Students who are absent or excused do not count, and neither do students without a set-up, because nothing can be recorded for them.
- On a day without school it says "No school today", with the name of the break, and nobody has anything to enter. The other parts still show.
- The early warnings and the grades under 70 are here, and not above the list of students, so that the list stays near.
- Teachers and parents have no such tab, and the database does not answer them.

### Choices that are not Muaz's yet

- The summary is a screen in the app. The website sent it as a text at 3:00 pm.
- It is about today only. An earlier day is under Record.
- It does not say how late a teacher is, and keeps no list of it.

---

## 17. Fuller attendance

### Schedules

Most students come on every school day, when the school starts. Some come only for Quran, on fewer days or later in the day. They can be in the same class as the others.

- Manage has a page "Schedules": add one, change one, delete one. A schedule has a name, such as Quran only, its days, the time it starts, and the students on it. The days are chosen from the school days.
- A student is on one schedule or on none. Someone without one comes on every school day, when the school starts. That time is under Manage, School. It is 8:00 am until an admin changes it.
- A student's schedule also shows on their page under Manage, and can be changed there. When a schedule is deleted, its students come on every school day again.

**In the class list and on the attendance screen,** a student who is not expected yet stands apart from the others, under "Coming at 11:00 am". One who does not come that day stands under "No class on this day".

- Attendance counts as taken without them, and "9 of 10 here" leaves them out. They are never assumed to be present.
- From half an hour before they start, they stand with everyone else, and "Take attendance" shows again until they are marked.
- Someone who comes all the same can be marked or recorded as always. From then on they count like everyone else that day.
- The first students of a day are always expected, however early the attendance is taken. When nobody of a class comes on a day, everybody is: the class is meeting all the same.
- The daily summary does not wait for a student who is not expected yet, or not that day. It leaves out a class of which nobody comes.
- Early warnings count only the days on which the student comes. A change to a schedule, or to who is on it, counts from that day on. The days before it still go by the old schedule. Only a first schedule counts for the days before it as well, because the student most likely came like that already.

Without schedules, both screens are as before.

### When a student arrived, and how often they were late

- Marking a student as Late also notes the time: that of the tap, by the school's clock. So it takes no extra tap when the student walks in. Under the name it says "Arrived at 8:25 am", and a tap there corrects the time, or takes it out when nobody knows it.
- On an earlier day there is no time until someone adds it. A time that has not come yet, by the school's clock, cannot be chosen, and the database refuses it.
- Only Late has a time. Someone who is marked as something else loses it.
- **The student page** says how often a student was on time, late, absent and excused in the last four weeks, and names the days on which they were late, with the time. It counts the days on which attendance was taken.
- The history on that page, and the parents' daily record, say "Late, arrived at 8:25 am".
- Nobody gets a message about it. Parents already hear "Arrived late today" when an absence they were told about is corrected.

### Choices that are not Muaz's yet

- The website decided from the arrival time whether someone was late. Here the teacher decides, and the time only says when.
- The website texted a parent after 3 late days out of 7. Here the count is on the student page, for teachers and admins only.
- A schedule starts at the same time on each of its days. The website had a time for every weekday.
- The half hour is fixed.
- Parents see no schedule. The days of the week in their daily record are the school's.
- The website also had minutes of grace before a student counted as late, a time at which it looked for absences, and a responsible teacher for each schedule. They are left out: the teacher of the class decides who is late, and marks who is absent.

---

## 18. Parents reporting an absence

### A parent

- Under the daily record there is a button "Report an absence", for a child who is still at the school. It asks for the first day, the last day and the reason. Both days start as today, so for a child who is ill this morning only the reason is left.
- It can be reported for today and the next 60 days. The reason is needed, and has at most 200 letters.
- The reports for today and later stand under the daily record, with what the school decided: "The school has not answered yet", "Excused" or "Not excused".
- A report can be taken back until the school has decided, and after that as long as its first day is still to come.
- There is one report for a day. When the other parent has reported it already, the app says so.

### An admin

- The summary has a part "Reported by parents" on top: every report that waits, and the ones for today and later that are decided. A tap opens one, with the days, the reason and who reported it, and two buttons: "Excused" and "Not excused".
- **Excused** also goes into the attendance. Days up to today on which the student was marked absent become excused, so the parents' alert stops. When nobody has marked the student today, they are marked as excused.
- A student who is marked as present or late stays so, whatever the report says, and the admin sees that.
- A decision can be changed in the same place. Attendance that is excused already stays, and can be corrected as always.
- When two admins decide at once, the first decision counts, and the second admin is told.
- Every admin gets a message about a new report, and the parent who reported it gets one about the decision, without the reason (section 5).

### A teacher

- On the attendance screen, a reported student starts as Absent, or as Excused once an admin has said so, with the reason under the name. One tap changes it, as for everyone. A report that comes in while the list is open shows within a minute, and leaves alone what the teacher has tapped.
- In the class list, a reported student stands apart under "Reported absent" until attendance is taken, so that Save does not go on to them.
- A reported student who is marked absent is alerted like any other, but for the parent who reported it: they know already. The admins and the other parent do hear. The admins hear first, and can still excuse it.
- When the report is taken back while the student is marked absent, that parent gets the alert after all.
- A parent who was told today that the child is at school after all gets the next alert in any case, whoever reported what. The last message a parent gets must always be the true one.
- The rows of absent students say "Reported by a parent" instead of when parents will be told.

### Choices that are not Muaz's yet

- Both messages go out at any hour, also at night. A phone's own settings can keep it quiet.
- The message to the parent says "excused" or "not excused", also on a locked phone. It could say only that the school has answered.
- An admin who was told about a report is not told when the parent takes it back, or when another admin answers it. It is simply gone from the summary, or answered there.
- The other parent of the child gets no message about the decision.
- The reason is read by the admins, the teachers of the class and both parents, because a teacher has to know why a student is away. It can say something about a child's health, so nobody else can read it, and it is deleted together with the student.
- Days that have gone by cannot be reported. Parents can write to the school about those.
- An admin gives no reason for "Not excused".

---

## 19. Announcements

### An admin

- Manage has a page "Announcements", with the latest on top. An admin adds one, changes one and deletes one. It is plain text of at most 1,000 letters, for everyone or for chosen classes. Who it is for has to be chosen each time, so that nothing goes to everyone by mistake.
- It is there as soon as it is saved. A correction shows the new text, and does not make it new again for whoever has read it.
- Parents get a message that there is a new one two minutes after it is posted (section 5). Deleting it within that time means that nobody hears of it.

### A parent

- A new announcement stands on top of the daily record, above the children, with its date and a button "I have read it". When there are more, the next one comes after that, so there is one thing to read at a time.
- Every announcement can be read again with the button "Announcements" at the end of the daily record: the latest 50.
- Parents get the ones for everyone, and the ones for a class of a child of theirs who is at the school now. Each parent reads for themselves: what one has read is still new for the other.
- After two weeks an announcement is not new any more, so that a parent who joins later does not begin with a pile of old ones.

### Choices that are not Muaz's yet

- The message only says that there is a new announcement. It could show the text, but then whoever picks up the phone can read it.
- It goes out at any hour, also at night. A phone's own settings can keep it quiet.
- A correction never sends a second message, also when it changes a date. Then it is safer to delete the announcement and to write a new one.
- A parent who is added later, or whose child moves to another class, sees the announcements in the app and gets no message about those that were there before.
- Nothing goes out as a text or an email.
- It cannot be written ahead for a later day.
- Teachers do not see announcements, unless they have a child at the school. Then they get what other parents get.
- An admin does not see who has read one. The database knows it, to show the button once.

---

## 20. Speed

The app stays quick for a class of 60, at the end of a school year. Nothing on the screens changes for it.

### The school it is measured with

`supabase/speed/big-school.sql` makes it, next to the small made-up school: one class of 60 and five of 20, 30 students who have left, 250 parents, and 200 school days of lessons, attendance, grades, reports, announcements and messages. That is about 120,000 lessons and 60,000 messages. Everyone in it is made up, and it is only ever loaded into the local database: `node scripts/big-school.mjs`.

### Targets

| What | Target |
|---|---|
| Opening a screen, from the app's first question to the server until the content is there | 2 seconds |
| A tap, or a letter in a search box | 0.2 seconds |
| The database's own work for one screen | 50 thousandths of a second on our computer |
| 40 parents who open the app in the same moment, with half a processor for the database | 2 seconds, and no errors |
| A minute of the sender in which nothing is new | 20 thousandths of a second |

- **The phone and the connection** are slow ones on purpose: an answer takes 150 thousandths of a second to come back, 1.6 megabits arrive in a second, and the phone's processor is four times slower than our computer. That is what Google's Lighthouse uses for a phone. It is about what the slowest quarter of 4G connections get, and the Wi-Fi at the school is better.
- **2 seconds** leaves room for the three or four questions that the app asks one after the other when it opens: who is this, which school, which class. After that the lists are there already, and load again behind what is on the screen.
- **The database's own work** has the strictest target, because everyone shares it. At five o'clock a message goes out, and many parents open the app at once.

### How it is kept

- `npm run speed:test` asks for everything that each screen loads, as a teacher, an admin and a parent, and counts the pages that the database looks at. Time differs from one computer to the next, and pages do not. GitHub runs it on every pull request.
- It also fails when a list reaches 1,000 rows, because the server cuts off the rest without a word.
- A page under Manage loads the school once, not again for each part of the page. Every screen still loads again each time it is opened, so that it never shows what was there before a save.

### Choices that are not Muaz's yet

- The targets themselves.
- A list draws everyone at once. With 60 students, or 250 parents, that stays within the targets.

---

## 21. Who can reach what

The repository is public and so is the app's key, so anyone can talk to the server without the app. Every rule below is therefore in the database, and the app only repeats it. In January 2027 every table and function was tried as the wrong person. What was found and closed is at the end of this section.

### The wrong people

| Who | Gets |
|---|---|
| A visitor who is not signed in | Nothing but the sign-in |
| A parent, for another family's child | Nothing |
| A teacher, for a student of another class | Nothing. For their own child there, what any parent gets. |
| A teacher or an admin who was made inactive | Nothing from that moment on, and every phone of theirs is signed out. Who signs in again sees their own name and email. |
| A parent who was unlinked from a child | Nothing about that child from that moment on. When it was the only one, every phone of theirs is signed out. |
| Someone whose login was removed | Nothing from that moment on |
| Someone whose session has ended, because an admin corrected the email or because they signed out everywhere | Nothing from that moment on. They have to sign in again. |

### Tables

"Own" is a parent's own child, and for a teacher the students of their own classes. Nobody who is signed out can use any of them. Everything else needs the server's own key.

| Table | Who reads | Who writes without a function |
|---|---|---|
| `students`, `course_students` | Own, and admins | Admins |
| `student_setup`, `finished_juz`, `next_portions`, `recitations` | Own, and admins | Teachers for their own classes, and admins |
| `attendance` | Own, and admins | The same, but nobody deletes it |
| `recitation_mistakes` | Teachers for their own classes, and admins. Never a parent. | The same |
| `grades`, `absence_reports` | Own, and admins | Nobody |
| `messages` | Teachers for their own classes, and admins. Nobody reads those about announcements. | Nobody |
| `profiles` | Your own, and admins | Nobody |
| `guardians` | Your own links, and admins | Admins |
| `push_tokens` | Whether you have a phone on the list, and for admins whether someone has. Nobody reads an address. | Nobody |
| `classes`, `class_teachers` | Staff | Admins |
| `courses` | Staff, and the parents of a student who takes it | Admins, who never delete one |
| `staff` | Everyone who belongs to the school, and your own row | Admins |
| `schedules`, `school_breaks` | Everyone who belongs to the school | Admins |
| `school_settings` | Everyone who belongs to the school | Admins change it. Nobody adds or deletes it. |
| `announcements` | Admins | Admins |
| `announcement_reads`, `push_tickets`, `times_away`, `earlier_days` | Nobody | Nobody |
| `text_wordings` | Admins | Nobody |
| `text_agreements`, `text_stops`, `texts` | Nobody. Admins see how it stands with one parent through `text_status`. | Nobody |
| `private.saves`, `private.clean_up`, `private.texting` | Nobody | Nobody, also not the server's key |

"Belongs to the school" means active staff, or a parent with a child here. There are no views and no storage buckets, and nothing is published live (Supabase Realtime).

### Functions in the database

Each one asks who is calling before it does anything. What is not listed cannot be called from the app.

| Function | Who |
|---|---|
| `save_recitation`, `delete_recitation`, `save_grade`, `delete_grade` | Teachers for their own classes, and admins |
| `juz_heard`, `who_comes` | Everyone who is signed in. They answer about the students whom the caller can read anyway. |
| `report_absence`, `take_back_absence` | A parent of the child |
| `decide_absence`, `low_grades`, `early_warnings`, `class_progress`, `text_status`, `record_text_agreement`, `end_text_agreement`, `confirm_again` | Admins |
| `my_announcements`, `read_announcement` | Everyone who is signed in, as a parent |
| `register_push_token`, `remove_push_token` | Everyone who is signed in, for their own phone |
| `server_time` | Everyone who is signed in |
| `claim_due_messages`, `announcements_to_send`, `clean_up_is_late`, `hand_over_to_texts`, `claim_due_texts`, `text_accepted`, `text_refused`, `text_outcome`, `text_reply` | The server's own key |
| `check_session` | The server calls it before each request. It gives no answer. |

### Edge Functions and scheduled jobs

| What | Who |
|---|---|
| `manage-people` | Active admins, with a session that has not ended |
| `delete-my-account` | Everyone who is signed in, with a session that has not ended, for their own account only |
| `send-messages`, `send-texts` | Only the secret key named `cron` |
| `text-replies` | Everyone may call it. It does something only for a request with Twilio's signature. |
| The jobs `send-messages`, `send-texts`, `forget-old-messages`, `forget-old-sign-ins` and `forget-old-runs` | The database itself |

### Sessions

The pass that a phone shows with each request stays good for an hour, also when its session has ended on the server. So the database looks the session up before each request (`check_session`).

- **The session has ended:** the request is refused with 401. The app then notices that it cannot renew the session, and shows the sign-in.
- **The login is gone:** the request goes on as nobody's. The app finds no person, shows that there is nothing here, and clears what was left on the phone (section 5).

### Switching someone off

A phone that shows nothing is not signed out. It can wait, renew its session for months, and see everything again once its owner is switched on again. For a lost phone that is a way back in. So whoever is switched off is signed out as well:

- **"Works at the school now" is switched, off or on:** every session of that person ends, and their phones go off the list for messages. Whoever is switched on again signs in with a new code. That ends the sessions once more, because whoever has a lost phone may have signed in with it meanwhile. It counts for a teacher who is a parent here too: they sign in again and see their own children.
- **Someone is taken off the staff or put on it,** or **a parent loses their last child here or gets the first one:** the same. So a parent who becomes a teacher signs in once more. With another child here, or while they work here, a parent stays signed in, because nothing was closed to them.
- It does not matter how it is done: the database does it (migration 0023), so it also holds for a change in the dashboard.

Three switches leave people signed in, because they go on using the app: a teacher who gets other classes, an admin who becomes a teacher only, and a parent of whom one child of several is unlinked. What they may no longer see is closed at once all the same. So none of these is the way to shut out a lost phone.

### Logins

- **Only the school decides what a login signs in with.** Its email and its phone number have to be the ones in `profiles`, which only `manage-people` changes. Supabase would otherwise let people change their own, and then the school's list is wrong, or someone holds a number that is not theirs.
- **Nobody gives a login a password of their own.** Everyone signs in with a code. A password that somebody sets on a phone that is not theirs would go on working long after. The store reviewers get theirs when the login is made.
- **A corrected email takes the phones off the list too.** Otherwise whoever had the wrong address went on getting the messages.

### What is not in a log

Broken requests used to be in the database's log with the words that were in them. An email that is in use already was there as well. The database now writes nothing in its log about requests that come through the API. The answer still says what was wrong, and `send-messages` and `manage-people` write their own codes, so a fault can still be found. To see everything for a while, for example to find a fault: `alter role authenticator set log_min_messages = 'warning';`, and back to `'fatal'` afterwards. It counts for new connections.

Supabase also notes in the database who signed in and when, with their email (`auth.audit_log_entries`). Every hour, what is older than 30 days goes, and everything about a login that is gone.

### When something is added

- A new table or function is closed to everyone but the server until a migration opens it. Before migration 0021 it was the other way round.
- `supabase/tests/28_who_may_do_what.sql` holds the whole list above, and `npm run access:test` tries everything that it finds in the database. Both fail on a table, function, job or rule that is not on their lists.

### What was found in January 2027

| Missing rule | How serious | Now |
|---|---|---|
| A request was accepted for up to an hour after its session had ended. So whoever had signed in with a mistyped address could go on reading that child's records after the correction. | Serious | Refused at once |
| That person's phone stayed on the list, and went on getting messages with the child's name. | Serious | It goes together with the address |
| People could change what their own login signs in with, and could claim any phone number without showing that it is theirs. | Medium | Refused |
| People could give their login a password, even a weak one. | Medium | Refused |
| One person could put any number of phones on the list, which would have slowed down the alerts for everyone. | Medium | The latest ten stay |
| The database's log repeated the words of broken requests, and emails. | Medium | Nothing is written |
| The list of sign-ins kept the emails of people who had been removed. | Low | They go within the hour |
| A login that belongs to nobody at the school any more could read the names of the staff, the school's settings, breaks and schedules. | Low | Refused |
| A new table or function was open until someone closed it. | Low, nothing was open | Closed until someone opens it |
| The phone of someone who was switched off stayed signed in. It saw nothing, but when they were switched on again, a lost phone was back as well. Found by the review of the pilot kit. | Medium | Signed out at once, and for good |

Everything else held: no wrong person could read, add, change or delete anything about a child, in any table or with any function.

### What stays as it is

- **A stranger can find out whether an email has an account** by asking the server without the app. Supabase answers differently, and has no setting for it (section 4). `npm run auth:test` explains it.
- **Parents can see who of the staff is an admin,** because they read names and that in the same row.
- **A parent reads what the other parent wrote as the reason of an absence** (section 18).
- **Someone with the phone in their hands** and its lock open sees what its owner sees.

### Choices that are not Muaz's yet

- A sign-in code has 6 digits. Supabase accepts up to 360 guesses an hour from one place. Someone who goes on guessing all day for one person's email has a chance of about 1 in 100 each day, while that person gets a new code by email every hour. With 8 digits it is about 1 in 10,000. **Suggested: 8 digits before the pilot.** It is one setting, and the sign-in screen has to expect 8.
- Sign-ins are kept for 30 days, like messages.

---

## 22. The web pages

The stores and the texting service ask for three pages on the web. They are **drafts**. Nothing is published, and the app does not link to them yet.

| Page | Who asks for it | What it says |
|---|---|---|
| Privacy policy | Both stores and Twilio | What the app keeps, who sees it, which companies handle it, for how long, and what someone can ask for |
| Texting terms | Twilio | What is texted, how often, what it costs, how to agree, and how to stop |
| Delete your account | Google Play | How to ask for it without the app and how to do it in the app, what is deleted, and what the school keeps |

Google's rule is for apps in which people can make an account. Here an admin makes every account, so it may not apply. The page is written all the same: reviewers ask for it, and someone who has lost their phone needs a way too.

### How they are made

- **The text is in one place:** the three documents in `docs/paperwork`. `npm run pages` makes the web pages out of them, in `docs/paperwork/pages`. Git ignores that folder, so there is no second text to correct.
- **Short, in plain words, and first for a phone.** The pages look like the app (section 6): white, a thread with beads, Markazi Text and Readex Pro. Their letters grow with the browser's text size.
- **A page loads nothing from anywhere else.** No scripts, no cookies, no fonts from Google. Reading the privacy policy should not tell anyone about it.
- **Every page says "Draft, not published"** at the top, and asks search engines to leave it alone. The script cannot make a page without that.
- **A gap is never filled with a guess.** `[SCHOOL TO FILL IN: …]` is a detail that only the school has, `[SCHOOL TO CONFIRM: …]` a promise or a number that it has to agree to, and `[NOT SWITCHED ON YET: …]` something that is true only once the texting of section 5 is there. They stand out on the page, and `npm run pages` lists them all.
- **The policy follows the code.** `docs/paperwork/what-is-stored.md` names every column in the database and the sentence of the policy about it. A test fails when a column is missing there. So whoever adds one looks at the policy in the same pull request.

### Where they are not

They are no part of the app or of its web version. Nothing in `src` or `assets` may load them, and there is no folder `public`. `npm run real-build:test` makes the pages first, then the real builds and that of the test site, and proves that no page and no sentence of one is in any of them, and that the test site answers their addresses with the app and nothing else.

### How they would be published

In this order, and only when Muaz and the school say so:

1. The school, and a lawyer for the first two, read the pages and agree. Every gap is filled, and every sentence that says what will be is true: the real database, the email service and the agreements with the companies are there.
2. In a pull request of its own, the draft mark goes. From then on the script refuses to make a page that still has a gap.
3. The pages go on **the school's own website**, where anyone can read them without signing in. Twilio compares the address with the school's name and email, so neither the test site nor a developer's address will do. Suggested: `/controlpad/privacy`, `/controlpad/texting-terms` and `/controlpad/delete-account`.
4. The address of the privacy policy goes into both stores and the account screen of the app. That of the deletion page goes into Google's data safety form. Those of the policy and the terms go on the enrollment form and into the Twilio registration.
5. After that, the policy changes before the app does. A new date goes on top, and parents and staff hear of an important change before it starts.

### Choices that are not Muaz's yet

- How long students' records, accounts and texting agreements are kept. The app deletes none of these by itself, so whatever the school promises, an admin has to do. Suggestions are in `docs/paperwork/README.md`.
- A request to delete an account goes to the school by email or phone. There is no form, because a form would need a place to keep what strangers write, and a way to keep out spam.
- The pages are in English only, like the app.

---

## 23. Texting

Asked for by Muaz on 31 December 2026: built, but switched off. Nobody has been texted, there is no Twilio account, and no number has been bought.

**Who gets a text:** a parent whose signed agreement is recorded in the app, and whom the app's own message cannot reach. Nobody else, and never both for the same news.

### What is texted

| Text | When | Its words |
|---|---|---|
| To confirm | Two minutes after an admin records an agreement, and once for each agreement. Nothing else is texted before it has gone out. | `Salaam Institute: You're signed up for texts about your child's school day, such as absences. Message frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to cancel.` |
| Absence | When parents are told of an absence (section 5) | `Salaam Institute: Yusuf is absent today. If you think this is a mistake, please contact the school. Reply STOP to opt out.` |
| Absence corrected | When that changes, and only if this parent was told of the absence | `Salaam Institute: Yusuf is at school. Arrived late today.` |
| The day's record | **Off unless the school chooses it** | `Salaam Institute: Yusuf, Wednesday 6 January`, and then the lines of the app's message. Reply STOP to opt out. |

- **Every text begins with the school's name,** as it is in the school settings. The words after it are those of the app's message, so there is one place to change them.
- **A text says nothing private.** It never holds the reason of an absence, a school grade or a count of mistakes. A lesson's result and a teacher's note are only in the day's record, which is why that has a switch of its own.
- **Nothing else is texted:** no announcements, no answers to a reported absence, nothing to admins or teachers. Before anything is added, the terms, the words on the form and the registration change first, and parents agree again.
- **A text is kept short.** Typographic quotes and dashes are written as plain ones, because one of them would more than double the price. The day's record stops after four billed parts, and then says to ask the school for the rest.

### A text or a message in the app

The app's message is free, arrives with a tap that opens the day, and is not read by a phone company. So it goes first, and a text goes only where it cannot arrive:

- The parent has no phone with the app, or has turned its messages off there. The text follows within about a minute.
- Expo says later that none of the parent's phones got the message. This takes about 15 minutes.
- Expo could not be reached in five tries.

From then on the news is the text's alone. If the parent installs the app meanwhile, they do not get it a second time. Two parents are looked at one by one: one may get a text and the other a message.

Until a text has gone out, staff see "Not reached, please call" about that parent's alert. Once Twilio has taken it they see that the parent was told, and if the phone company then reports that it did not arrive, "Not reached" again.

Assumption A1 was that absence alerts go out both ways. They do not any more.

### The agreement

**No record, no text.** An admin records an agreement on the parent's page under Manage, from the signed form:

- **who** agreed, and the **mobile number** it is for. It has to be a number in the United States or Canada.
- **when**: the day on the form, which cannot be in the future
- **how**: on the enrollment form, or on a form that was signed later
- **to which words**: the wording that was on the form. Each wording the school uses is kept in full in `text_wordings`, under a name such as "January 2027" that is also printed on the form. Until the school has adopted one, no agreement can be recorded.
- and who recorded it, and when

**On the screen,** under "Texts" on the page of everyone who is a parent: what was agreed, whether the text to confirm went out, or why there are no texts, and what would change that. Until texting is switched on it also says "The school does not send texts yet", because agreements can be recorded before that day. The form shows the words of the wording next to the questions, so that the admin can hold them against the paper. A day in the future cannot be chosen. "Stop the texts" asks once.

A save whose answer got lost can be sent again, also with a correction. That counts until the parent has got the text to confirm. After that a record is never rewritten: the admin stops the texts and records a new one.

It ends at once, and every text that is still waiting goes with it, when

- the parent replies STOP,
- an admin takes it back, because the parent asked in another way,
- the parent's number changes, whoever changes it, or
- the login is removed. Then the record is deleted as well.

A parent who is no longer linked to a child gets no text about that child, and with no child left none at all. An agreement that ended is kept for as long as the account, because it shows that the texts of that time were agreed to. To start again there has to be a new one. One phone number belongs to one person, so a parent cannot agree for another.

### STOP, START and HELP

Twilio blocks a number that replied STOP, and answers by itself. The app does not rely on that: it keeps a list of its own.

- **STOP** ends the agreement and puts the number on the list of numbers that are never texted. STOPALL, END, CANCEL, QUIT, UNSUBSCRIBE, REVOKE and OPTOUT do the same, in capitals or not, and so does a short sentence such as "please stop texting me". It counts also while texting is switched off.
- **The list wins over everything:** over an agreement, over a new one, and over a text that is already waiting. It is asked right before each text goes out. It holds numbers and not people, so it also outlives the account. Otherwise a parent who is removed and added again would be texted once more.
- **START** takes the number off the list. It brings back no agreement. So to start again **both are needed**, in any order: START from that phone, and a form that was signed on the day of the STOP or later.
- **HELP** is answered with the school's own contact. Nothing else changes.
- **Any other reply is not read, answered or kept.** The terms say so.
- If Twilio refuses a text because the number has opted out there, the app counts that as a STOP too.

**Nobody can fake a reply.** `text-replies` is open to the internet, so it looks at the signature that Twilio puts on each request, made with a key that only Twilio and the school have. Without a right one it answers 403, and neither reads nor changes anything.

**Who answers:** Twilio answers STOP, START and HELP with the school's words (Advanced Opt-Out, a step of switching on), and says in the request that it did. Only when it did not, the app answers HELP, and a STOP that Twilio does not know, such as a sentence.

What a STOP cannot take back is a text that is being handed to Twilio in that same moment.

### When

Texts go out from 8 in the morning to 8 in the evening by the school's clock. What is due at another time waits, if it is still true in the morning:

- An absence and its correction are only news on the day itself. Later they are never sent.
- The day's record may still go out the next day, because it names its day.
- A text to confirm waits for as long as the agreement stands.

The US rule is 8 to 9 in the evening, for selling by phone. It does not cover these texts. The hour less is ours. A text that the phone company cannot deliver within four hours is dropped.

### How a text goes out

`send-messages` sends the app's messages as before. What it could not deliver it hands over, in the same run, to a second queue, `texts`. `send-texts` runs every minute and empties it. The two are apart, so a fault in one does not hold up the other.

- **Right before a text goes, the database is asked everything again:** both switches, the hour, the agreement, the number, the list of STOPs, whether the parent is still linked to the child, and whether it is still true. An absence is texted only while the student is marked absent, and a correction only while they are not.
- **A child who leaves the school today** and is still marked absent today: their parent does get the text, as they get the app's message. It is meant that way. The child was absent, and nobody should have to wonder where they are. Whoever does not want it corrects the attendance. From the next day on there is no attendance for them, so there are no texts.
- **Nobody is told twice.** There is one row for each message. Several senders at once never take the same one.
- **An answer that got lost.** Twilio has no way of saying "this is the same text again". So a text that was tried before is first looked for in Twilio's own list, by its number and its words. Only if it is not there, it is sent. If the list cannot be read either, it waits. Twilio also reports what becomes of each text (`text-replies`), and that settles it as well.
- After a fault it is tried again ten minutes later, five times in all. A number that cannot get texts is not tried again.
- **A text to confirm has longer,** because nothing else goes to that parent before it, and it does not get old: its five tries are spread over about nine hours of a day, after 10 minutes, 30 minutes, 2 hours and 6 hours. Then it gives up, or at once for a number that cannot get texts. From then on the parent's page says that it could not be sent and that they get no other texts, and an admin can press "Send it again". The sender first looks in Twilio's list then too. It is not tried by itself for days, because a number that is wrong stays wrong, and somebody has to ask the parent.
- The sender's log holds numbers and error codes, never a name, a phone number or a word of a text. A phone number is never in the address (URL) of a request to our own server, because Supabase logs those.

### Off, in two places

Both are off, and each is enough by itself.

1. **In the database:** `private.texting` has one row, and its `is_on` is false. Nobody can change it in the app, not even an admin. It cannot be switched on without the school's contact for HELP.
2. **On the server:** `send-texts` has no default for any of its settings, and refuses to start when one is missing. One of them, `TEXTING_FOR`, names the one database that may text. Settings that are copied to another project do nothing there.

**A copy never reaches Twilio.** A local database may only send to the stand-in on the same computer (`scripts/fake-twilio.mjs`), and a hosted one only to Twilio. On the test site the database says no for good, also when somebody switches it on. Neither of the two functions is deployed there.

### Switching it on

The commands, with what to look at after each, are in `docs/pilot/setup.md` under "Later: texts". Somebody who may sign for the school does steps 1 to 4. Prices are from Twilio's pages, read on 1 January 2027.

1. The school adopts the privacy policy, the texting terms and the words on the form, and publishes the first two (section 22).
2. The school opens a Twilio account and registers: `docs/paperwork/checklist.md`, step 5. A 501(c)(3): $46 once, $15 for each review and $3 a month. Otherwise $4.50 once, $15 and $1.50 a month. About three weeks.
3. It buys one number, $1.15 a month, and puts it in a Messaging Service. There: **Advanced Opt-Out** on, with the school's words for STOP, START and HELP from the checklist, and the address of `text-replies` for incoming messages, also as the one to fall back on. Only the United States and Canada are allowed under geographic permissions. A limit on spending is set, and the time for which Twilio keeps the words of texts is turned down.
4. It makes an API key for `send-texts`. Nobody sends a key by mail or chat: whoever looks after the project puts it in as a secret.
5. In the school's own project, never the test site: the migrations, then `manage-people`, `send-messages`, `send-texts` and `text-replies`, then these secrets: `TEXT_SERVICE_URL` (`https://api.twilio.com`), `TEXTING_FOR` (the address of the project), `TWILIO_ACCOUNT_SID`, `TWILIO_API_KEY`, `TWILIO_API_SECRET`, `TWILIO_MESSAGING_SERVICE_SID`, `TWILIO_AUTH_TOKEN` (for the signatures) and `TEXT_REPLIES_URL` (the address of `text-replies`).
6. The words that parents sign: `insert into public.text_wordings (version, words) values ('January 2027', '…');`
7. Only staff who signed the form have an agreement in the app. Then `update private.texting set is_on = true, contact = 'office@… or (413) …';`, and somebody tries a text, STOP, START and HELP on each of two phone companies.
8. The other agreements are recorded. Each parent gets the text to confirm.

To switch it off: `update private.texting set is_on = false;`. Nothing goes out from that moment on, and STOP still counts.

**What it costs to run.** A text costs $0.0083 for each part of 160 letters, and the phone company takes $0.0035 to $0.005 more. An absence is one part, so about 1.3 cents. With 40 families of whom half have no app, and five absences a week over 40 weeks, that is under $3 a year, plus the number and the registration. With the day's record it is about $95 to $110 a year for 20 families, one child each, 200 days and two parts.

### What is kept

| What | Deleted |
|---|---|
| An agreement, with the number, the day, the way and the wording | With the account |
| A text in the queue: for whom, about which message, when, Twilio's number for it and what became of it. Not its words, which are in `messages`. | Like messages, after 30 days (section 5). One that confirms and has not gone out stays as long as the agreement holds. |
| A number that replied STOP, with the time | Not by itself. It is what keeps the promise never to text it. Whoever has the phone can take it off with START. |

### Choices that are not Muaz's yet

- **The day's record by text.** Off. With it, a parent without the app hears every day what was recited. But a text is not encrypted, anyone who picks up the phone can read it, and it makes up nearly all of the cost. **Suggested: start without it, and ask the parents who have no app after a month.** To switch it on: `update private.texting set day_record = true;`. The terms and the form have to say so first.
- **An absence by text as well as in the app,** as A1 had it. **Suggested: no.** A parent who has the app would get everything twice.
- **8 in the morning to 8 in the evening.**
- **Only numbers in the United States and Canada.**
- **Numbers that replied STOP are kept without an end.**

---

## 24. The pilot kit

What the school needs to try the app with one real class: a guide for setting up its own database, one printed page each for teachers and for parents, a daily sheet, and a page on going back to paper. It is in `docs/pilot`. Asked for by Muaz on 31 December 2026.

### The trial

- **The paper book stays the real record** until the school decides otherwise. It is written first.
- **Suggested: start in the browser.** It needs the school's own database and an email account for the codes, and no store. A browser gets no messages, so the school goes on telling parents about absences itself. `docs/pilot/what-is-missing.md` lists what each way still needs.
- **Every school day the two are compared,** on a sheet for each class. A difference is a slip of a person or a mistake of the app. Suggested: after 10 clean days in a row the school can decide to trust the app.

### What it adds to the code

Nothing on a screen, and nothing in the database. Five things are run on Muaz's computer:

| What | How | Rules |
|---|---|---|
| The web version for the school's own database | `npm run real-site:build` | It refuses the test database, the old website's, a secret key, and a project in which strangers can make an account. It publishes nothing. The site stays out of search engines and out of other people's pages. |
| The sign-in settings of that database | `supabase/real/supabase/config.jsonc` | Only what has to be different from a new project. The file for the local database is never sent there. |
| A look at whether the set-up is right | `supabase/real/check.sql` | It only reads, and shows no names but the school's. |
| Taking a wrongly typed first admin away again | `supabase/real/remove-first-admin.sql` | It refuses as soon as there is a second person, or anything in any other table. |
| **The records on paper** | `npm run records` | Below |

**The records on paper.** In the app, somebody can read one student and one week at a time. When the school has to go on in the book, that is too slow, and it does not work at all when the app is closed. So Muaz can print them, for the days he chooses:

- For each class, where each student is: the printed Quran, the juz, and what is next. Then a table for every school day, with the attendance, each part of the lesson with its result, and the notes to parents.
- **Never how many mistakes were counted,** because parents see the book, and **never why a student was away.** School grades are not in it either: the online school has them.
- It only reads. It needs the secret key, as making the first admin does, and the key goes the same way: in a file that git ignores, deleted afterwards. So does the page, because every student's name is in it.

**A lost phone.** For a teacher, an admin switches "Works at the school now" off and, once the email is safe, on again. For a parent, the admin unlinks the children and links them again. Every phone of that person is then signed out for good (section 21, "Switching someone off"), and nothing that they recorded changes.

**Closing the app at once.** When somebody can see what they should not, one command takes the right to use the database away from everyone who comes through the API. Nobody gets or changes anything from that moment, also on a phone that is signed in. The records stay, and can still be printed. A second command gives it back. Both are in `docs/pilot/setup.md`.

`npm run pilot:test` tries all of this on the local database, the commands that switch texting on and off, and a backup that is put back. GitHub runs it on every pull request.

### The printed pages

- One page for each, on US Letter and on A4, in black and white. They look like the app: white, with a thread and beads.
- **The words of the buttons are the app's own.** They are in bold, and `npm run check` fails when one of them is not in the app any more.
- **No detail about the school is made up.** What only the school knows is a line to write on. The filled-in copies are not kept here, because the repository is public.

### Choices that are not Muaz's or the school's yet

- The browser first, and one class. The teacher and an admin in the first week, parents from the second.
- 10 clean days in a row, and at most one slip on a clean day.
- Who decides to go back to paper: a teacher for their own class and that day, a named person at the school for everyone. When somebody sees a child who is not theirs, the app is closed first and the reason is looked for afterwards.
- During the trial the wait before parents are told of an absence is set to 2 minutes, so that staff soon read "Not reached, please call", or "No parent to alert" before any parents are added. It goes back to 60 before messages are turned on.
- A new Gmail account, used for nothing else, sends the codes until the school has an address of its own on the web.
- Only Muaz can close the app for everyone. When he cannot be reached, an admin removes the login of whoever sees too much. A second person with the Supabase login could close it too, and could then read every record.
- Later, a page in the app on which an admin prints the records, so that nobody needs Muaz for it.

---

## 25. The stores

Asked for by Muaz on 31 December 2026: a store kit. It is in `docs/store`, as drafts. Nothing was submitted or registered. This section is about the one part that changes the app: **how reviewers sign in. It is a plan. Nothing of it is built, and today's sign-in is unchanged.**

### What the stores ask

Read on 1 January 2027. Apple wants a demo account that does not expire, for every part of the app. Google wants sign-in details that work at all times, from everywhere, more than once and without a one-time code, because it looks at apps again without saying when. So for Google a way in has to stay open. The question is only what it opens.

### The review school

**A second made-up school, in a Supabase project of its own** (`controlpad-review`, US East). It has the tables, rules and Edge Functions of the real one, and no real person in it.

- **Who goes there:** emails that end in `@review.example.com`, and nobody else. That ending is set aside, so no such address can exist. The app looks at the ending before it asks any server. For such an email it asks for a password, and connects to the review school until the person signs out.
- **Everyone else** signs in with a code, as now. "Use a password instead" goes from the screen, and no login in the real database has a password that anybody knows. So this makes the real sign-in stricter than it is today.
- **Every screen says so:** "Review school: made-up names", at the top, as on the test site.
- **Six logins:** a teacher, a parent and an admin for Apple, and the same for Google. Each has its own password of at least 24 letters, made by a password manager. It is in the school's password manager and in that store's form, and nowhere else.
- **They change with every version that is submitted.** Whoever looks after the project sets them with a script that asks for them and does not show them. Apple's are closed when its review is over. Google's stay, because Google asks for that.
- **Made-up data only.** The database refuses every other email, and phone numbers outside 555-0100 to 555-0199. It starts again every night, with every day a school day. The reset refuses on any other database. All of this is there already, for the test site (`supabase/test-site/setup.sql`).
- **Deleting an account works there,** because Apple tries it. The login comes back within an hour.
- **Nothing is ever sent from it.** `send-messages` and the senders of texts are not deployed there, and its schedules are removed.

What somebody gets who finds one of these passwords: made-up names, until the next version. There is no link between the two databases, and no key of one opens the other.

### Why not something simpler

| Way | For | Against |
|---|---|---|
| **A review school of its own.** Suggested. | Nothing real is behind the password. Reviewers can see the admin's part too. | $10 a month, and about one task to build |
| A made-up class in the real database, as section 11 first had it | Free, and nearly nothing to build | A password that always works opens the real database. Whoever has it reads the names of all staff, the school's settings and every announcement to all parents. An admin's login cannot be given at all, because it reads everyone. |
| The test site's database | Free, and it is there | Its logins are public, so a stranger can write something into what Apple sees. It shares its free plan's pause after a quiet week, and then the reviewer cannot sign in. |
| A demo mode without a server | No password at all | Apple takes it in place of an account only if it has agreed before. It would be a second app to keep right. |

The $10 are for a second project beside the real one on Supabase Pro. On the free plan it would be paused after a week without visitors, and Google would find a closed door.

### When it is built

In a pull request of its own, before the first submission. It is done when these tests exist:

- An email with another ending never reaches the review school, and one with that ending never reaches the real one. That holds for capitals, spaces, `@review.example.com.org` and `@x.review.example.com`, which are all other endings.
- After signing out, the phone keeps nothing of the review school, and the next person signs in to the real one.
- The real builds hold the address of the review school, and none of its passwords (`npm run real-build:test`).
- No password signs anybody in to the real database, also not a reviewer's.
- The setup and the reset refuse on the real database and on the test site.

### Choices that are not Muaz's yet

- **The review school, for $10 a month.** Suggested: yes.
- **The app ID.** Suggested: the school's own web address, backwards, with `.controlpad`. It can never change after the first build that is uploaded (`docs/store/app-id.md`).
- **The kind of release.** Suggested: unlisted at Apple, and public in the United States at Google, which has no unlisted kind that we found (`docs/store/README.md`).
- **The day's message on a locked phone.** It holds the child's name, the results and the teacher's notes (section 5). Apple's guideline 4.5.4 says that push messages "should not be used to send sensitive personal or confidential information". Suggested: say only that the day's record is ready.

---

## Appendix A: Database

The first migration. Appendix C lists what changed from the first draft. Later migrations are in `supabase/migrations`, and the end of this appendix lists them.

```sql
-- supabase/migrations/0001_initial.sql

create schema if not exists private;  -- helper functions live here, out of reach of the API

create type public.recitation_kind   as enum ('sabaq', 'sabaq_para', 'dhor', 'juz_test');
create type public.recitation_result as enum ('good', 'mistakes', 'fail');  -- green, yellow, red
create type public.attendance_status as enum ('present', 'late', 'absent', 'excused');
create type public.message_kind      as enum ('daily_record', 'absence_review', 'absence', 'absence_correction');
  -- absence_review goes to admins, the others to parents

-- People ---------------------------------------------------------------------

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null check (length(trim(full_name)) between 1 and 100),
  email      text unique,                          -- needed to sign in
  phone      text unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),  -- for texts, e.g. +14135550123
  sms_agreed_at timestamptz,                       -- null = never text this person
  created_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);

-- A row in staff makes someone a teacher or admin. A row in guardians makes
-- someone a parent. One person can be both.
create table public.staff (
  profile_id   uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null,                      -- what parents see, e.g. "Ustadh Kareem"
  is_admin     boolean not null default false,
  is_active    boolean not null default true
);

create table public.classes (
  id   uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.class_teachers (
  class_id   uuid not null references public.classes (id) on delete cascade,
  teacher_id uuid not null references public.staff (profile_id) on delete cascade,
  primary key (class_id, teacher_id)
);
create index on public.class_teachers (teacher_id);

create table public.students (                     -- looked after by admins
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null check (length(trim(full_name)) between 1 and 100),
  class_id   uuid not null references public.classes (id) on delete restrict,
  left_on    date,
  created_at timestamptz not null default now()
);
create index on public.students (class_id);

create table public.guardians (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  primary key (profile_id, student_id)
);
create index on public.guardians (student_id);

-- Hifdh ----------------------------------------------------------------------

create table public.student_setup (                -- looked after by the teacher
  student_id     uuid primary key references public.students (id) on delete cascade,
  lines_per_page smallint check (lines_per_page in (9, 13, 14, 15, 16, 17)),  -- null = another print
  print_name     text,                             -- publisher, e.g. "Taj Company"
  current_juz    smallint not null check (current_juz between 1 and 30),
  surah_order    text not null default 'forward' check (surah_order in ('forward', 'backward'))
);

create table public.finished_juz (
  student_id  uuid not null references public.students (id) on delete cascade,
  juz         smallint not null check (juz between 1 and 30),
  finished_on date not null,
  primary key (student_id, juz)
);

create table public.attendance (
  student_id uuid not null references public.students (id) on delete cascade,
  day        date not null,
  status     public.attendance_status not null,
  marked_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  marked_at  timestamptz not null default now(),
  primary key (student_id, day)
);

create table public.recitations (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.students (id) on delete cascade,
  day          date not null,
  kind         public.recitation_kind not null,
  slot         smallint not null default 1 check (slot between 1 and 4),  -- dhor 1, dhor 2
  juz          smallint check (juz between 1 and 30),
  start_surah  smallint check (start_surah between 1 and 114),
  start_ayah   smallint check (start_ayah between 1 and 286),
  end_surah    smallint check (end_surah between 1 and 114),
  end_ayah     smallint check (end_ayah between 1 and 286),
  ends_partway boolean not null default false,     -- stopped inside the last ayah
  lines        smallint check (lines between 1 and 500),
  page_from    smallint check (page_from between 1 and 2000),
  page_to      smallint check (page_to between 1 and 2000),
  quarters     smallint[],
  result       public.recitation_result not null,
  note         text check (length(note) <= 500),   -- parents can read this
  recorded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (student_id, day, kind, slot),
  constraint only_dhor_has_slots check (kind = 'dhor' or slot = 1),
  constraint portion_fits_kind check (coalesce(
    case kind
      when 'sabaq' then
        start_surah is not null and start_ayah is not null
        and end_surah is not null and end_ayah is not null and lines is not null
      when 'sabaq_para' then
        juz is not null and page_from is not null and page_to >= page_from
      else  -- dhor and juz_test
        juz is not null and cardinality(quarters) between 1 and 4
        and quarters <@ array[1, 2, 3, 4]::smallint[]
    end, false))
);

-- Kept apart from recitations so that parents can never read it.
-- No row means the teacher did not count, which is not the same as zero.
create table public.recitation_mistakes (
  recitation_id uuid primary key references public.recitations (id) on delete cascade,
  mistakes      smallint not null check (mistakes between 0 and 999)
);

create table public.next_portions (                -- one current "next" per kind and slot
  student_id  uuid not null references public.students (id) on delete cascade,
  kind        public.recitation_kind not null,
  slot        smallint not null default 1 check (slot between 1 and 4),
  juz         smallint check (juz between 1 and 30),
  start_surah smallint check (start_surah between 1 and 114),
  start_ayah  smallint check (start_ayah between 1 and 286),
  end_surah   smallint check (end_surah between 1 and 114),
  end_ayah    smallint check (end_ayah between 1 and 286),
  page_from   smallint check (page_from between 1 and 2000),
  page_to     smallint check (page_to between 1 and 2000),  -- null = up to the latest sabaq
  quarters    smallint[],
  is_repeat   boolean not null default false,
  due_on      date,                                -- only juz tests are given a date
  updated_at  timestamptz not null default now(),
  primary key (student_id, kind, slot)
);

-- Messages -------------------------------------------------------------------

create table public.push_tokens (
  token      text primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index on public.push_tokens (profile_id);

create table public.messages (                     -- the outbox: written first, then sent
  id         bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  day        date not null,
  kind       public.message_kind not null,
  title      text not null,
  body       text not null,
  send_after timestamptz not null default now(),
  sent_at    timestamptz,
  attempts   smallint not null default 0,
  last_error text,
  unique (profile_id, student_id, day, kind)       -- nobody is sent the same thing twice
);
create index on public.messages (send_after) where sent_at is null;

create table public.push_tickets (                 -- used to find phones that no longer exist
  id         text primary key,
  token      text not null,
  created_at timestamptz not null default now()
);

create table public.school_settings (
  id                  boolean primary key default true check (id),  -- only one row can exist
  school_name         text not null,
  time_zone           text not null,                                -- e.g. "America/New_York"
  school_days         smallint[] not null default '{1,2,3,4,6}',    -- 1 = Monday
  daily_message_at    time not null default '17:00',
  absence_alert_minutes smallint not null default 60 check (absence_alert_minutes between 2 and 240),
  study_days_per_year smallint not null default 200 check (study_days_per_year between 1 and 366)
);

-- Who is asking? -------------------------------------------------------------

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff
    where profile_id = (select auth.uid()) and is_admin and is_active
  );
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff
    where profile_id = (select auth.uid()) and is_active
  );
$$;

-- Admins, and active teachers of the student's class.
create function private.can_manage_student(p_student_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1
    from public.students s
    join public.class_teachers ct on ct.class_id = s.class_id
    join public.staff st on st.profile_id = ct.teacher_id
    where s.id = p_student_id
      and ct.teacher_id = (select auth.uid())
      and st.is_active
  );
$$;

-- The people above, and the student's own parents.
create function private.can_view_student(p_student_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_manage_student(p_student_id) or exists (
    select 1 from public.guardians
    where student_id = p_student_id and profile_id = (select auth.uid())
  );
$$;

create function private.can_manage_recitation(p_recitation_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_manage_student(
    (select student_id from public.recitations where id = p_recitation_id)
  );
$$;

create function private.school_today() returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone (select time_zone from public.school_settings))::date;
$$;

-- Access rules ---------------------------------------------------------------

alter table public.profiles            enable row level security;
alter table public.staff               enable row level security;
alter table public.classes             enable row level security;
alter table public.class_teachers      enable row level security;
alter table public.students            enable row level security;
alter table public.guardians           enable row level security;
alter table public.student_setup       enable row level security;
alter table public.finished_juz        enable row level security;
alter table public.attendance          enable row level security;
alter table public.recitations         enable row level security;
alter table public.recitation_mistakes enable row level security;
alter table public.next_portions       enable row level security;
alter table public.push_tokens         enable row level security;
alter table public.messages            enable row level security;
alter table public.push_tickets        enable row level security;
alter table public.school_settings     enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant  all on all tables in schema public to service_role;
grant select on
  public.profiles, public.staff, public.classes, public.class_teachers, public.students,
  public.guardians, public.student_setup, public.finished_juz, public.attendance,
  public.recitations, public.recitation_mistakes, public.next_portions,
  public.push_tokens, public.messages, public.school_settings
to authenticated;
grant insert, update, delete on
  public.staff, public.classes, public.class_teachers, public.students, public.guardians,
  public.student_setup, public.finished_juz, public.attendance, public.recitations,
  public.recitation_mistakes, public.next_portions
to authenticated;
grant update on public.school_settings to authenticated;
grant delete on public.push_tokens to authenticated;
-- Only the server writes messages. push_tickets is for the server alone.

create policy "own profile, or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

create policy "everyone reads staff names" on public.staff for select to authenticated
  using (true);
create policy "admins write" on public.staff for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "staff read" on public.classes for select to authenticated
  using ((select private.is_staff()));
create policy "admins write" on public.classes for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "staff read" on public.class_teachers for select to authenticated
  using ((select private.is_staff()));
create policy "admins write" on public.class_teachers for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "teachers and parents read" on public.students for select to authenticated
  using (private.can_view_student(id));
create policy "admins write" on public.students for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "own links, or admin" on public.guardians for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_admin()));
create policy "admins write" on public.guardians for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "teachers and parents read" on public.student_setup for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.student_setup for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "teachers and parents read" on public.finished_juz for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.finished_juz for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "teachers and parents read" on public.attendance for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.attendance for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "teachers and parents read" on public.recitations for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.recitations for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "teachers only" on public.recitation_mistakes for all to authenticated
  using (private.can_manage_recitation(recitation_id))
  with check (private.can_manage_recitation(recitation_id));

create policy "teachers and parents read" on public.next_portions for select to authenticated
  using (private.can_view_student(student_id));
create policy "teachers write" on public.next_portions for all to authenticated
  using (private.can_manage_student(student_id)) with check (private.can_manage_student(student_id));

create policy "own phones, or admin" on public.push_tokens for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_admin()));
create policy "remove own phone" on public.push_tokens for delete to authenticated
  using (profile_id = (select auth.uid()));

create policy "teachers check alerts went out" on public.messages for select to authenticated
  using (private.can_manage_student(student_id));

create policy "everyone reads" on public.school_settings for select to authenticated
  using (true);
create policy "admins update" on public.school_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Saving a recitation --------------------------------------------------------
-- One call writes the record, the mistake count, attendance and what comes next,
-- so a dropped connection can never leave half a record. Saving the same student,
-- day, kind and slot again corrects the first save. Runs with the caller's rights.

create function public.save_recitation(
  p_student_id uuid,
  p_day        date,
  p_kind       public.recitation_kind,
  p_slot       smallint,
  p_portion    jsonb,                       -- keys are recitations column names
  p_mistakes   smallint,                    -- null = not counted
  p_result     public.recitation_result,
  p_note       text  default null,
  p_next       jsonb default null           -- keys are next_portions column names; null = leave as is
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  r public.recitations   := jsonb_populate_record(null::public.recitations, p_portion);
  n public.next_portions := jsonb_populate_record(null::public.next_portions, p_next);
  v_id uuid;
begin
  if p_day > private.school_today() then
    raise exception 'A recitation cannot be dated in the future.';
  end if;

  insert into public.recitations (
    student_id, day, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah,
    ends_partway, lines, page_from, page_to, quarters, result, note, recorded_by
  ) values (
    p_student_id, p_day, p_kind, p_slot, r.juz, r.start_surah, r.start_ayah, r.end_surah, r.end_ayah,
    coalesce(r.ends_partway, false), r.lines, r.page_from, r.page_to, r.quarters,
    p_result, nullif(trim(p_note), ''), auth.uid()
  )
  on conflict (student_id, day, kind, slot) do update set
    juz = excluded.juz,
    start_surah = excluded.start_surah, start_ayah = excluded.start_ayah,
    end_surah = excluded.end_surah, end_ayah = excluded.end_ayah,
    ends_partway = excluded.ends_partway, lines = excluded.lines,
    page_from = excluded.page_from, page_to = excluded.page_to, quarters = excluded.quarters,
    result = excluded.result, note = excluded.note,
    recorded_by = excluded.recorded_by, updated_at = now()
  returning id into v_id;

  if p_mistakes is null then
    delete from public.recitation_mistakes where recitation_id = v_id;
  else
    insert into public.recitation_mistakes (recitation_id, mistakes)
    values (v_id, p_mistakes)
    on conflict (recitation_id) do update set mistakes = excluded.mistakes;
  end if;

  -- Whoever recited was here. An absence already marked is left alone on purpose: a slip
  -- on the wrong student must never tell a parent that an absent child is at school.
  insert into public.attendance (student_id, day, status)
  values (p_student_id, p_day, 'present')
  on conflict do nothing;

  if p_kind = 'juz_test' then               -- the test has been taken, so clear its booking
    delete from public.next_portions where student_id = p_student_id and kind = 'juz_test';
  end if;

  if p_next is not null then
    insert into public.next_portions (
      student_id, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah,
      page_from, page_to, quarters, is_repeat, due_on
    ) values (
      p_student_id, p_kind, p_slot, n.juz, n.start_surah, n.start_ayah, n.end_surah, n.end_ayah,
      n.page_from, n.page_to, n.quarters, coalesce(n.is_repeat, false), n.due_on
    )
    on conflict (student_id, kind, slot) do update set
      juz = excluded.juz,
      start_surah = excluded.start_surah, start_ayah = excluded.start_ayah,
      end_surah = excluded.end_surah, end_ayah = excluded.end_ayah,
      page_from = excluded.page_from, page_to = excluded.page_to, quarters = excluded.quarters,
      is_repeat = excluded.is_repeat, due_on = excluded.due_on, updated_at = now();
  end if;

  return v_id;
end;
$$;

-- Absence alerts -------------------------------------------------------------
-- Queued by the database itself, so an alert always matches what was saved.
-- Admins hear after two minutes, parents after the school's own wait, so a mistake can
-- be corrected before any parent hears of it.
-- The last message a parent gets must always be the true one. attempts > 0 means the
-- sender has picked the message up, so it may already be on a parent's phone.

create function private.queue_absence_alert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  child text;
  wait  interval;
begin
  if new.day <> private.school_today()
     or (tg_op = 'UPDATE' and old.status = 'absent' and new.status = 'absent') then
    return new;
  end if;

  select full_name into child from public.students where id = new.student_id;

  if new.status = 'absent' then
    wait := make_interval(mins => coalesce(
      (select absence_alert_minutes from public.school_settings), 60));

    -- A correction nobody has seen can simply go.
    delete from public.messages
    where student_id = new.student_id and day = new.day
      and kind = 'absence_correction' and attempts = 0;

    -- Alert again if the last thing parents heard was a correction, or the alert was stopped.
    -- They may believe the child is at school, so this one does not wait the full time.
    insert into public.messages as m (profile_id, student_id, day, kind, title, body, send_after)
    select profile_id, new.student_id, new.day, 'absence',
           child || ' is absent today',
           'If you think this is a mistake, please contact the school.',
           now() + wait
    from public.guardians where student_id = new.student_id
    on conflict (profile_id, student_id, day, kind) do update
      set send_after = now() + interval '2 minutes', sent_at = null, attempts = 0, last_error = null
      where m.send_after = 'infinity' or exists (
        select 1 from public.messages c
        where c.profile_id = m.profile_id and c.student_id = m.student_id
          and c.day = m.day and c.kind = 'absence_correction'
      );

    delete from public.messages                      -- so a later correction can be queued
    where student_id = new.student_id and day = new.day and kind = 'absence_correction';

    insert into public.messages (profile_id, student_id, day, kind, title, body, send_after)
    select profile_id, new.student_id, new.day, 'absence_review',
           child || ' is marked absent',
           'If this is wrong, please correct it before parents are told.',
           now() + interval '2 minutes'
    from public.staff where is_admin and is_active
    on conflict do nothing;
  else
    delete from public.messages                      -- nothing left for admins to check
    where student_id = new.student_id and day = new.day and kind = 'absence_review';

    delete from public.messages                      -- nobody has seen it yet
    where student_id = new.student_id and day = new.day and kind = 'absence' and attempts = 0;

    update public.messages set send_after = 'infinity'   -- picked up already: never retry it
    where student_id = new.student_id and day = new.day and kind = 'absence' and sent_at is null;

    if new.status <> 'excused' then
      insert into public.messages (profile_id, student_id, day, kind, title, body)
      select profile_id, new.student_id, new.day, 'absence_correction',
             child || ' is at school',
             case new.status
               when 'late' then 'Arrived late today.'
               else 'The earlier absence message was a mistake.'
             end
      from public.messages
      where student_id = new.student_id and day = new.day and kind = 'absence'
      on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;

create trigger queue_absence_alert
after insert or update of status on public.attendance
for each row execute function private.queue_absence_alert();

-- Phones ---------------------------------------------------------------------
-- If a different person signs in on the same phone, the phone becomes theirs.

create function private.register_push_token(p_token text) returns void
language sql security definer set search_path = '' as $$
  insert into public.push_tokens (token, profile_id) values (p_token, (select auth.uid()))
  on conflict (token) do update set profile_id = excluded.profile_id, updated_at = now();
$$;

create function public.register_push_token(p_token text) returns void
language sql security invoker set search_path = '' as $$
  select private.register_push_token(p_token);
$$;

-- For the sender only. Hands out due messages, never the same one to two runs at once.
-- Anything not marked as sent comes back ten minutes later, five tries in all.
create function public.claim_due_messages(p_limit integer default 100)
returns setof public.messages
language sql security invoker set search_path = '' as $$
  update public.messages m
  set attempts = m.attempts + 1, send_after = now() + interval '10 minutes'
  where m.id in (
    select id from public.messages
    where sent_at is null and send_after <= now() and attempts < 5
    order by send_after
    limit p_limit
    for update skip locked
  )
  returning m.*;
$$;

-- Function access: nothing is callable unless it is listed here.
revoke execute on all functions in schema private from public;
revoke execute on all functions in schema public  from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;
grant execute on function
  private.is_admin(), private.is_staff(), private.can_manage_student(uuid),
  private.can_view_student(uuid), private.can_manage_recitation(uuid),
  private.school_today(), private.register_push_token(text)
to authenticated, service_role;
grant execute on function
  public.save_recitation(uuid, date, public.recitation_kind, smallint, jsonb, smallint,
                         public.recitation_result, text, jsonb),
  public.register_push_token(text)
to authenticated;
grant execute on function public.claim_due_messages(integer) to service_role;
```

### Later migrations

`0002_keep_upcoming_juz_test.sql` replaces `save_recitation`. Only the part that clears a juz test's booking is different:

```sql
  if p_kind = 'juz_test' then
    delete from public.next_portions
    where student_id = p_student_id and kind = 'juz_test'
      and (p_day = private.school_today() or due_on <= p_day);
  end if;
```

`0003_keep_an_admin.sql` adds a trigger on `staff`. It refuses to delete the last active admin, or to make them inactive or an ordinary teacher, because nobody could add people or change anything after that.

`0004_send_messages.sql` schedules the sender (section 7), and clears the schedule's own log after a week. It also adds two columns to `push_tickets`: `profile_id`, so that a ticket goes when its owner's account is deleted, and `message_id`, so that an alert that was not delivered can be marked.

`0005_known_time_zone.sql` adds a trigger on `school_settings`. It refuses a time zone that does not exist, because every screen that shows a day would stop working for everyone.

`0006_lesson_functions.sql` is for the lesson screens. The app sends a save or a deletion again when no answer came back, although the first one may have arrived. The second one must then do nothing, because someone else may have changed the lesson since.

- `save_recitation` takes one more argument, `p_save_id`: a number for each press of Save, which Retry sends again. A save that was done before is not done twice, so it never undoes a newer correction and never brings back a deleted lesson. The numbers are kept for a week in `private.saves`, which only the database itself can reach.
- `delete_recitation` deletes a record by its id and puts the deleted portion back as next, in one step. It also moves `updated_at` on the student's other records of that day, so that the daily record waits 15 minutes after a deletion too (section 5). Someone who may not delete gets an error, not silence.
- `juz_heard` gives the last two times each juz was heard, up to a day, for a class or for one student. Two, so that the record being corrected can be left out.

`0007_right_day.sql` lets the app ask what time it is, and refuses attendance and lessons for a day that has not come yet. With the wrong date on a phone, attendance used to land on the wrong day, and no parent heard of an absence.

`0008_signed_lessons.sql` is about writing to the database without the app, which anyone who is signed in can do.

- A lesson carries the name of whoever recorded or last changed it, and attendance the name of whoever marked it. The app no longer says who that is: the database knows.
- Attendance can be corrected, never deleted or moved to another day or student, because the alert about an absence would stay behind.
- The time of the latest change to a lesson is the database's own, because the daily record waits for it.
- What is next has to be complete, names cannot be empty or longer than 100 letters, and school days are days of the week.

`0009_school_grades.sql` is for section 14.

- `courses` are the school classes, `course_students` says who takes them, and `grades` has one row for each student, school class and day. Nobody has the right to write to `grades`.
- `save_grade` saves today's grade, and only for a school class that the student takes now. It is given only the numbers that were changed: one that is not named stays as it was, and one that is null is taken away. A save that is sent again counts once (`p_save_id`, as for lessons).
- `delete_grade` deletes today's grade by its id.
- `low_grades` says who is under 70, and answers only an admin.

`0010_early_warnings.sql` is for section 15.

- `school_breaks` holds the breaks. Everyone who is signed in may read them, and only admins change them.
- `times_away` holds when a student who came back had been away. A trigger fills it from `left_on`, and the app can neither read nor change it.
- `early_warnings` says which students have a warning, one row for each, and answers only an admin.

`0011_daily_summary.sql` is for section 16. `class_progress` says for each class what is still to be entered today, and answers only an admin.

`0012_claim_limit.sql` keeps one sender from taking more messages than it asks for.

`0013_schedules.sql` is for the first part of section 17.

- `schedules` holds the days and the start of each schedule, and `students.schedule_id` says who is on it. The school's own start is in `school_settings.starts_at`.
- `earlier_days` holds on which days a student came before their schedule changed. Triggers fill it, and the app can neither read nor change it.
- `who_comes` says for everyone in a class whether they come on a day, and whether they are expected yet. The class list, the attendance screen and the daily summary all go by it, so they never disagree.
- `class_progress` and the early warnings leave out the days on which a student does not come.

`0014_arrival_times.sql` is for the second part. `attendance.arrived_at` is there only for Late: the trigger that signs the attendance takes it out of anything else.

`0015_absence_reports.sql` is for section 18. Everyone who may see a student reads `absence_reports`. Only three functions write it: `report_absence` and `take_back_absence` for a parent of the student, and `decide_absence` for an admin. It also changes `claim_due_messages`, so that the alert of the parent who reported the absence waits while the report is there. `messages.after_correction` marks the ones that do not wait.

`0016_announcements.sql` is for section 19. Only admins can use the table `announcements`. Parents ask with `my_announcements`, which gives an admin who is a parent no more than any other parent, and `read_announcement` notes what they have read.

`0017_report_notices.sql` is for the messages about reported absences in section 5. A trigger on `absence_reports` queues them in `messages`, under two new kinds: `absence_report` for the admins, and `absence_decision` for the parent. They belong to a report and not to a day, so they have a `report_id` and no `day`, and go when the report goes. There is one of each kind for each person and report. A new decision is written over the old one and is sent again. It also replaces `report_absence` and `decide_absence`, which now refuse a broken report in their own words: the database's own error repeated the reason, and wrote it to its log.

`0018_announcement_notices.sql` is for the messages about announcements in section 5. A trigger on `announcements` queues them in `messages`, under the new kind `announcement`. They belong to an announcement, and not to a student or a day, so they have an `announcement_id` and neither a `student_id` nor a `day`, and go when the announcement goes. There is one for each person and announcement. `announcements_to_send` tells the sender which of the messages it has picked up should still go out. Nobody can read these messages in the app, also not an admin, because they would show who has read what.

`0019_big_classes.sql` is for section 20. Nobody can read or change more or less than before.

- The access rules look a student up in `taught_students` or `own_children`, which are asked once, instead of calling a function for every row.
- Three indexes: the messages of a day, the lessons of a day, and the messages that are still to be sent.
- `juz_heard` leaves out the second time of a juz that the app never uses, and `early_warnings` works out the school days of a student once.

`0020_old_messages.sql` is for "What is kept, and for how long" in section 5.

- `forget_old_messages` deletes old messages and tickets, and pg_cron runs it every hour. `messages.changed_at` is the time of the last change, which a trigger writes. `school_settings.keep_messages_days` says how long they stay.
- `clean_up_is_late` tells the sender whether that has stopped. `private.clean_up` has one row, with the last time it finished.
- `push_tickets` loses the phone's address and gets `phone_id`, the new number of a phone in `push_tokens`.
- `remove_push_token` takes a phone off the list, if it is the caller's own. Deleting it directly put the address in Supabase's log. In the app nobody can read an address any more.
- The sender of this version needs the migration, and the one before it does not work with it. Deploy it right after.

`0021_who_can_reach_what.sql` is for section 21.

- `check_session` runs before every request of the API, and refuses a session that has ended.
- Two triggers on the logins (`auth.users`): the email and the phone number follow `profiles`, a new email takes the person's phones off the list, and nobody gives a login a password of their own.
- `forget_old_sign_ins` clears Supabase's list of sign-ins, and pg_cron runs it every hour.
- Who belongs to nobody at the school reads nothing but their own name and email (`private.belongs`).
- Of one person, the latest ten phones stay.
- The database writes nothing in its log about requests of the API.
- New tables and functions are closed until a migration opens them.

`0022_texting.sql` is for section 23. It changes nothing for anyone until texting is switched on.

- `text_wordings` holds the words that parents sign, `text_agreements` who agreed to them, `text_stops` the numbers that replied STOP, and `texts` the queue. `private.texting` is the switch. `profiles.sms_agreed_at` is gone: a date alone does not say how somebody agreed, or to what.
- `record_text_agreement`, `end_text_agreement`, `confirm_again` and `text_status` are for an admin's screen.
- `hand_over_to_texts` takes what `send-messages` could not deliver. `claim_due_texts` gives the texts that may go out at this moment, and `text_accepted`, `text_refused` and `text_outcome` note what became of them. `text_reply` is for STOP and START.
- Triggers end an agreement when the number changes, and put aside every text that waits when an agreement ends.
- `forget_old_messages` deletes old texts too.
- Deploy `manage-people` of this version **before** the migration, and `send-messages` after it.

`0023_switched_off.sql` is for "Switching someone off" in section 21. Triggers on `staff` and `guardians` end the sessions of that person and take their phones off the list (`private.sign_out`). Whoever was switched off already is signed out once.

---

## Appendix B: Quran index script

The app needs surah names, ayah counts and the number of letters in each ayah. This script takes them from the `quran-json` package, so nothing is typed by hand. It writes `surahs.json` for the app and `surah-names.ts` for messages.

```sh
npm install --save-dev quran-json@3.1.2
node scripts/build-quran-index.mjs
```

```js
// scripts/build-quran-index.mjs
// Run once. Makes the two small files the app needs from the quran-json package.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const quran = createRequire(import.meta.url)('quran-json/dist/quran.json');
const countLetters = (text) => text.match(/\p{Lo}/gu)?.length ?? 0;

const surahs = quran.map((s) => ({
  name: s.transliteration,
  letters: s.verses.map((v) => countLetters(v.text)),
}));

const ayahs = surahs.flatMap((s) => s.letters);
if (surahs.length !== 114 || ayahs.length !== 6236 || ayahs.includes(0)) {
  throw new Error('The Quran data is not what we expect. Stop and check the source.');
}

mkdirSync('src/features/quran', { recursive: true });
writeFileSync('src/features/quran/surahs.json', JSON.stringify(surahs) + '\n');

mkdirSync('supabase/functions/_shared', { recursive: true });
writeFileSync(
  'supabase/functions/_shared/surah-names.ts',
  `// Made by scripts/build-quran-index.mjs. Do not edit.\nexport const SURAH_NAMES = ${JSON.stringify(surahs.map((s) => s.name), null, 2)};\n`,
);

console.log(`114 surahs, 6236 ayahs, ${ayahs.reduce((a, b) => a + b)} letters`);
```

It must print `114 surahs, 6236 ayahs, 325386 letters`. Credit quran-json (CC BY-SA 4.0) and The Noble Qur'an Encyclopedia on the account screen.

---

## Appendix C: Changes from the first draft

| Change | Why |
|---|---|
| Results are Good, Mistakes and Fail, in green, yellow and red. They were Excellent, Good and Repeat. | Muaz's decision for the app. Fail still sets the same portion again. "Excellent" is gone. |
| The home screen is a list of students. It was a table of students by lesson type. | Rows and columns on a phone are what made teachers stop using the website. |
| Save moves to the next part, then to the next student. | Fewer taps, and no hunting for the next cell. |
| Counting mistakes is optional and tucked away. | It must never slow a teacher down. A lesson that was not counted is not saved as zero. |
| Second dhor is asked for only when the student has one. | One less step for most students. |
| Deleting today's record puts back what is next. | Otherwise the student skips a lesson nobody heard. |
| School is Salaam Institute: US East, New York time, Monday to Thursday and Saturday. | The first draft did not know the school. |
| Added Excused to attendance. | Parents who already told the school should not get an alert. The website has it too. |
| Fixed: marking a student absent again after a correction sent no alert. | Parents were left believing the child was at school. |
| Fixed: undoing an absence while the alert was being sent removed all trace of it. | Parents got "absent" and never the correction. |
| The daily message waits until records are 15 minutes old. | A teacher still entering lessons at 5:00 pm would have sent half a day. |
| Added section 13. | ControlPad's other features are planned, not forgotten. |
| Salaam only, with a new database. | Decided by Muaz. |
| Admins hear of an absence first, parents an hour later. It was parents after two minutes. | Muaz's decision, and how the website works. |
| Texting is now Phase 8, with phone numbers and consent in the database from the start. | The school wants it soon, and some parents will never install the app. |
| Working name is ControlPad. | The bundle ID is permanent, and the app will cover more than Hifdh. |
| Saving a juz test for a past day leaves an upcoming booking alone (migration 0002). | Correcting an old test deleted the booking for the next one. Decided by Muaz. |
| The last active admin cannot be removed, made inactive or made an ordinary teacher (migration 0003). | Nobody could add people or change the school after that. Not decided by Muaz yet. |
| An alert that Expo took but no phone got shows as "Not reached, please call" (migration 0004). | Staff would have read "Parents told" about a parent who had deleted the app. |
| Lessons are connected to the database now. They were to wait until a teacher had tried them. | Muaz tried lessons and attendance on his phone and approved them on 31 December 2026. A teacher tries the test site instead. |
| School grades and five more features are built before the pilot, and school grades moved from sixth to first. | Decided by Muaz on 31 December 2026. |
| Added section 14, school grades. | Decided by Muaz on 31 December 2026. The choices at the end of that section are not his yet. |
| The app never asks when a juz was last heard, and shows "Not heard" until something is recorded. | Decided by Muaz on 31 December 2026. |
| The school's time zone has to be one that exists (migration 0005). | With an unknown one the app opened blank for everyone, and no admin could put it right in the app. |
| The app goes by the server's clock, and nothing can be recorded for a day to come (migration 0007). | On a phone with the wrong date, today's absences were saved for another day, and nobody was told. |
| The database notes who recorded a lesson and who marked attendance (migration 0008). | Without the app, a teacher could put a note to parents under another teacher's name. |
| Added section 15, early warnings and school breaks. | Decided by Muaz on 31 December 2026. The choices at the end of that section are not his yet. |
| Added section 16, the admin's daily summary. The early warnings and the grades under 70 are there. | Decided by Muaz on 31 December 2026. The choices at the end of that section are not his yet. |
| Added the test site. It takes the place of the staging project. | Teachers and parents can try the app in a browser, without an account. |
| Added section 20, speed, with targets. | Asked for by Muaz on 31 December 2026: 60 students in a class and a full year of lessons. The targets are not his yet. |
| Added section 22, the web pages, as drafts. | Asked for by Muaz on 31 December 2026: a privacy policy, texting terms and a page to ask for account deletion, not to be published. |
| Added section 23, texting, built and switched off. Absence alerts do not go out both ways any more (A1), and the day's record by text has a switch of its own. | Asked for by Muaz on 31 December 2026. The choices at the end of that section are not his yet. |
| Added section 24, the pilot kit. | Asked for by Muaz on 31 December 2026. The choices at the end of that section are not his or the school's yet. |
| Added section 25, the stores, with a plan for the reviewers' sign-in, and `docs/store`. Section 11 no longer puts a demo class into production. | Asked for by Muaz on 31 December 2026. The choices at the end of that section are not his yet. |
| Work goes into `next` after the checks and a separate review. Only Muaz merges into `main`. | Decided by Muaz on 31 December 2026. |

---

## Sources

Checked on 30 December 2026.

- Speed: [Lighthouse's settings for a phone](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md), [Supabase on quick access rules](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv) (both on 1 January 2027)
- Expo: [SDK 58](https://expo.dev/changelog/sdk-58), [Using Supabase](https://docs.expo.dev/guides/using-supabase/), [Sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/), [Skills](https://docs.expo.dev/skills/)
- Supabase: [Row level security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Email codes](https://supabase.com/docs/guides/auth/auth-email-passwordless), [Rate limits](https://supabase.com/docs/guides/auth/rate-limits), [Securing Edge Functions](https://supabase.com/docs/guides/functions/auth), [Scheduling functions](https://supabase.com/docs/guides/functions/schedule-functions), [API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Pricing](https://supabase.com/pricing), [Skills](https://supabase.com/blog/supabase-agent-skills)
- Stores: [Apple unlisted apps](https://developer.apple.com/support/unlisted-app-distribution), [Apple enrolment](https://developer.apple.com/support/enrollment/), [Apple fee waiver](https://developer.apple.com/support/fee-waiver), [Apple account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app), [Google Play testing rule](https://support.google.com/googleplay/android-developer/answer/14151465)
- SMS, on 1 January 2027: [Twilio US prices](https://www.twilio.com/en-us/sms/pricing/us), [STOP, START and HELP](https://www.twilio.com/docs/messaging/tutorials/advanced-opt-out), [sending and looking up a message](https://www.twilio.com/docs/messaging/api/message-resource), [what became of it](https://www.twilio.com/docs/messaging/guides/track-outbound-message-status), [signatures](https://www.twilio.com/docs/usage/webhooks/webhooks-security), [quiet hours](https://www.twilio.com/docs/messaging/features/compliance-toolkit), [the FCC's words for stopping](https://www.twilio.com/en-us/blog/insights/best-practices/update-to-fcc-s-sms-opt-out-keywords), [the carriers' principles](https://api.ctia.org/wp-content/uploads/2023/05/230523-CTIA-Messaging-Principles-and-Best-Practices-FINAL.pdf)
