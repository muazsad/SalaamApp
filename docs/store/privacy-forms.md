# Answers for the privacy forms

**Draft, for the school and a lawyer to confirm.** Whoever sends these forms states that they are true. That is the school, not a developer.

They follow the code of January 1, 2027, with texting in it, switched off. They also follow [what-is-stored.md](../paperwork/what-is-stored.md) and the draft of the [privacy policy](../paperwork/privacy-policy.md). **The forms, the policy and the app have to say the same.** So when one changes, change all three. `npm run check` fails when a table that holds something about a person is not named on this page.

The descriptions of both forms were read on January 1, 2027: [Apple](https://developer.apple.com/app-store/app-privacy-details/), [Google](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en). "Collected" means the same in both for us: it leaves the phone and is kept.

## The same answer everywhere

| Question | Answer | Where it comes from |
|---|---|---|
| Is anything used to track people, or for ads? | **No** | There is no ad, analytics or crash package in `package.json`. |
| Is it linked to the person? | **Yes, all of it** | Every row belongs to a login or a student. |
| What is it for? | **App functionality** (Apple). Google splits this further: see its table. | |
| Is it shared with others? (Google) | **No** | The companies that handle it work for the school, and Google does not count such a "service provider". That is true once the agreements with them say so (`docs/paperwork/README.md`, decision 3). |
| Is it encrypted on the way? (Google) | **Yes** | The app reaches a hosted database over HTTPS only (`src/lib/supabase.ts`). |
| Can people ask for deletion? (Google) | **Yes**, with the address of the deletion page | Account, "Delete my account", and [delete-account.md](../paperwork/delete-account.md). That page says what stays, such as a number that replied STOP. |
| Can people make an account in the app? (Google) | **No.** The school makes them. | Section 2 of the spec |

## What is collected

| What | Tables | Apple | Google | Must people give it? |
|---|---|---|---|---|
| Names of parents, staff and students | `profiles`, `staff`, `students` | Name | Name | Yes |
| Email | `profiles`, and the sign-in | Email Address | Email address | Yes, to sign in |
| Phone number of a parent, entered by the school. With it: who agreed to texts, and which numbers replied STOP. | `profiles`, `text_agreements`, `text_stops` | Phone Number | Phone number | No |
| The number that stands for an account, and what it is linked to | `profiles`, `guardians`, `class_teachers` | User ID | User IDs | Yes |
| Attendance, lessons, results, notes, counts of mistakes, what is next, set-up, finished juz, and when a student came and left | `attendance`, `recitations`, `recitation_mistakes`, `next_portions`, `student_setup`, `finished_juz`, `times_away`, `earlier_days` | Other User Content | Other user-generated content | Yes, staff enter it |
| School grades | `course_students`, `grades` | Other User Content | Other user-generated content | Yes, staff enter it |
| An absence that a parent reports, with the reason | `absence_reports` | Other User Content. **Health: see below.** | Other user-generated content. **Health: see below.** | No |
| Announcements, the school's messages to a parent, and which texts went out | `announcements`, `messages`, `texts` | Other User Content | Other user-generated content | Yes |
| That the lessons are Quran lessons at an Islamic school | `recitations` and the others about lessons | **Sensitive Info: see below** | **Political or religious beliefs: see below** | Yes |
| The phone's address for notifications, and whether one arrived. Expo also gets a number for the app on that phone. | `push_tokens`, `push_tickets` | Device ID | Device or other IDs | No. Only if notifications are turned on. |
| Which announcements were marked as read, and when someone signed in | `announcement_reads`, and Supabase's list of sign-ins | Product Interaction | App interactions | Yes |
| Internet address and kind of phone, in the list of sign-ins and in the technical records | Supabase, outside our tables | Other Diagnostic Data | Diagnostics | Yes |

**About the last row.** Both stores say to name an internet address by what it is used for. Here that is to keep accounts safe and to find faults. Nobody works out from it where somebody is, so it is not a location.

**Google's purposes:** "App functionality" for every row. Also "Account management" for names, emails, phone numbers and account numbers, "Fraud prevention, security and compliance" for sign-ins and internet addresses, and "Developer communications" for the phone's address, because announcements are news from the school. None of it is handled only for a moment ("ephemerally").

## What is not collected

Answer **No** to everything else: location, home address, photos, videos, sound, contacts, calendar, files, payments, browsing, searches, ads, fitness and other people's messages. The search boxes in the app look through a list that is on the phone already, and nothing of it is sent.

The app's only question to the phone is whether it may show notifications (`src/features/messages/phone.ts`).

**What the Android app may do, as a build of this code says.** Internet, notifications, vibration, and waking the phone for a notification. No location, camera, microphone or contacts, and **no advertising ID**, so the answer to Google's question about that is No. Two are there without being used: drawing over other apps, and reading and writing old storage. They come from Expo's template. Take them out before the first store build, because Google shows them to people ([first-release.md](first-release.md), change 7). The many small ones for "badges" come with the package for notifications.

**What the iPhone app says about itself.** Its own privacy file names no data and no tracking. That file is about the code in the app. The answers on this page are given in App Store Connect.

## Two questions for the lawyer

**1. Does the app collect religious information? Suggestion: yes, in both forms.** Nobody is asked about religion. But a record of Quran lessons at an Islamic school shows it, and our own policy says so. Apple's "Sensitive Info" includes "religious or philosophical beliefs". If the forms said no, they and the policy would tell parents two things. What it costs: the store's page shows one more line, and a reviewer may ask. The answer is in [reviewers.md](reviewers.md).

**2. Does it collect health information? Suggestion: no, in both forms.** A parent writes a reason for an absence, and it can be an illness. But the app asks for "Reason" and not for health, and nobody sorts or counts the reasons. Apple says of such open fields: mark "Other User Content", and "You're not responsible for disclosing all possible data that users may manually enter". Google's words for its "Other user-generated content" are "notes or open-ended responses". The policy still asks parents to write only what the school needs to know. **If the app ever offers "ill" as a choice, the answer becomes yes.**

## What changes when something is switched on

| When | What changes |
|---|---|
| **Push messages** | The answers above already count them, because a store build asks for the phone's address as soon as somebody says yes. In a release without them, "Device ID" and "Device or other IDs" are No, and "Developer communications" goes. |
| **Texting** (section 23 of the spec, built and switched off) | **No new kind of data.** The answers above already count what texting keeps, because the school can record an agreement before texting is on. So the policy's sentence about agreements has to be published before the first one is recorded. The phone number gets a second use. Google: add "Developer communications" to the phone number. "SMS or MMS" stays No, because the app reads no texts on a phone. Both forms: Twilio has to be in the published policy first, and the agreement with it signed, or "not shared" is not true. If replies other than STOP, START and HELP are ever kept, "Emails or Text Messages" becomes Yes. |
| **The day's message without results** (decision 4 in the [README](README.md)) | Nothing in the forms |
| **Tuition or payments** | New answers under financial information. Not planned for this version. |
| **A package for crashes or statistics** | New answers, and the policy. Ask before adding one. |

Apple's answers can be changed at any time without a new version. So change them on the day, not with the next release.

## What we found while comparing

- **Expo gets one thing that the policy does not name:** a number for the app on that phone, together with the push token (`getExpoPushTokenAsync` in the package `expo-notifications`). Suggestion: add "and a number that stands for the app on your phone" to the line about Expo, Apple and Google, when the policy is next edited.
- The table in `docs/paperwork/checklist.md`, step 8, was an earlier version of this page. It leaves out the last two rows above.
