# The store listing

**Draft.** Each text is in a box of its own, ready to copy. `npm run check` counts the letters, so a text that is too long fails there.

- `[SCHOOL TO FILL IN: …]` is a detail that only the school has. Do not submit with one of these left.
- The texts say only what the app does today. Texting is not in them, because it is switched off.
- **Two sentences are true only once messages are switched on** in the school's own database: those that begin with "If you turn on notifications". Without that, take them out.

## Apple

Limits: [app information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information), [the version's page](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/), read on January 1, 2027. An unlisted app has the same page, and people see it through the link.

**Name** (30 letters at most)

```text apple-name 30
Salaam ControlPad
```

**Subtitle** (30 letters at most)

```text apple-subtitle 30
Lessons, attendance and grades
```

**Promotional text** (170 letters at most, and the only text that can change without a new version)

```text apple-promotional 170
For parents and staff of Salaam Institute. Read the day's Quran lessons, attendance and school grades. The school adds you first, so please ask the office for access.
```

**Description** (4,000 letters at most, without formatting)

```text apple-description 4000
ControlPad is the app of Salaam Institute, an Islamic school in Springfield, Massachusetts. It is only for the parents and staff of the school.

You need an account from the school. The office adds you with your email address, and you sign in with a code that is sent to it. You cannot make an account in the app.

FOR PARENTS
• The day's record: what your child recited, how it went, the teacher's notes and what is next
• Earlier days, a week at a time
• Progress: which juz are finished, tests, and the lines learned each week
• School grades
• Report an absence, and see what the school decided
• Announcements from the school
• If you turn on notifications: a message with the day's record, when your child is marked absent, and when there is an announcement

FOR TEACHERS
• One student at a time, with large buttons
• Sabaq, sabaq para, dhor and juz tests, each with a result of Good, Mistakes or Fail
• Attendance for the whole class
• School grades, and each student's earlier lessons

FOR ADMINS
• Today on one screen: who is away, and what is still to be entered
• Which students may need help
• Students, classes, teachers, parents, schedules and school breaks

PRIVACY
Parents see only their own children. Teachers see only the students of their classes. There are no ads, and the app does not track you. You can delete your account in the app.

The names in the pictures are made up.

Questions? Write to [SCHOOL TO FILL IN: email address on the school's own domain].
```

**Keywords** (100 bytes at most, with commas and no spaces. Apple asks for them, though nobody can find an unlisted app by searching.)

```text apple-keywords 100
quran,hifz,sabaq,dhor,school,parents,teachers,lessons,attendance,grades,madrasa
```

| Field | Answer |
|---|---|
| Category | Education. No second one, and not "Made for Kids". |
| Age rating | The questionnaire below |
| Price | Free, no purchases |
| Countries | United States. [SCHOOL TO FILL IN: any other country that a family's store account is from] |
| Support address | [SCHOOL TO FILL IN: a page on the school's website with its email address and phone number]. Apple wants real contact details on it. |
| Marketing address | Leave empty |
| Privacy policy | [SCHOOL TO FILL IN: web address of the published privacy policy] |
| Copyright | 2027 [SCHOOL TO FILL IN: who owns the app, decision 7 in the README] |
| Version | 1.0.0. "What's new" is not asked for with the first version. |
| Content rights | The app shows content of others: surah names and numbers of ayahs. Yes, we may: quran-json is under CC BY-SA 4.0, and the account screen names both sources. No Quran text is shown. |
| Encryption | Only the phone's own secure connections (HTTPS). Apple then asks for no documents in most cases, but the answer is the school's statement. See [first-release.md](first-release.md). |
| Release | By hand, so that the school chooses the day |

**Age rating questionnaire.** Every answer is **None** or **No**, which gives **4+**, the lowest. That is about what the app shows, not whom it is for. The ones that need a thought ([definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)):

| Question | Answer | Why |
|---|---|---|
| User-generated content | No | It means that what people write is spread widely. A teacher's note goes to one child's parents, and announcements come from the school. |
| Messaging and chat | No | Nobody can write to anybody. A reported absence goes to the school, and nobody answers in words. |
| Social media | No | |
| Contests | No | There are no rankings. |
| Medical or treatment information | None | |
| Parental controls, age assurance | No | |
| Web access | No | Two links in the credits open the phone's own browser. |

## Google

Limits: [the store listing](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en), [pictures](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en), read on January 1, 2027.

**App name** (30 letters at most)

```text google-name 30
Salaam ControlPad
```

**Short description** (80 letters at most)

```text google-short 80
For parents and staff of Salaam Institute: lessons, attendance and grades.
```

**Full description** (4,000 letters at most)

```text google-full 4000
This app is only for the parents and staff of Salaam Institute, an Islamic school in Springfield, Massachusetts.

You need an account from the school. The office adds you with your email address, and you sign in with a code that is sent to it. You cannot make an account in the app.

For parents
• The day's record: what your child recited, how it went, the teacher's notes and what is next
• Earlier days, a week at a time
• Progress: which juz are finished, tests, and the lines learned each week
• School grades
• Report an absence, and see what the school decided
• Announcements from the school
• If you turn on notifications: a message with the day's record, when your child is marked absent, and when there is an announcement

For teachers
• One student at a time, with large buttons
• Sabaq, sabaq para, dhor and juz tests, each with a result of Good, Mistakes or Fail
• Attendance for the whole class
• School grades, and each student's earlier lessons

For admins
• Today on one screen: who is away, and what is still to be entered
• Which students may need help
• Students, classes, teachers, parents, schedules and school breaks

Privacy
Parents see only their own children. Teachers see only the students of their classes. There are no ads, and the app does not track you. You can delete your account in the app, or ask the school.

The names in the pictures are made up.

Questions? Write to [SCHOOL TO FILL IN: email address on the school's own domain].
```

| Field | Answer |
|---|---|
| App or game, free or paid | App, free |
| Category | Education |
| Countries | United States. [SCHOOL TO FILL IN: any other country that a family's store account is from] |
| Email (required, and everyone can see it) | [SCHOOL TO FILL IN: email address on the school's own domain] |
| Phone and website | [SCHOOL TO FILL IN: both, the school's and nobody's own] |
| Privacy policy | [SCHOOL TO FILL IN: web address of the published privacy policy] |
| Ads | No |
| Sign-in details | Yes, all of the app needs a login: [reviewers.md](reviewers.md) |
| Target age | **18 and over, and nothing else.** Leave "Restrict Minor Access" off: it blocks everyone whom Google takes for a minor, and it can be wrong about a parent. |
| Content rating | The same answers as for Apple. Choose the category for apps that are no game, no social network and no store. We expect the lowest rating. |
| News, health, finance, government | No to each, if the form asks |

## The pictures

They show the app itself, with the made-up school. Everyone in it is called "Example", and the last line of both descriptions says that the names are made up. They were taken on test phones on January 1, 2027, from commit `590b975` with the repair of the daily record (pull request 66), and are in the project's files under `controlpad-store`, not in this repository.

In this order, in both stores. Parents come first, because most people who open the page are parents. Google also asks for a description of each picture, for people who cannot see it (140 letters at most).

| | File | Who | Description |
|---|---|---|---|
| 1 | `1-parent-record` | Parent | The day's record of one student: what was recited, each with a result, and the teacher's note |
| 2 | `2-parent-progress` | Parent | Progress: thirty beads for the parts of the Quran, with the finished ones filled in |
| 3 | `3-parent-grades` | Parent | School grades in each subject, with the latest grade and the ones before it |
| 4 | `4-teacher-class` | Teacher | Today's class: each student with three beads for the parts of the lesson |
| 5 | `5-teacher-lesson` | Teacher | Recording a lesson: numbered beads for the ayahs, and three large buttons for the result |
| 6 | `6-teacher-attendance` | Teacher | Attendance: a list of students marked present, late or absent |
| 7 | `7-admin-summary` | Admin | Summary for admins: reported absences, and what is still to be entered today |
| 8 | `8-admin-manage` | Admin | Manage: students, people, classes, breaks, schedules, announcements and the school |

**Take them again** if a screen changes before the release. Apple turns down pictures that do not match the app. Both stores take at most what is here: ten for each size at Apple, eight at Google.

| Store | What it asks for | What is there |
|---|---|---|
| Apple | At least one for an iPhone "with Dynamic Island (medium display)": 1206 × 2622 | Eight, in the folder `iphone-6.3` |
| | The large size is no longer required, but otherwise Apple stretches the medium one: 1320 × 2868 | Eight, in `iphone-6.9` |
| | iPad: only if the app is made for it | None. The app is made for iPhones only: `app.json` does not ask for iPad. It still opens on an iPad, in a smaller window, and a reviewer may try that. |
| | iPhone Duo: from April 2027, for apps that are built with the iOS 27.1 tools or later ([source](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)) | None. Needed if the release is after that, and the app has not been looked at on that phone. |
| Google | Two to eight for phones. It recommends 9:16: 1080 × 1920 | Eight, in `android` |
| | App icon, 512 × 512 | `google-icon.png` |
| | Feature graphic, 1024 × 500, without transparency | `google-feature-graphic.png` |
| | Tablets: at least four if the school wants to show them | None |
