# ControlPad app

One phone app for Salaam Institute: teachers record recitations, parents read them. `docs/SPEC.md` is the source of truth. `docs/HANDOFF.md` describes the old website, and the spec wins where they disagree.

## Rules for the code

Copied from section 8 of the spec. Change them there first, then here.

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

## Where things are

- `next` is where finished work comes together, and the test site is published from it. `main` is what Muaz has accepted.
- The old website is a different system that a real school uses: the repository `muazsad/ControlPad`, the Vercel project `control-pad` and the Supabase project named `ControlPad`. Never read from them, change them or deploy to them.

## Commands

- `npm run check`: types, lint and tests. GitHub runs the same on every pull request.
- `npm run phone`: starts the local database and the app, for Expo Go on a phone on the same Wi-Fi.
- `npx expo start`: opens the app in Expo Go. Only real push messages need a development build. Everything else has to keep working in Expo Go.
- `npx supabase start` and `npx supabase stop`: the local database. Docker must be running.
- `npm run db:test`: the pgTAP tests in `supabase/tests`. `npx supabase db reset` rebuilds the local database from the migrations and `supabase/seed.sql`.
- `npm run auth:test`: checks the sign-in settings on the running local stack.
- `npm run parent:test`: checks on the running local stack that a parent's phone gets only their own children and no mistake counts.
- `npm run staff:test`: the same for Students and Attendance: a teacher gets only their own class, and nobody else can save.
- `npm run lessons:test`: saves, corrects and deletes lessons with the app's own code on the running local stack, also when the connection drops, and checks what the parent then sees.
- `npm run people:test`: checks Manage and the two Edge Functions on the running local stack: an admin can set up the school, everyone else is refused, and nothing is left half done.
- `npm run grades:test`: saves, corrects and deletes school grades with the app's own code on the running local stack, also when the connection drops, and checks what a parent, another teacher and an admin get.
- `npm run access:test`: tries every table, function and Edge Function on the running local stack as everyone who should not get in: another parent, another teacher, someone made inactive, unlinked, removed or signed out, and a visitor. Section 21 of the spec says who may do what.
- `npm run messages:test`: runs the sender of messages on the running local stack, with the clock moved and a stand-in for Expo's push service. Stop `npm run phone` first, because both use the stand-in's port.
- `npm run texts:test`: runs the sender of texts on the running local stack, with a stand-in for Twilio, and plays Twilio's side of STOP, START and HELP. Before that it proves that the sender does not start without its settings or on a copy.
- The parent, staff, lessons, grades, people, messages, texts and access checks need the made-up school of today. Close to midnight in New York they wait until it is over, and on GitHub they load the school again when the day has changed (`supabase/checks/global-setup.js`). On your own computer they only say so, and `npx supabase db reset` loads it again.
- `npm run real-build:test`: makes the real iPhone, Android and web builds, and proves that nothing of the test site is in them. It also proves that no build holds the drafts of the web pages.
- `npm run pages`: makes the drafts of the three web pages out of `docs/paperwork`, and lists what is still open in them (section 22 of the spec).
- `npm run pilot:test`: tries the commands of `docs/pilot` on the running local stack (section 24 of the spec): the look at the set-up, the records for the book, closing the app, switching texting on and off, and a backup that is put back. Run `npx supabase db reset` first. Anything that a migration fills in the schemas `public` or `auth` makes the backup fail, and this test says so.
- `npm run real-site:build`: makes the web version for the school's own database into `dist-real`. Only Muaz runs it, and only he publishes it.
- `npm run records`: prints the app's records for the paper book. It reads real names, so never run it on the school's database for anyone but Muaz.
- `npm run test-site:test`: checks the rules and the nightly reset of the test site on the running local stack, and empties the local database at the end.
- `npm run app:test`: presses through the app in Chrome with Maestro: the three flows in `.maestro`. It builds the web version, and **empties the local database** to start it again with every day a school day. `npx supabase db reset` brings the usual made-up school back. Never point it at the test site.
- `npm run speed:test`: loads a made-up school with a class of 60 and a whole year into the local database, and checks how much work each screen gives the database. Afterwards `npx supabase db reset` goes back to the small school, which the other checks need.
- `npm run db:types`: writes `src/types/database.ts` again after a new migration.

