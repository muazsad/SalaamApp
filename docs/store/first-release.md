# From today to the first release

Written on January 1, 2027. In order, but lines with the same letter can run side by side. What the stores and others say about time was read on their own pages on that day or the day before. "Not stated" means that the page gives no time.

**The slowest parts are the school's,** and none of them waits for the app: the web address, the D-U-N-S number and the lawyer. Plan for about six weeks before the store accounts can be opened at all.

## The school

Somebody who may sign for the school does these. Nobody building the app can agree to terms, sign or pay for it. The details of steps A to C and F are in [docs/paperwork/checklist.md](../paperwork/checklist.md).

| | Step | Costs | Takes |
|---|---|---|---|
| A | **Ask for the D-U-N-S number.** Look first whether the school has one. | Free | The pages disagree: 5 to 30 business days |
| A | **Get a web address, a simple website and an email on it.** Apple, Google and Twilio all look at it, and the app ID rests on it. | Depends on the provider | Up to the school |
| A | **Ask a lawyer** the questions in `docs/paperwork/README.md` and the two in [privacy-forms.md](privacy-forms.md). | The lawyer's price | Up to the lawyer |
| B | **Decide with Muaz:** the app ID, the kind of release, the name in the stores, who owns the app ([README](README.md)) | Free | |
| C | **Approve and publish** the privacy policy and the deletion page on the school's website | Free | After the lawyer |
| D | **Set up the real database,** with Muaz: `README.md`, "Set up the production project", and the pilot kit in `docs/pilot` | $25 a month | A day |
| E | **The pilot:** one class, two weeks, beside the paper book (section 9 of the spec). It can begin in a browser, before any store account is there. | Free | Two weeks |
| F | **Apple Developer account,** in the school's name. Ask for the fee waiver **while enrolling**, because Apple does not refund. | $99 a year, or nothing with the waiver | Not stated |
| F | **Google Play account** as an organization | $25 once | Not stated |
| G | **Add Muaz to both accounts,** as someone who can prepare a release | Free | Minutes |
| H | **Read and confirm** the privacy forms, the age rating, the encryption question and the listing. These are statements by the school. | Free | An hour or two |
| I | **Say yes to the release,** and send parents the link, through "Share invitation" in the app | Free | |

## Muaz

| | Step | Costs | Takes |
|---|---|---|---|
| A | **Go through the three flows by hand** on one iPhone and one Android phone (section 10 of the spec). Nobody has seen the icon and the opening screen on a real phone yet. Look at every screen there, and again before each release: GitHub's tests press through the app in a browser only. Taking the pictures for this kit showed a child's daily record that stopped after the first line on both kinds of phone, which no test had noticed. | Free | An hour |
| A | **Decide** how reviewers get in, and what the day's message says on a locked phone ([README](README.md), decisions 3 and 4) | $10 a month for the review school | |
| D | **Open an Expo account for the school,** best with the school's email. Agreeing to its terms is for him or the school. | Free: 15 iPhone and 15 Android builds a month ([source](https://expo.dev/pricing)) | Minutes |
| G | **First test builds** for TestFlight and a closed test at Google, after the app ID is set. The first TestFlight build for people outside the team goes through a review. | Free | A day |
| G | **Real notifications** tried on both phones, with himself as the parent | Free | An hour |
| H | **Fill in both stores' pages** from this folder, and take the pictures again if a screen has changed | Free | Half a day |
| I | **Submit to Apple** as a public app with the notes for the reviewers, and right after that **send the request for an unlisted app** ([source](https://developer.apple.com/support/unlisted-app-distribution/)) | Free | Apple: half of the submissions in less than 24 hours and 90% in less than 48 ([source](https://developer.apple.com/distribute/app-review/)). The unlisted request: not stated. |
| I | **Submit to Google,** in the United States, and wherever else a family is ([README](README.md)) | Free | "Up to seven days or longer in exceptional cases" ([source](https://support.google.com/googleplay/android-developer/answer/9859751?hl=en)) |
| J | **Release both on the same day,** by hand, once the unlisted link is there. Released before that, the app would be public for a while. | Free | |

## Changes to the app before that

Each in a pull request of its own, when its decision is made. Muaz says when.

| | Change | Waits for |
|---|---|---|
| 1 | The link to the privacy policy on the account screen, in place of "The school has not published it yet" | Step C of the school |
| 2 | The app ID in `app.json` ([app-id.md](app-id.md)) | Step B |
| 3 | The review school, and the password sign-in gone for everyone else (section 25 of the spec) | Muaz's yes |
| 4 | What the day's message says on a locked phone | Muaz's yes |
| 5 | The school's Expo project in `app.json`, the file `eas.json` that says how to build, and `EXPO_PUBLIC_APP_LINK` for the invitations | Steps D and I of Muaz |
| 6 | The answer about encryption in `app.json` (`ios.config.usesNonExemptEncryption`), so that Apple does not ask with each version | The school's answer in step H |
| 7 | Two things that Expo's template adds to the Android app and that it does not need: permissions to draw over other apps and to read old storage (`android.blockedPermissions`), and the copy of the app's data in the phone owner's Google backup (`android.allowBackup`). That copy can hold the sign-in and the address for notifications. | Nothing. Suggested before the first store build. |

**What it costs in all:** $25 once for Google, $99 a year for Apple unless it is waived, $25 a month for the real database, $10 a month for the review school, and what the web address and the lawyer cost. Texting is apart (section 23 of the spec).

**How long in all:** if the school starts on step A now, the store accounts can be opened in about six weeks. After that we expect one to three weeks to a release if nothing is turned down. That is our guess, and not a promise of the stores. The pilot fits into the wait.

## After the release

- Apple's account has to be renewed every year, and the fee waiver confirmed.
- New passwords for the reviewers with every version ([reviewers.md](reviewers.md)).
- When something new is stored, change the policy, the forms and the app together ([privacy-forms.md](privacy-forms.md)).
