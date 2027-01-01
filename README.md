# ControlPad app

A phone app for a Quran school. Teachers record each recitation in a few taps, and parents read the day's record. What it does and why is in [docs/SPEC.md](docs/SPEC.md). The rules for the code are in [CLAUDE.md](CLAUDE.md).

## Set up

You need Node 22.13 or later. The local database also needs Docker.

```sh
npm ci
```

## Open it on a phone

Put the phone on the same Wi-Fi as the computer, install Expo Go from the phone's app store, and open Docker Desktop on the computer. On an iPhone, Expo Go only opens the app when the computer and the phone are signed in to the same free Expo account. On the computer, that is:

```sh
npx expo login
```

On the iPhone, tap the account icon at the top right of Expo Go. Then one command starts the local database and the app:

```sh
npm run phone
```

The first time, it downloads the database for a few minutes. Scan the code it prints with the Camera app on an iPhone, or from inside Expo Go on Android. It also prints the made-up emails to sign in with, and the address of the test inbox where the codes arrive. If the iPhone asks whether Expo Go may find devices on the local network, allow it.

Expo Go must support the app's Expo SDK, which is 58. An iPhone can only have the newest Expo Go, so once the App Store moves to SDK 59 the app has to be upgraded to open there. Android can install an older Expo Go from [expo.dev/go](https://expo.dev/go).

## Connect the app to the local database

`npm run phone` does this by itself. To run the app another way, such as `npx expo start --web`, start the database and write its address into `.env.local`, which git ignores. Both values are public.

```sh
npx supabase start && npx supabase status -o env --override-name api.url=EXPO_PUBLIC_SUPABASE_URL --override-name auth.publishable_key=EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY | grep EXPO_PUBLIC > .env.local
```

## Try the lesson screens

Sign in as `kareem@example.com`. Record shows Class 1. What you save there is in the local database, and Yusuf's parent, `parent01@example.com`, sees it at once. Turning on flight mode before Save shows what a teacher sees when a lesson could not be saved. A student who is "Not set up yet" asks for the set-up first.

## Try the messages

Expo Go cannot get push messages, so nothing pops up on the phone. `npm run phone` starts a stand-in for Expo's push service instead, and prints the address of a page where the messages arrive. The rest is real: the schedule in the database, the sender, and the times. Nothing leaves your computer.

1. Sign in as `parent01@example.com` and choose "Turn on messages".
2. Open http://localhost:8081 in the computer's browser. Sign in as `admin@example.com` there and turn on messages too.
3. As the admin, set the wait under Manage, School to 2 minutes. Then mark Yusuf absent: Record, Take attendance.
4. Within three minutes the page shows both messages. "Open it in the app" opens the day that a tap on the message would open.

The daily record goes out at 5:00 pm on a school day, for students with a lesson recorded that day.

## The test site

<https://controlpad-test.vercel.app> is the app in a browser, with a made-up school that starts again every night. Anyone can try it as a teacher, a parent or an admin. It is published from the branch `next`. [supabase/test-site](supabase/test-site/README.md) explains how it works and how to change it.

## Check the code

```sh
npm run check
```

This runs types, lint and tests. GitHub runs the same on every pull request.

## The web pages

The privacy policy, the texting terms and the page on deleting an account are drafts in [docs/paperwork](docs/paperwork/README.md). Nothing is published. To read them as web pages, run this and open the files it names in a browser:

```sh
npm run pages
```

## Start the local database

```sh
npx supabase start
```

It comes with a made-up school: two classes, 25 students, three staff and their parents. Everyone has lessons up to the last school day but Aisha and Noor, who are new. Sign in as `parent01@example.com` to read two of them, or as `kareem@example.com` to record a class of 15. The list of logins is at the top of `supabase/seed.sql`. To go back to that school after trying things out:

```sh
npx supabase db reset
```

## Test the database

```sh
npm run db:test
```

```sh
npm run auth:test
```

```sh
npm run parent:test
```

```sh
npm run staff:test
```

```sh
npm run lessons:test
```

```sh
npm run people:test
```

```sh
npm run grades:test
```

```sh
npm run messages:test
```

```sh
npm run texts:test
```

```sh
npm run access:test
```

```sh
npm run speed:test
```

