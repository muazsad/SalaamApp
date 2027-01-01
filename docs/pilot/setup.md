# Set up the school's own database

**For Muaz.** From nothing to the first admin signing in, and then the school's people. Each step says what to paste, what you should see, and how to undo it.

Every command marked **Tried** ran on January 1, 2027, on an empty database on a computer, as it is written here. **Not tried** means that it needs the real, hosted project, which does not exist yet.

## Before you start

- **It costs $25 a month,** charged when you switch the organization to Pro (step 1). Nothing else here costs money for a trial of one class.
- **It is long:** eleven steps. Steps 1 to 6 go together. After that you can stop after any step.
- **Hard to undo:** the region in step 1, because moving it means moving everything. And step 10, because from then on real names are in it.
- **Decide first who will see real records.** Whoever has the Supabase login can read all of them. See [what is missing](what-is-missing.md).
- **Keep it apart from the test site.** Never use `controlpad-test`, `salaamapp-test` or anything of the old website for this.

You need a Mac with [Node](https://nodejs.org) 22.13 or later, a password manager, and for step 9 Docker Desktop.

### Three rules for secrets

1. A secret never goes in a chat, an email, a command or a file that git knows.
2. Each goes only where this table says.
3. If one has been seen, make a new one and delete the old one. That takes a minute in the same place.

| Secret | Where it goes | Where it never goes |
|---|---|---|
| Database password (step 1) | Your password manager. The commands here use your Supabase login instead. If one asks for it all the same, paste it there. | After `--password`, because the Terminal remembers what you type |
| Supabase login of the terminal (step 2) | `npx supabase login` keeps it in your Mac's keychain | |
| App password of the email account (step 4) | The Supabase dashboard, in the SMTP form | The code |
| Secret key (step 6) | The file `.env.admin.local`, which git ignores. Delete the file afterwards. | The website, the app, a phone |
| Keys for messages to phones, and for texts (later) | The dashboard, under Edge Functions and Vault | |

The project's address and its **publishable** key are public. They are in the website that everyone loads.

---

## 1. Make the project

**Not tried: dashboard.**

1. Open <https://supabase.com/dashboard> and choose **New organization**. Name it after the school, and choose the **Pro** plan. *This is where the $25 a month starts.*
2. In it, make a new project: name `controlpad-school`, region **East US (us-east-1)**. Let it make the database password, and save that in your password manager.
3. Leave "Automatically expose new tables" off if it asks. The app's own files open what has to be open.

**Why a new organization:** a plan counts for all projects in an organization. The free test project stays free in the one it is in.

**Why Pro:** a free project stops after a week without use, such as a school holiday, and has no backups.

**You should see** the project's page, with its status healthy. The 20 letters in the address bar after `/project/` are its **reference**.

**Undo:** Project Settings, General, Delete project. Then set the organization back to Free, or the $25 goes on.

## 2. Get the code, and say which project you mean

Use a folder of its own, so that nothing of the local or test version gets mixed in. **Tried.**

```sh
git clone https://github.com/muazsad/SalaamApp.git ~/controlpad-school && cd ~/controlpad-school && npm ci
```

**Not tried:** this opens your browser to sign in.

```sh
npx supabase login
```

Put the project's reference in place of the letters. **Do this again in every new Terminal window.**

```sh
cd ~/controlpad-school && export REF=abcdefghijklmnopqrst
```

**Check:** this has to show `controlpad-school` next to those letters, and not `controlpad-test`.

```sh
npx supabase projects list
```

Every command below names the project with `--remote=$REF`. If you forget the line above, they stop and change nothing. Never run `npx supabase link`, and never `db reset` with `--remote`: that one **empties the school's database**.

## 3. Make the tables

Look first. It lists the files and changes nothing. **Tried** on an empty database.

```sh
npx supabase db push --remote=$REF --dry-run
```

Then do it, and answer `y`:

```sh
npx supabase db push --remote=$REF
```

**You should see** `Applying migration 0001_initial.sql...`, one line for each file, and then `Finished supabase db push.` Never add `--include-seed`: that loads the made-up school.

**Check:** both columns have the same numbers, down to the last one.

```sh
npx supabase migration list --remote=$REF
```

**If it stops halfway:** read the last lines, and run the same command again. It goes on where it stopped.

**Undo:** the database is still empty, so delete the project and start again at step 1.

## 4. Sign-in and its emails

People sign in with a 6-digit code by email. Supabase's own email service is only for trying things out: it sends **2 emails an hour, and only to members of your Supabase team**, on every plan. So the school needs a service of its own.

**Simplest for a trial: a new Gmail account, used for nothing else.** It needs no website address of the school. It can send 500 emails a day. Use a new one, because whoever has its app password can read its mail.

1. The school makes the account, such as `schoolname.app@gmail.com`, and turns on **2-Step Verification**.
2. Make an app password for it at <https://myaccount.google.com/apppasswords>. It is 16 letters, and is shown once.
3. In the Supabase dashboard, open **Authentication**, then the email settings, and turn on **custom SMTP**:

| Field | Value |
|---|---|
| Sender email | the new Gmail address |
| Sender name | the school's name |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | the new Gmail address |
| Password | the app password, without spaces |

**When the school has its own web address,** use a service such as Resend instead, before the app goes to everyone. Its free plan sends 100 emails a day. The service you use has to be named in the privacy policy.

**Then send the sign-in settings,** with one command. It shows each change and asks before it writes. **Tried** against a stand-in, to see exactly what it sends: new accounts off, and the email with the code.

```sh
npx supabase config push --workdir supabase/real --remote=$REF
```

**You should see** a list that has `auth.enable_signup` with `local: false` in it, and both email templates. Answer `y`. Never leave out `--workdir supabase/real`: without it, you send the settings of your own computer.

**Check:** run it again. It should find nothing to change.

**How many codes can go out:**

- **30 an hour** for the whole school, from the moment you save the SMTP form. That is enough for one class. Before an evening where more people sign in, raise it in the dashboard under Authentication, Rate Limits.
- **30 requests in 5 minutes from one Wi-Fi.** In a room full of parents, let them sign in a few at a time, or over their own mobile data.
- **One a minute** for each person.

**Undo:** turn custom SMTP off again, and delete the app password in the Google account.

## 5. The two server functions

They let an admin add and remove people, and let people delete their own account.

```sh
npx supabase functions deploy manage-people delete-my-account --use-api --remote=$REF
```

**Tried** against a stand-in: it sends the right files and needs no Docker. **Not tried:** that they start there. They do on the test project.

**Check:** both are listed as active.

```sh
npx supabase functions list --remote=$REF
```

**Leave out `send-messages`.** Messages need the phone app ([later](#later-messages-to-phones)). Without it nothing can be sent by mistake.

**Undo:** `npx supabase functions delete manage-people --remote=$REF`

## 6. The first admin

Who should it be? Someone from the school who will really do it. Muaz can be added as a second admin, or not at all.

**Make a file for the secret key.** This opens it in TextEdit:

```sh
printf "SUPABASE_URL=https://$REF.supabase.co\nSUPABASE_SECRET_KEY=\n" > .env.admin.local && chmod 600 .env.admin.local && open -e .env.admin.local
```

In the dashboard, open **Settings, API Keys**, and copy the **secret** key, which starts with `sb_secret_`. Paste it right after `SUPABASE_SECRET_KEY=`, save, and close.

**Make the admin.** Change the four values, and read the email twice. **Tried.**

```sh
node --env-file=.env.admin.local scripts/create-first-admin.mjs --email "name@example.com" --name "Full Name" --display-name "Ustadha Salma" --school "Salaam Institute"
```

**You should see** `Done. name@example.com can now sign in to the app with a code sent to that address.`

**Check the whole set-up so far.** It only reads. **Tried.**

```sh
npx supabase db query --remote=$REF --read-only -f supabase/real/check.sql
```

**You should see** `yes` in front of every line, and both "Messages to phones" and "Texts to parents" are off. A `NO` says what is not right yet.

**Then delete the key from your computer:**

```sh
rm .env.admin.local
```

**Undo, such as after a wrong email:** this takes the admin and the school's name away again, so that you can run the script once more. It refuses as soon as there is a second person, or anything else in the school, such as a class or a break. **Tried.**

```sh
npx supabase db query --remote=$REF -f supabase/real/remove-first-admin.sql
```

## 7. The website

The app in a browser, for this database. It is not the test site: there is no banner, and nobody can sign in without a code.

**Where:** your Vercel account, as a project of its own. Vercel's free plan is for "personal or non-commercial use". If anyone is paid for this app, or if you are not sure that a school counts, use Vercel Pro ($20 a month) or ask them first.

Copy the **publishable** key from the same page as before. Choose a name for the address. All of these are public.

```sh
export KEY=sb_publishable_xxx NAME=controlpad-school
```

**Make it. Tried** with the local database. It first looks whether the key belongs to the project and whether strangers are kept out, and stops if not.

```sh
npm run real-site:build -- --url https://$REF.supabase.co --key $KEY --site https://$NAME.vercel.app
```

**You should see** `Done. The website for https://….supabase.co is in dist-real/. It is not published yet.`

**Publish it. Not tried.**

```sh
npx vercel login
```
```sh
npx vercel deploy dist-real --prod --project $NAME
```

**Check:** open the address on your phone. There is the sign-in, without "Test site" and without "Try as teacher". If Vercel gave you another address because the name was taken, set `NAME` to it and do both commands again: the address is also in the invitations.

**After every change to the app** that you have merged into `main`:

```sh
git pull && npm ci && npx supabase db push --remote=$REF && npx supabase functions deploy manage-people delete-my-account --use-api --remote=$REF
```

Then make and publish the website as above.

**Undo. Not tried:** in the Vercel dashboard, open the project and choose **Instant Rollback** on the production tile. On the free plan that goes one version back. From then on a new version does not go live by itself: after you publish it, choose **Manage** on the same tile, pick the new one, and **Confirm**. To take the site away, delete the project in the Vercel dashboard. The records are not in it.

## 8. The admin signs in, and sets the school

1. Open the site on a phone. Type the email, and tap **Send me a code**.
2. The code comes from the new email account. Look in the spam folder the first time.
3. Open **Manage**, then **School**. Set the name, the **School days**, and **The school starts at**.
4. Set **Minutes before parents are told of an absence** to **2**. *Only while there are no messages to phones:* the class list then soon says "Not reached, please call" next to an absent student, which is true. Before any parents are added it says "No parent to alert", and the school calls all the same. With 60 it would promise for an hour that parents will be told.
5. Tap **Save the settings**.

**Undo:** change it there again.

**If no code comes:** look at Authentication, Logs in the dashboard. "Email address not authorized" means that custom SMTP is not on. Something about the username or password means a wrong app password.

## 9. Practice a backup, while nobody is in it yet

Supabase Pro makes a backup every day and keeps 7 days. A backup that nobody has ever put back is only a hope, so do it twice now.

**First, on your own computer. Tried** with the made-up school: every table came back the same, and people could sign in. Open Docker Desktop, then:

```sh
npx supabase db dump --remote=$REF --data-only --schema public,auth -f backup.sql
```
```sh
npx supabase start
```

*This empties the database on your computer, not the school's:*

```sh
npx supabase db reset --no-seed
```
```sh
docker exec -i supabase_db_controlpad psql -U postgres -q -1 -v ON_ERROR_STOP=1 < backup.sql
```

**Check:** this shows the school's name and one admin.

```sh
npx supabase db query "select school_name, (select count(*) from public.staff) as staff from public.school_settings"
```

Then delete the copy, and stop the local database:

```sh
rm backup.sql && npx supabase stop --no-backup
```

**Once there are real students, never do this on your own computer.** Their records would be on it.

**Second, in the dashboard, on the day after step 3. Not tried.** Open **Database, Backups**, and restore the newest one. The site does not work while it runs. Afterwards sign in, and run the check of step 6. Do this before step 10, because a restore **throws away everything that came after the backup**.

**For more safety later:** Supabase sells backups to the minute (Point-in-Time Recovery). For one class next to a paper book you do not need it.

## 10. The school's people

*From here on, real names are in it.* Do it on a computer or a phone, as the admin, in this order. Each part needs the one before it.

| | In the app | Good to know | Undo |
|---|---|---|---|
| 1 | **Manage, Classes, Add a class** | Start with the one class of the trial. | A class can be renamed, not deleted. An empty one does no harm. |
| 2 | **Manage, People, Add a teacher** | Email, and the **Name that parents see**. Choose the class. "Admin too" makes a second admin: have two, so that nobody is locked out. | Open the person, **Remove this login** |
| 3 | **Manage, Students, Add a student** | Name and class. No birth date, photo or address: the app has no place for them. | **Delete for good**, which asks twice and removes every record |
| 4 | **Manage, Schedules** | Only if some students come on fewer days, or later. | **Delete the schedule** |
| 5 | **Manage, School breaks, Add a break** | Holidays, so that early warnings do not count them. | **Delete the break** |
| 6 | **Students**, a name, **Set up** | The teacher does this with the book open: **Lines on a page of the student's mushaf**, **Current juz**, **Finished juz**. | **Change the set-up** |
| 7 | **Manage, People, Add a parent** | Email, and their children. Wait with this until the school has approved the privacy policy. | **Remove this login** |
| 8 | On that person, **Share invitation** | It has the address and the email to sign in with. | |

**Texting numbers:** leave the phone number empty for now. It is only for [texts](#later-texts), which come later.

**Check:** sign in as the teacher on their own phone. They see one class. Sign in as one parent. They see only their own children.

## 11. The last look

```sh
npx supabase db query --remote=$REF --read-only -f supabase/real/check.sql
```

Every line says `yes`. Then print the [four pages](README.md), fill in the gaps, and begin.

---

# While it runs

## What the database does by itself

These are planned by step 3, and need nothing from you. The check above says whether they are there.

| When | What |
|---|---|
| Every hour | Deletes old messages and old sign-ins, and everything about logins that are gone |
| Every night | Clears its own log |
| Every minute | Would start the senders of messages and of texts. Until the last two parts of this page are done, they do nothing. |

There is **no nightly reset**. That is only on the test site.

## Print the records

For the days when the school needs its records on paper. It makes a page with every lesson and where each student goes on. **Tried** with the made-up school.

Make `.env.admin.local` again as in step 6. Then, for the last seven days:

```sh
npm run records
```

Or for days that you choose:

```sh
npm run records -- --from 2027-01-04 --to 2027-01-08
```

**You should see** how many lessons it found, and the name of the file. Open it in a browser and print it. Then delete both, because one has every student's name in it and the other opens everything:

```sh
rm -r records .env.admin.local
```

This works as long as Supabase does, also when the website or the sign-in does not.

## Close the app for everyone, at once

If someone can see what they should not. From that moment nobody gets or changes anything, also not on a phone that is signed in. The records stay as they are, and can still be printed. **Tried.**

```sh
npx supabase db query --remote=$REF "revoke usage on schema public from public, anon, authenticated"
```

**Check:** the look of step 11 says "The app is open to the school: closed for everyone". In the app, nothing loads any more.

**Open it again:**

```sh
npx supabase db query --remote=$REF "grant usage on schema public to public, anon, authenticated"
```

**Only you can do this,** because it takes the Supabase login. If you cannot be reached, the school has the next part, and the book. If that is not enough, invite a second person to the Supabase organization. That person can then read every record too, so the school should agree to it.

## Shut out one person, or a lost phone

An admin does this in the app, without you. For the phone of an admin, the other admin does it. **Tried.**

1. **Shut them out.** **Manage**, **People**, the person. For a teacher: **Change the teaching**, **Works at the school now**, **No**, **Save the teaching**. For a parent who does not teach: **Change the children**, take every child off, **Save the children**. From that moment every phone of theirs is signed out, and gets nothing any more.
2. The person changes the password of their email, or signs the lost phone out of it. The codes go there, so whoever has the phone could ask for a new one. **Do not go on before that.**
3. For someone who should come back, undo step 1: **Yes** in place of **No**, or **Link children**. The lost phone stays out. On the new phone they type the email, tap **Send me a code**, and are in.

Lessons, notes and names stay as they are. For someone who does not come back, step 1 is enough. **Remove this login** is for when the name, email and phone number should go as well.

---

# Later: messages to phones

Not for a trial in the browser. A browser cannot get them. They need the phone app, with an Expo project and both stores' accounts: see [what is missing](what-is-missing.md). In this order:

1. **Empty the queue first.** Messages have been waiting there since the trial began, and parents would get old ones.

   ```sh
   npx supabase db query --remote=$REF "delete from public.messages where sent_at is null"
   ```
2. Do the three things in [README.md](../../README.md), under "Messages need three things more": where the messages go, the key `EXPO_ACCESS_TOKEN`, and the key named `cron` in Vault.
3. Send the function: `npx supabase functions deploy send-messages --use-api --remote=$REF`
4. In the app, set **Minutes before parents are told of an absence** back to **60**.
5. Try it with one student whose parents know about it.

# Later: texts

It is built, and switched off. [Section 23 of the spec](../SPEC.md) says who gets a text, what it says, when it goes out, and how STOP works. This part is only how to switch it on.

**Tried** means here: on a database on a computer, with a stand-in in place of Twilio. No text has ever gone to a real phone.

**What it costs.** Twilio's prices, read on January 1, 2027:

| | 501(c)(3) | Otherwise |
|---|---|---|
| Registration, once | $46 | $4.50 |
| Each review, also one that is turned down | $15 | $15 |
| Every month, with one number | $4.15 | $2.65 |
| One absence text | about 1.3 cents | about 1.3 cents |

**It takes about three weeks,** nearly all of it waiting for the reviews. You can stop after any step: nothing is texted before step 8.

### 1. The school's part

**Not tried: Twilio.** Somebody who may sign for the school does this, not you.

1. Steps 1 to 5 of the [checklist](../paperwork/checklist.md): the two pages on the school's website, the account, the three reviews and the number. *The costs start here.*
2. The number goes in a **Messaging Service**. There they turn on **Advanced Opt-Out**, and paste the replies to STOP and HELP from the checklist.
3. Under geographic permissions they leave only the United States and Canada, and they set a limit on spending.

### 2. The sender of messages

It has to run, because it finds out whom the app cannot reach. Do 1 to 4 of [messages to phones](#later-messages-to-phones). Texts need neither the stores nor the phone app, and no `EXPO_ACCESS_TOKEN` as long as nobody has the phone app.

If you set the school up before texting was in the app, first do "After every change to the app" in step 7 above.

### 3. The eight settings

Three are no secrets. **Not tried** on a hosted project.

```sh
npx supabase secrets set TEXT_SERVICE_URL=https://api.twilio.com TEXTING_FOR=https://$REF.supabase.co TEXT_REPLIES_URL=https://$REF.supabase.co/functions/v1/text-replies --remote=$REF
```

The other five are secrets, or belong to them. Whoever has the Twilio account types them in the Supabase dashboard, under **Edge Functions, Secrets**. Nobody sends them to you.

| Name | Where it is at Twilio |
|---|---|
| `TWILIO_ACCOUNT_SID` | On the first page of the account |
| `TWILIO_AUTH_TOKEN` | Next to it. It proves that a STOP really comes from Twilio. |
| `TWILIO_API_KEY` | Make a new API key, only for this. This is its SID. |
| `TWILIO_API_SECRET` | Shown once, when that key is made |
| `TWILIO_MESSAGING_SERVICE_SID` | On the page of the Messaging Service |

**Check:** all eight names are in this list. It never shows a value.

```sh
npx supabase secrets list --remote=$REF
```

**Undo:** `npx supabase secrets unset TEXTING_FOR --remote=$REF`. Without any one of them, nothing is sent.

### 4. The two functions

**Not tried** on a hosted project.

```sh
npx supabase functions deploy send-texts text-replies --use-api --remote=$REF
```

**Check:** this shows `403`. It means that the function is there and turns away everyone but Twilio. `404` means that it is not there. **Tried.**

```sh
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://$REF.supabase.co/functions/v1/text-replies
```

From now on, after every change to the app, send `send-messages send-texts text-replies` as well.

**Undo:** `npx supabase functions delete send-texts --remote=$REF`

### 5. Where replies go

This shows the address:

```sh
echo https://$REF.supabase.co/functions/v1/text-replies
```

**Not tried: Twilio.** In the Messaging Service, under **Integration**, it is the address for incoming messages, and also the one to fall back on. It is no secret.

### 6. The words that parents sign

They have to be exactly those on the [form](../paperwork/enrollment-consent.md), with the school's gaps filled in, and with the name that is printed under them. Put that name in place of `January 2027`. This makes a file and opens it in TextEdit. **Tried.**

```sh
printf "insert into public.text_wordings (version, words) values ('January 2027', \$words\$PASTE THE WORDS HERE\$words\$);\n" > wording.sql && open -e wording.sql
```

Paste the words over `PASTE THE WORDS HERE`, and leave everything around them. Save, close, and:

```sh
npx supabase db query --remote=$REF -f wording.sql
```

**Check:** read them next to the paper.

```sh
npx supabase db query --remote=$REF --read-only "select version, words from public.text_wordings"
```

Then `rm wording.sql`.

**Undo,** for as long as no agreement uses them:

```sh
npx supabase db query --remote=$REF "delete from public.text_wordings where version = 'January 2027'"
```

### 7. Somebody to try it with

Take one or two people of the staff, with phones at two phone companies, who have signed the form themselves. For a child, add a made-up student, such as "Try Example". In the app:

1. **Manage**, **People**, the person, **Link children**: the made-up student.
2. **Change the name or contact**: their mobile number.
3. **Record an agreement**: the day and the form, as on the paper. Then **Save the agreement**.

**Undo:** **Stop the texts** on the same page.

### 8. Switch it on

**First look who has an agreement.** An admin may have recorded parents already, and each of them gets the text to confirm a few minutes after you switch it on. **Tried.**

```sh
npx supabase db query --remote=$REF --read-only "select p.full_name, a.agreed_on, a.wording from public.text_agreements a join public.profiles p on p.id = a.profile_id where a.ended_at is null order by p.full_name"
```

**You should see** only the people of step 7. Is someone else there? An admin opens that person under **Manage**, **People**, and taps **Stop the texts**. Keep their form: in step 9 you record the same one again. Then look once more, and nobody records another one until step 9.

Put the school's own email or phone number in it. Parents who reply HELP can get it as the answer. **Tried.**

```sh
npx supabase db query --remote=$REF "update private.texting set is_on = true, contact = 'office@school.example'"
```

**You should see** `UPDATE 1`. The look of step 11 now says "Texts to parents: on".

**Then try it,** between 8 in the morning and 8 in the evening. Set **Minutes before parents are told of an absence** to **2** for the time being.

| Do this | You should see |
|---|---|
| Wait a few minutes | The text that confirms it. The person's page says "They got a text that confirms it." |
| Mark the made-up student absent | About four minutes later, the text about the absence |
| Mark the student present | The text that corrects it |
| Reply HELP | The school's contact |
| Reply STOP | One answer. The person's page says that the number replied STOP. |
| Mark the student absent again | No text. The class list says "Not reached, please call". |

**If nothing comes:** open **Edge Functions, `send-texts`, Logs** in the dashboard. "missing or not allowed here" names the setting that is wrong. "not sent: twilio_…" has Twilio's own number for the reason, which its website explains.

Afterwards set the minutes back to **60**, and remove the made-up student with **Delete for good**.

### 9. The parents

Record the agreement of each parent who signed, as in step 7. Also of those whose texts you stopped in step 8. Each gets the text to confirm. Nobody else is ever texted.

**The day's record by text stays off.** It has a switch of its own. Before you use it, read "Choices" in section 23: it makes up nearly all of the cost, and the form has to name it.

## Switch texting off again

**Tried.** Nothing goes out from that moment on. A STOP still counts, and the agreements stay.

```sh
npx supabase db query --remote=$REF "update private.texting set is_on = false"
```

**Check:** the look of step 11 says "Texts to parents: off".

- **The class list then says "Not reached, please call"** next to an absent student whose parents have no app. The school calls.
- **Closing the app for everyone does not stop texts.** If they should stop too, do both.
- **After a backup is put back,** do the look of step 11. Texting is then as it was in the backup, or off, and not as you left it.
- **Twilio's monthly fees go on.** The one for the number stops when the school [releases the number](https://www.twilio.com/docs/usage/manage-unused-resources). How the one for the registration ends is not checked, so ask Twilio. Without the number, parents cannot reply STOP or START any more.

---

# Where the numbers come from

Official pages, read on January 1, 2027. Some were copies saved in the days before, and say so here. Look again before you rely on one.

| What | Page |
|---|---|
| 2 emails an hour, team members only, 30 an hour after your own SMTP | [Supabase, SMTP](https://supabase.com/docs/guides/auth/auth-smtp) (copy of December 31) |
| One code a minute, 30 requests in 5 minutes | [Supabase, rate limits](https://supabase.com/docs/guides/auth/rate-limits) |
| $25 a month, and what Free leaves out | [Supabase, pricing](https://supabase.com/pricing) |
| Free projects stay free in an organization of their own | [Supabase, free projects after an upgrade](https://supabase.com/docs/guides/troubleshooting/keeping-free-projects-after-pro-upgrade-Kf9Xm2) (copy of December 31) |
| Backups: every day, kept 7 days, the project is away during a restore | [Supabase, backups](https://supabase.com/docs/guides/platform/backups) (copy of December 31) |
| Gmail: 500 emails a day | [Google, sending limits](https://support.google.com/mail/answer/22839) (copy of December 19) |
| App passwords need 2-Step Verification, and end when the password changes | [Google, app passwords](https://support.google.com/accounts/answer/185833) (copy of December 23). Google calls them "not recommended" for most uses, which is one more reason for an account of its own. |
| Resend: 100 emails a day for free | [Resend, limits](https://www.resend.com/docs/knowledge-base/account-quotas-and-limits) (copy of October 28) |
| Texts: registration, monthly fees and the number | [The checklist](../paperwork/checklist.md), step 5, has each page |
| Releasing a number stops its monthly charge | [Twilio, unused resources](https://www.twilio.com/docs/usage/manage-unused-resources) (copy of December 31) |
| Going back to an earlier version of the website | [Vercel, Instant Rollback](https://vercel.com/docs/instant-rollback) |
| Free plan only for "personal or non-commercial use" | [Vercel, terms](https://vercel.com/terms), section 4 (copy of December 31) |
