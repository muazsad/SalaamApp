# Notes for the reviewers

Apple and Google look at the app before anyone can install it. They have to get in, and they have to understand why a stranger cannot.

- **Apple** wants "an active demo account" that does not expire ([guideline 2.1](https://developer.apple.com/app-store/review/guidelines/), [review information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)).
- **Google** wants sign-in details that are "accessible at all times, reusable, and valid regardless of user location", and that need no one-time code ([source](https://support.google.com/googleplay/android-developer/answer/15748846?hl=en)).

Our sign-in is a code by email, which a reviewer cannot read. So reviewers need a password.

## How they get in: the plan

**Nothing is built yet.** Section 25 of the spec has the whole plan, and it waits for Muaz's yes. In short:

- **A review school in a database of its own**, with made-up people only. It is not the school's database and not the test site.
- **The app goes there only for emails that end in `@review.example.com`.** Nobody can own such an address. Everyone else signs in with a code, as now, and for them the password disappears.
- **Six logins:** a teacher, a parent and an admin for each store, each with a long password of its own. So no two people share one, and one store's can be closed without the other's.
- **The passwords are in two places only:** the school's password manager and the store's own form. Never in this repository, a chat or an email. They change with every version that is submitted.

**What stays open, and why that is all right.** Google looks at apps again without saying when, so its logins have to work at all times. What they open is a made-up school that starts again every night. There is no way from there to a real name.

## The text for Apple

For "Notes", 4,000 bytes at most. Apple's fields "Username" and "Password" take the teacher's login. The other two go into the notes, by hand, when it is submitted.

```text apple-notes 4000
WHAT THE APP IS
ControlPad is the private app of Salaam Institute, one Islamic school in Springfield, Massachusetts, with a few teachers. Teachers record each student's Quran lessons, attendance and school grades. Parents read their own child's record and can report an absence. It is for adults: parents and staff. Students have no login.

UNLISTED DISTRIBUTION
This app is intended for unlisted distribution. Its audience is the parents and staff of one school, who get the link from the school. We are sending the request form for an unlisted app as well.

WHY THERE IS NO SIGN-UP
The school's office adds every parent and teacher. The app holds children's school records, so nobody can make an account alone. People sign in with a code that is sent to the email address the school has for them.

HOW TO SIGN IN
You do not need a code. Type one of the emails below on the first screen, press "Send me a code", and the app asks for a password instead. These logins open a separate made-up school, which the app shows on every screen. Nothing you do there reaches a real person, and it starts again every night.
1. Teacher: in the sign-in fields of this form
2. Parent: [TO FILL IN ON SUBMITTING: email and password]
3. Admin: [TO FILL IN ON SUBMITTING: email and password]

WHAT TO TRY
Teacher: open a student in the list, tap the last ayah, choose a result and press Save. "Take attendance" is at the top of the list.
Parent: the day's record opens first. Progress and Grades are at the bottom. "Report an absence" is under the record.
Admin: Summary shows today's problems. Manage is where the school adds students, classes and people.

WORDS
Sabaq is a new lesson, sabaq para is recent revision, and dhor is older revision. A juz is one of the 30 parts of the Quran. The app shows no Quran text.

NOTIFICATIONS
The app asks once whether it may show notifications, and works fully without them. Parents hear about the day's record, an absence and new announcements. Nothing is sent from the made-up school, so you will not get one.

ACCOUNT DELETION
Account, then "Delete my account". It is done at once. In the made-up school the login comes back within an hour. Students' school records belong to the school and stay, and the app says so before you confirm.

DATA
Names, contact details, attendance, lesson records, grades, and what a parent writes about an absence. We list religious information on the privacy label because the lessons are Quran lessons. Nobody is asked about their religion. There are no ads, no tracking and no purchases.

CONTACT
[SCHOOL TO FILL IN: name, email and phone number of someone who can answer quickly]
```

Two sentences depend on decisions: the one about religion on [privacy-forms.md](privacy-forms.md), and the one about what parents hear on decision 4 in the [README](README.md).

## The text for Google

For "Sign-in details" (also called app access). We could not see how long it may be, so this one is short. Choose that all of the app needs a login, and add one entry for each of the three.

```text google-access 1000
This app is for the parents and staff of one school, Salaam Institute. The school adds every person, so there is no sign-up.
You do not need a code. On the first screen, type the email of this entry and press "Send me a code". The app then asks for the password of this entry.
These logins always work, from every country. They open a separate made-up school that starts again every night. Nothing you do there reaches a real person.
Teacher: records lessons and attendance. Parent: reads a child's record and reports an absence. Admin: sees today's problems and manages the school.
Everything in the app opens with one of the three. To delete an account: Account, then "Delete my account". The login comes back within an hour.
```

## Questions they may ask, with answers

| Question | Answer |
|---|---|
| Why is this in the store, if it is for one school? | Parents use their own phones, and the school does not manage them. An unlisted app is Apple's way for that. |
| Does it collect data from children? | No child uses it. Staff and parents enter the records. The policy has a part called "Children". |
| Why does the app show Sensitive Info? | The lessons are Quran lessons, so a record can show a family's religion. It is used for the lessons only. |
| Where is the policy in the app? | Account, "Privacy policy". **Not there yet:** the account screen says that it is not published. |
| What stays after someone deletes the account? | The students' school records, without the person's name. It is on the deletion page. |
| Is there content from others? | Surah names and numbers of ayahs, from the two sources under Account, "Credits" |

## Before each submission

- [ ] New passwords for the store that is next. At Google, put the new ones into the form first and change them right after, because Google may look at any moment.
- [ ] Sign in with all three logins, on a phone that has never had the app.
- [ ] Look whether the review school started again last night, and whether its day looks like a school day.
- [ ] Read the notes once more against the app.
- [ ] No gap in square brackets is left, in the notes or the listing.
