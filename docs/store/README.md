# Store kit for Salaam Institute

**Drafts for the school to read and correct.** Nothing here was submitted, published or registered. No account was made and no terms were accepted. What Apple and Google ask was read on their own pages on January 1, 2027.

| File | What it is |
|---|---|
| [listing.md](listing.md) | The text for both stores, and which picture goes where |
| [privacy-forms.md](privacy-forms.md) | The answers for Apple's App Privacy and Google's Data safety, and where each one comes from |
| [reviewers.md](reviewers.md) | The notes for the reviewers, and how they get in |
| [app-id.md](app-id.md) | The permanent app ID: what it is, the choices and the pick |
| [first-release.md](first-release.md) | Every step from today to a first release, who does it, what it costs and how long it takes |

`docs/paperwork` holds the privacy policy, the deletion page and the sign-ups. Section 25 of `docs/SPEC.md` says how reviewers sign in. This repository is public: no passwords, EIN, letters or real names here.

## Which kind of release

| | Apple | Google |
|---|---|---|
| **For the first class (pilot)** | TestFlight. Up to 10,000 people, and each version works for 90 days ([source](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)). | A closed test. Nobody finds it by searching, and testers are added by email ([source](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en)). |
| **For everyone at the school** | **Unlisted.** In the App Store, but only with the link. | **Public, in the United States only,** if every family is there: see below. |

**Why unlisted on Apple's side.** Apple made it for apps that "aren't suited for public distribution": no search results, no charts, and everyone with the link can install it on their own phone ([source](https://developer.apple.com/support/unlisted-app-distribution/)). Parents only tap the link in the school's invitation. Three things to know:

- It is asked for, not chosen. The finished app is submitted as a public one, with a line in the review notes, and a request form goes out. Apple declines the request for a test version.
- The link is not a lock. Anyone who has it can install the app. The sign-in keeps people out.
- A public app can become unlisted later. Private and public cannot be swapped without a new app ([source](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/set-distribution-methods/)).

**Why public on Google's side.** No page of Google's that we found offers an unlisted app. So people can come across it. The first line of the listing says whom it is for, and a stranger gets no further than the sign-in.

**Why not private.** Both stores can also keep an app for one organization. Apple's private apps are handed out through Apple School Manager or Apple Business, by managing the phones or with a code for each person ([source](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/set-distribution-methods/)). Google's go to "users in your organization", through a console that manages them ([source](https://support.google.com/googleplay/android-developer/answer/9874937?hl=en)). Parents use their own phones and accounts, so both would be a lot of work for the school, and neither can be made public later without a new app.

**Only the United States, unless a family lives somewhere else.** [SCHOOL TO FILL IN: does every family and every teacher use a store account of the United States? If not, which other countries?] Someone with an account of a country that is not chosen cannot get the app. Other countries ask for more: the European Union for a trader statement, and some countries for licenses ([source](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information)).

## The rules that matter here

| Rule | What it means for ControlPad |
|---|---|
| **Account deletion.** Apple wants it inside an app in which people can make an account ([source](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion)), and Google also on a web page ([source](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)). | Here the school makes the accounts, so the rule may not hold. The app has it anyway, under Account, and the web page is drafted. |
| **Children's information.** An app that collects a child's details needs a privacy policy and has to follow the laws about children ([Apple, 5.1.4](https://developer.apple.com/app-store/review/guidelines/)). | The policy is drafted. Students have no login and enter nothing. Which laws hold is a question for the lawyer (`docs/paperwork/README.md`). |
| **Not an app for children.** Words such as "For Kids" belong to Apple's Kids category (guideline 2.3.8). Google may refuse an app for adults whose listing looks made for children ([source](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en)). | Choose 18 and over on Google Play, and no Kids category on Apple's side. The text says "parents and staff" and the pictures show no cartoons and no children. |
| **Age checks.** Some US states ask stores and apps to check ages. Apple lists Texas and California as in force, and Alabama, Utah and Louisiana as still to come. Massachusetts is not on its page ([source](https://developer.apple.com/support/age-assurance)). | Nothing is built for it. Ask the lawyer if a family lives in one of those states, and look again before the release. |
| **Who submits.** Apps that need sensitive information should come from the organization itself and not from a developer (guideline 5.1.1). | The accounts are the school's. Muaz is added to its team. |
| **Messages.** "Push Notifications […] should not be used to send sensitive personal or confidential information" (guideline 4.5.4). | **This one needs a decision.** See below. |
| **No unfinished parts.** Empty pages and placeholder text are turned down (guideline 2.1). | The account screen still says that the privacy policy is not published. That line has to become a link first. |
| **Android version.** New apps have to be made for Android 16, API level 36 ([source](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)). | It is: a build from this code says 36. |

## Decisions

Each with our suggestion. Nothing was built on them.

| # | Who | Decision | Suggestion |
|---|---|---|---|
| 1 | Muaz and the school | **The permanent app ID** | The school's own web address, turned around, with `.controlpad` at the end: [app-id.md](app-id.md) |
| 2 | Muaz and the school | **The kind of release** | Unlisted at Apple, public in the United States at Google |
| 3 | Muaz | **How reviewers get in** | A review school in a database of its own, $10 a month: section 25 of the spec. The cheaper way puts a password on the real database. |
| 4 | Muaz and the school | **What the day's message says on a locked phone.** Today it holds the child's name, each result and the teacher's notes. Apple's rule above can be read against that, and so can a lock screen. | Say only "Yusuf's record for Wednesday is ready", and show the rest in the app. It is a small change. Parents lose reading it without opening the app. |
| 5 | The school, with a lawyer | **Religion on the privacy forms** | Yes, because our own policy says that the records can show it: [privacy-forms.md](privacy-forms.md) |
| 6 | The school, with a lawyer | **Health on the privacy forms** | No. The reason for an absence is an open text, and both stores have another name for that. |
| 7 | Muaz and the school | **Who owns the app.** Apple shows a copyright line with the owner's name. | Write it down between Muaz and the school before the first submission |
| 8 | Muaz and the school | **The name in the stores** | "Salaam ControlPad". Under the icon it stays "ControlPad". Apple lets only one app have a name, and a plain "ControlPad" is more likely to be taken. We could not look that up. |

## What could not be checked

- **The forms themselves.** They only open with an account. Questions can be worded differently there, or be new. The answers are written for the public descriptions of the forms.
- **Google's pages** were read as copies, some from November and December 2026. Look once more before filling in anything.
- **Whether a name or an app ID is free.** The stores only say so to someone with an account.
- **How long Apple takes over an unlisted request.** Its page does not say.