## Things that are easy to get wrong

- Who may open which screen is decided in `features/auth/components/AppStack.tsx`. A new staff or parent screen is guarded if its file is in `src/app/staff` or `src/app/parent`. A screen anywhere else is open to everyone until it is added there. The screens in `src/app/staff/manage` are for admins only, which `src/app/staff/_layout.tsx` decides.
- The parent view asks by name for the children someone is a parent of, and for the columns it needs. A teacher or an admin may read far more than a parent, so never lean on the database rules alone in `features/children/api.ts`.
- In `features/recitations/api.ts`, `getClassDay` asks for the recitations twice, each time under a name of its own (`on_day`, `last_para`). A filter on the plain table name would land on the wrong one, without an error: `npm run lessons:test` found that, and no other test did.
- The made-up class in `features/recitations/made-up` is for tests only. The app never loads it.
- Everything in `features/recitations/api.ts` that saves can be sent twice without harm, because the answer can get lost on the way back, and someone else may have changed the lesson since. So each press of Save has its own `saveId`, which Retry sends again, and a deletion names the record by its id. Keep it that way. The record form says "Not saved" and offers Retry only when the save itself failed, not when loading the student again did.
- A "school class" on the screens (math, English) is a `course` in the code, because a class is a Quran class. What the school gives for it is a grade, and a lesson has a result.
- School grades are written only by `save_grade` and `delete_grade`, and only for today. Save sends the boxes that were changed and nothing else, so that it never puts an older number back over one that someone else has saved. As with lessons, each press has its own `saveId`.
- `getCourses` asks for the grades of a class under two names, and each needs one that is not the table's own. With `grades:grades` the limit landed on the wrong one, without an error, and the server sent everything. `npm run grades:test` counts the rows.
- The printed pages in `docs/pilot/pages` have the app's own button words in `<b>`, and the set-up guide in bold. When you change one in the app, `npm run check` says which page to change.
- No screen of a teacher or a parent says anything about a grade under 70. Only admins see that, and only from `low_grades`, which answers nobody else. The same goes for the early warnings (`features/warnings`) and for the daily summary (`features/summary`), where both of them show.
- What counts as a school day for the early warnings is worked out in the database, in `early_warnings`: the school's days of the week without the school breaks.
- The staff screens with the bar at the bottom are in `src/app/staff/(tabs)`. The bar has no guards, so a tab for admins asks `useIsAdmin` in its route, as Summary and Manage do. Everything that opens over them is next to that folder.
- A teacher whose child is in another class may read that child as a parent. The staff screens ask by class, only for their own classes, and open a student only from that list. Keep it that way in `features/students/api.ts` and `features/recitations/api.ts`.
- Saving attendance never sends an untouched "Present" over what someone else saved. Doing so would tell parents that an absent child is at school. See `attendanceToSave`.
- Names, emails and phone numbers of people are changed only by the Edge Function `manage-people`, because they belong to a login. Everything else in Manage goes straight to the database. An update that the rules in the database do not allow gives no error: it changes no rows. `checkChanged` in `features/people/api.ts` looks for that.
- Parents read announcements only through `my_announcements` (section 19 of the spec). The table itself is for admins, so an admin who is a parent would otherwise see every class's in the parent view.
- A reported absence is written only by `report_absence`, `take_back_absence` and `decide_absence` (section 18 of the spec). On the attendance screen it is only how a student starts: it goes out as `assumedAway`, which, like an untouched "Present", never replaces what someone else saved.
- The reason of a reported absence is never in a message, because a message can be read on a locked phone. The trigger `queue_report_notices` (migration 0017) writes what the messages say, and never reads the reason. The sender does not read it either. Keep it that way in both places.
- The text of an announcement is never in a message either, for the same reason. The trigger `queue_announcement_notices` (migration 0018) only adds messages. Who still gets one is decided right before sending, by `announcements_to_send`, with `private.is_news_for`. That is the rule of `my_announcements` for someone else than the caller: change them together.
- When a row breaks a rule of its table inside a function with the owner's rights (`security definer`), the database's error repeats the whole row and writes it to its log. So such a function checks what people wrote before it saves it, and says no in its own words, as `report_absence` does.
- Who comes on a day, and when, is decided by `who_comes` in the database (section 17 of the spec). The screens group by its answer with `byComing`, and never assume that someone who is not expected is present.
- A change in Manage or in a student's set-up sends only what was changed on that page (`changesIn` in `lib/changes.ts`). A page can be older than what someone else saved, and sending all of it once moved students back to their old class.
- A save that failed may have arrived, because the answer can get lost. So what it sent counts as changed until a save gets through, and going back to the old choice is sent as well. Otherwise a child who was linked by mistake and unticked again stays linked. Every form that sends only changes gets this from `useDraft` (`lib/useDraft.ts`): take what to send from its `send()`, never from a comparison of your own. Attendance and lessons keep their own list of tries, `tried`. And after a failed save the screen loads again, to show whether it arrived.
- The database refuses to let the last active admin go (migration 0003). So a script or a test that removes admins has to leave one.
- The packages an Edge Function uses are named twice: with an exact version in its `deno.json`, which is what runs, and in `package.json`, which is what `npm run check` reads. Keep them the same.
- After changing an Edge Function, run `docker restart supabase_edge_runtime_controlpad`. The local stack goes on using the old code for a while. A new function needs `npx supabase stop` and `npx supabase start`.
- Nothing on a computer of ours may reach Expo's real push service. `supabase/functions/.env` names the stand-in (`scripts/fake-push.mjs`), and `pushAddress` in `send-messages/push.ts` refuses every other address on a local database. Keep both.
- `expo-notifications` breaks in Expo Go on Android when it is loaded. Only `features/messages/phone.ts` may load it, with `import()`, and never in Expo Go. There, and in a browser, a made-up phone takes its place, for a local database only.
- The last message a parent gets must be the true one. Before you change `send-messages/run.ts`, read the tests under "when something breaks" in `supabase/checks/messages.live.ts`. The sender's log may hold numbers and error codes, never a name or a phone's address.
- A phone's address (push token) is in `push_tokens` and nowhere else: a ticket has the phone's number, `phone_id`. Never put an address in the URL of a request, as `.eq('token', …)` does, because Supabase writes URLs in its log. `remove_push_token` takes it in the request itself. The live checks look for an address in every table and in the logs.
- Old messages are deleted by the database, every hour (migration 0020, section 5 of the spec). A row of `messages` is also what keeps someone from being told twice. So a new kind of message needs a look at `private.forget_old_messages`: when is its row not needed any more?
- Texting is built and switched off, in two places (section 23 of the spec): `private.texting`, and the settings of `send-texts` on the server. Never switch it on, never give a setting a default, and never let a computer of ours reach Twilio: `textSettings` in `_shared/text-settings.ts` refuses everything but the stand-in on a local database.
- Everything that can stop a text is asked in `claim_due_texts`, right before it goes. So a new reason not to text someone belongs there, with a test in `supabase/tests/29_texting.sql`. STOP and the list `text_stops` win over every agreement.
- Twilio cannot be told that a text is the same one again. So a text that was tried before is looked for in Twilio's list first, by its number and its exact words. If its words change between two tries, it can arrive twice, so a text must never hold something like the time it was sent.
- A change to what is texted, or to its words, also belongs in the texting terms, on the consent form and in the registration wording (`docs/paperwork`). A wording that somebody has signed is never changed in `text_wordings`: new words are a new row.
- `describeDay` writes the message that parents get. It has no field for mistakes, and `queueDailyRecords` does not read them. Keep it that way.
- The test site (`supabase/test-site/README.md`) has logins that everyone may use, so its database only ever holds made-up data. Its own parts are in `src/features/test-site/on.tsx`. Import them only through `@/features/test-site`, which is `null` everywhere else: `metro.config.js` swaps the two. A page that covers the whole screen has to show the banner too, as `Sheet` does.
- A new migration or Edge Function reaches the test site by hand, after it is in `next`. The README there says how. Never deploy `send-messages`, `send-texts` or `text-replies` there.
- A new table or column also belongs in `docs/paperwork/what-is-stored.md`, and the privacy policy has to cover it: `npm run check` fails until it is there. What stays when an account is deleted is in `docs/paperwork/delete-account.md`.
- The three web pages are drafts. Never put them in `src`, `assets` or a folder `public`, never publish them, and never fill a gap in them with a guess.
- A new table or function is closed to everyone but the server, also to `private` functions that an access rule calls: say `grant` in the migration. Then write it down in section 21 of the spec, in `supabase/tests/28_who_may_do_what.sql` and in `supabase/checks/access.live.ts`. Both checks fail until you have.
- The API runs `check_session` before every request (migration 0021). It refuses a session that has ended with 401, because a phone's pass is good for an hour longer. `getMe` then throws `SessionEnded`, and the phone is signed out. An Edge Function is not covered by it, so it has to ask the database something as the caller before it uses the server's rights.
- What a login signs in with follows `profiles`. So change the profile first and the login after that, as `manage-people` does, or the database refuses it.
- The database writes nothing in its log about requests that come through the API, because broken ones repeated what people wrote. The answer still says what was wrong. Section 21 of the spec says how to turn the log on for a while.
- An access rule is asked about every row that a query looks at. So it never calls a function with that row's student: it looks the student up in a list that is made once, `student_id in (select private.taught_students())` or `private.own_children()` (migration 0019). With a function for each row, a class list of 60 took 14 times as long, and 40 parents who opened the app at once got errors. `supabase/tests/27_same_access.sql` tries every table and every way to write as everyone: add a new table about students to it.
- A query that reads many recitations should compare plain columns, without a cast, and let an index stop the search early. `juz_heard` took 30 seconds for a class with two years of lessons because of one `::smallint`, and a tenth of a second without it.
- `juz_heard` gives the second time of a juz only when the first was on that very day, because only a record of that day can be the one being corrected.
- The server sends at most 1,000 rows, and says nothing about the rest. `npm run speed:test` fails when a screen gets that many.
- When a juz was last heard comes only from recorded dhor and juz tests. Never add a question for it, in the form or in the set-up. Without a record it says "Not heard".
- The daily record waits until a student's lessons have not changed for 15 minutes, going by `updated_at`. A deleted lesson leaves no time behind, so `delete_recitation` moves `updated_at` on the student's other lessons of that day. Never delete one any other way.
- `src/lib/dates.ts` only passes on `supabase/functions/_shared/dates.ts`, so that the app and the sender always agree on what day it is.
- A phone's own clock can be wrong. For what time or day it is now, use `now()` from `src/lib/clock.ts`, never `new Date()` or `Date.now()`. `getMe` sets it by the server's clock, every minute.
- Asking for a code must never show whether an email has an account. Keep `sendCodeProblem` in `features/auth/rules.ts` strict, and do not make the screen wait for the server's answer.
- The flows in `.maestro` find things by the words on the screen (`text`) and by what a screen reader says (`id`, which in a browser is the `accessibilityLabel`). So changing either can break a flow. Change the flow with it, and never make a check looser to get it through.
- All text goes through `AppText`, and icons through `Icon`. Both grow with the phone's text size, so give boxes a `minHeight`, never a `height`.
- When things sit side by side, use `useStacked()` to put them under each other at large text sizes.
- Android draws the keyboard over the app. A screen or sheet with a field needs `Screen` or `Sheet`, which keep the field above it through `AboveKeyboard`. A scrolling part of your own needs the same.
- `com.example.controlpad` in `app.json` is a placeholder. The school chooses the real bundle ID before the first store build (A9 in the spec), because it is permanent after that.
