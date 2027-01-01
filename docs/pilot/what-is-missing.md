# What is missing for a real trial

**For Muaz and the school.** As the code stands on January 1, 2027.

## Start in the browser

**Suggested:** begin with one class in the browser, on the teacher's own phone. Everything a teacher needs works there, and nothing has to be bought but the database. Go on to the phone app when the trial has shown that the records are right, and when the slow papers are done.

**What a browser cannot do:** get messages. So during the trial nobody is told of an absence by the app, and parents get no daily record by message. They can read it on the site. **The school goes on calling about absences as it does today.**

| | In the browser | Phone app |
|---|---|---|
| Attendance, lessons, grades, summary | Yes | Yes |
| Parents read the day's record | Yes, when they open it | Yes |
| Messages: absence, daily record, announcements | **No** | Yes, once the list below is done |
| Cost to start | $25 a month for the database | The same, and $99 a year for Apple and $25 once for Google |
| What it waits for | The short list below | A D-U-N-S number, two store accounts and a review |

## Needed for the browser

| | What | Who | State |
|---|---|---|---|
| 1 | The real database, its sign-in and the website: [setup.md](setup.md) | Muaz | Written, not done. It starts the $25 a month. |
| 2 | An email account that sends the codes (step 4 there) | The school | Not chosen |
| 3 | Who sees real records, in writing. Whoever has the Supabase login sees all of them, and is the only one who can close the app at once. | The school and Muaz | Not decided |
| 4 | Parents know, and the privacy policy is agreed and can be read, **before the first parent signs in** | The school, and a lawyer | [A draft](../paperwork/README.md). The app says that it is not published yet. |
| 5 | A person to ask, with a phone number, on all four printed pages | The school | Open |
| 6 | One teacher tries the test site first, on the phone they will use. Nobody has used the browser version on a real phone for a whole lesson yet. | A teacher | Open |
| 7 | On the old website, stop recording Quran lessons and attendance for that class, and keep its texts off. Otherwise it reports those students as missing. | The school | On the first day |

**Who to let in when.** Suggested: week 1 only the teacher and an admin. From week 2 the parents of that class too, when point 4 is done.

**Not needed, but better before you begin:** sign-in codes of 8 digits in place of 6 (section 21 of the spec).

## Needed for phones as well

| | What | State |
|---|---|---|
| 1 | The app's permanent name for the stores, in place of `com.example.controlpad`. It can never be changed afterwards. | Not decided |
| 2 | The school's D-U-N-S number, then Apple ($99 a year) and Google ($25 once): [checklist](../paperwork/checklist.md) | Not started. The longest wait. |
| 3 | An Expo project in the school's name. Without one the app says "This version of the app cannot get them." | None. There is no `eas.json` either, the file that says how to build. |
| 4 | The push keys of Apple and Google, and the three keys of the sender | After 2 and 3 |
| 5 | A build on a real iPhone and a real Android phone, and the three test flows by hand on both. Real push messages have never been tried. | After 3 |
| 6 | The privacy policy, the texting terms and the deletion page on the school's website | Drafts |
| 7 | Expo Go on iPhone is about to move to the next version. It does not matter for a build of your own, only for trying the app without one. | Watched |

Texts to parents without the app are built, and switched off. They need the school's own number and its registration, about three weeks, and neither the stores nor the phone app: [the steps](setup.md#later-texts).

## What was missing and is there now

- **A website for the real database.** There was only a way to make the test site.
- **The records on paper.** The app shows one student and one week at a time. `npm run records` prints a class for any days.
- **A way to close the app for everyone at once.**
