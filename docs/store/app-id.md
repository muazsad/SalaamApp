# The permanent app ID

**It can never change after the first release.** So it is the one choice to get right before the first store build. Everything else, such as the name, the icon and the text, can change at any time.

## What it is

Each app in a store has an ID that people hardly ever see, written like a web address backwards: `org.yourschool.controlpad`. The phone and the stores know the app by it. Apple calls it the bundle ID and Google the package name.

- **Apple:** it is fixed as soon as one build has been uploaded, also a test build ([source](https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleidentifier)).
- **Google:** "Package names for app files are unique and permanent". One cannot be deleted or used again ([source](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en)).

With another ID it would be another app: everyone installs it again, and the old one gets no more updates.

## What it should rest on

**A web address that the school owns and means to keep.** Nobody else uses that address, so nobody else has a reason to use the ID. The school needs the address anyway: for its email, for the privacy policy, and because Apple asks an organization for a website of its own (`docs/paperwork/checklist.md`, step 2).

Neither store's page that we read says that it checks who owns the address. So this is about order and not about permission. But an address that belongs to someone else can lead to a dispute over a name that cannot be changed.

## What may be in it

| | Apple | Google | Good for both |
|---|---|---|---|
| Letters and digits | Yes, and capitals do not count | Yes | Small letters and digits |
| Hyphen `-` | Yes | **No** | No |
| Underscore `_` | **No** | Yes | No |
| Parts between the periods | | Two or more, and each begins with a letter | The same |

Sources: [Apple](https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleidentifier), [Google](https://developer.android.com/build/configure-app-module). So if the school's address has a hyphen, leave the hyphen out. If a part of it begins with a digit, put a letter in front.

## The choices

`yourschool.org` stands for the school's real address. We know of none, and did not make one up.

| | The ID | For | Against |
|---|---|---|---|
| **1. Our pick** | `org.yourschool.controlpad` | It is the school's. It says what the app is, and leaves room for a second app later. | The school needs its web address first. If the app is renamed one day, the ID keeps the old word, which nobody sees. |
| **2** | `org.yourschool.app` | The same, and it stays right under any name | Says less, and a second app would need another word |
| **3** | One that rests on an address of Muaz's, such as `com.hisbusiness.controlpad` | Possible today | The school's app would carry somebody else's business for good, also if another person looks after it one day |

**Our pick is the first.** Without an address of the school's own, wait. Nothing needs the ID before the first build for a store or for TestFlight, and the school needs the address for that as well. The pilot can begin in a browser.

**Use the same ID in both stores.** They may differ, but then every later step has two names.

**Never** `com.example`: it stands for "nobody" and is the placeholder that is in the app now.

## Where the placeholder is

Found with `git grep com.example.controlpad` on January 1, 2027. Nothing was changed, because that waits for the decision.

| File | Line | What to do |
|---|---|---|
| `app.json` | 11, `ios.bundleIdentifier` | Put in the real one |
| `app.json` | 14, `android.package` | Put in the same one |
| `README.md` | 182 | Take the sentence out |
| `CLAUDE.md` | 109 | Say that the ID is set and never changes |

Row A9 in section 1 of the spec and one line in `docs/paperwork/checklist.md` speak of the choice without the placeholder.

**What goes by the ID,** and is made after it is set: the app in the school's Expo project, Apple's key for notifications and Google's file for them, and the app's page in each store. `scheme` and `slug` in `app.json` are something else and can stay.