The first needs only the local database. The others also need the services that `npx supabase start` starts, and the made-up school. The tests in `supabase/tests` cover every database check in section 10 of the spec, including what a parent must never see. The checks in `supabase/checks` ask for codes, sign in with them, and make sure that nobody can make their own account. `parent:test` signs in as each kind of parent, loads everything the parent screens can ask for, and looks through what the server really sent for a mistake count or another family's child. `staff:test` does the same for the students list, the student page and attendance, looks for students of another class, and tries to save as people who may not. `lessons:test` saves, corrects and deletes lessons as a teacher, loses the connection before and after a save, and reads the result as a parent. `people:test` sets up a class with a teacher, students and parents as an admin, signs in as them, and tries every change as people who are not an admin. `grades:test` does for school grades what `lessons:test` does for lessons. `messages:test` runs the sender with the clock moved, on the days the clocks change too, and against a push service that is slow, broken or half working. It looks through every message for a mistake count or another family's child. `texts:test` does the same for texts, with a stand-in for Twilio, and proves that nothing leaves while texting is switched off. `access:test` tries every table and every function as another parent, another teacher, someone made inactive, unlinked or removed, someone whose session has ended and a visitor, and compares the whole database before and after. `messages:test` uses the same port as the page of `npm run phone`, so stop that first. `pilot:test` tries the commands of docs/pilot. `speed:test` adds a made-up school with a class of 60 and a whole year, and checks how much work each screen gives the database. Run it last, because the others expect the small school: `npx supabase db reset` goes back to it. GitHub runs all of them on every pull request.

## Test the whole app

```sh
npm run app:test
```

Three flows press through the app like a person: a teacher records a sabaq, a parent reads it without the mistake count, and a teacher marks a student absent and then corrects it. They are in `.maestro`, and section 10 of the spec says what they cover. They need Chrome, the local database (`npx supabase start`) and [Maestro](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli), which is free and needs Java 17 or later but no account. `.github/workflows/whole-app.yml` names the version that GitHub uses.

The command builds the web version of the app and **starts the local database again**, so what you tried out there is gone. Every day is a school day in it. `npx supabase db reset` brings the usual made-up school back. Anything after `--` goes to Maestro: with `npm run app:test -- --test-output-dir out`, a flow that fails leaves a picture of the screen in `out`.

## Set up the production project

**[docs/pilot/setup.md](docs/pilot/setup.md) has every step in order,** for a first trial in the browser. This section is the short version, with what messages to phones need as well.

This is for the school's own database, with real people in it. The test site (section 7 of the spec) is set up in another way: it holds made-up data only, and `send-messages`, `send-texts` and `text-replies` are never deployed or scheduled there.

Production needs the same sign-in settings as `supabase/config.jsonc`, in the Supabase dashboard under Authentication:

- Turn off "Allow new users to sign up".
- Put `supabase/templates/code.html` in both the "Magic link" and the "Confirm sign up" email templates.
- Connect an email service (SMTP). The built-in one sends two emails an hour.
- Turn off what the app does not use: under Realtime, "Allow public access". Make no storage buckets.

Send the Edge Functions to it.

```sh
npx supabase functions deploy manage-people delete-my-account send-messages
```

Messages need three things more. Until all are there, nothing is sent:

- Tell the sender to use Expo's push service. Never do this for the local stack, which refuses it.

  ```sh
  npx supabase secrets set PUSH_SERVICE_URL=https://exp.host
  ```

- Turn on enhanced push security in the Expo account. Make an access token there, and save it as the secret `EXPO_ACCESS_TOKEN` in the Supabase dashboard, under Edge Functions.
- Make a secret key named `cron` in the dashboard, under API Keys. Then save the project's address (`https://….supabase.co`) and that key in Vault, under the names `project_url` and `cron_key`. The schedule in the database starts by itself once both are there. If `send-messages: clean_up: late` shows up in the function's log later on, old messages are not being deleted any more: look at the job `forget-old-messages` under Integrations, Cron.

The app on a phone also needs a development or store build with the school's own Expo project (`eas init` writes its id into `app.json`), and the push keys of Apple and Google, which `eas credentials` sets up.

Texting stays switched off. `send-texts` and `text-replies` are not in the command above, and [docs/pilot/setup.md](docs/pilot/setup.md#later-texts) has every step for the day on which the school wants them.

Then make the first admin. Put `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in a file called `.env.admin.local`, which git ignores, and delete the file afterwards.

```sh
node --env-file=.env.admin.local scripts/create-first-admin.mjs --email EMAIL --name "FULL NAME" --display-name "WHAT PARENTS SEE" --school "SCHOOL NAME"
```

It stops if the school already has an admin, and leaves no half-made login behind if something fails.

## Before the first store build

Set `EXPO_PUBLIC_APP_LINK` to the address where people get the app. It goes into the invitations that an admin shares. Without it, they say that the school will tell people where to get the app.

Replace `com.example.controlpad` in `app.json`. It is a placeholder, and the real one is permanent once the app is in a store.
