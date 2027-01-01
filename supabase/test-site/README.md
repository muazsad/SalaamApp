# The test site

<https://controlpad-test.vercel.app> is the web version of the app with a made-up school. Teachers, parents and admins can try it without an account: "Try as teacher", "Try as parent" and "Try as admin" sign in with logins that everyone shares.

| Part | Where |
|---|---|
| Database | The free Supabase project `controlpad-test`, in US East. Its address is in [project.json](project.json). |
| Website | The free Vercel project `salaamapp-test`. It builds every commit on the branch `next`, and no other branch (`vercel.json`). |
| What only the test site shows | `src/features/test-site`. `metro.config.js` puts it into the web version of the test site and into nothing else. |
| What only its database has | [setup.sql](setup.sql) |

Everything in `project.json` is public. The seal is a sentence that was locked with the test project's own key. Only that project can open it, so it shows which database this is. On any other database the setup stops before it changes anything.

## Rules

- **Made-up data only.** The logins are public. The database refuses every email that does not end in example.com, and every phone number outside 555-0100 to 555-0199.
- **Nothing is ever sent.** `send-messages`, `send-texts` and `text-replies` are not deployed there, and the schedules of the first two are removed, by the setup and again by every reset. The database also refuses to hand out a text on a test site, whatever its switch says (section 23 of the spec). Supabase's own email service only writes to members of the organization.
- **It starts again every night** at 08:00 UTC, 3 or 4 am in Massachusetts. The reset empties the database and the log of the logins, and loads `supabase/seed.sql`. It refuses on any database that cannot open the seal, and as soon as one person has a real email or phone number.
- **One visitor cannot spoil it for the next.** The three shared logins cannot be deleted, given another email or password, made inactive or signed out for everyone. The teacher keeps the class, and the parent keeps the children and does not become a teacher. Everything else can be changed until the night.

## After a change

- **The app:** merge into `next`. Vercel does the rest.
- **A new migration:** run it on `controlpad-test`, in order. Then run the setup again if the seed or `setup.sql` changed. Before 0022, deploy `manage-people` as it is from then on: the one before writes to a column that 0022 removes.
- **An Edge Function:** deploy `manage-people` or `delete-my-account` again. Never `send-messages`, `send-texts` or `text-replies`.
- **`seed.sql`, `setup.sql` or the logins:** run what this prints on `controlpad-test`, for example in the SQL editor of the dashboard. It can be run as often as you like.

  ```sh
  npm run --silent test-site:sql
  ```

- **To start the school again at once:** run `select test_site.reset();`
- **To see when it last did:** run `select max(finished_at) from test_site.resets;`. Nobody is told when a reset fails, so look here if yesterday's changes are still there.

## Try it on a computer

`npm run test-site:test` checks the rules and the reset on the local database, and leaves that database as `npx supabase db reset` does. `npm run test-site:build -- --local` builds the website for the local database, into `dist/`.
