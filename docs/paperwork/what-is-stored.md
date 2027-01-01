# What the app stores, and where the privacy policy says so

For whoever changes the app. The policy has to be true for every column in the database. `npm run check` fails when a table or a column is not in the first table here, and when the words in quotes are not in [privacy-policy.md](privacy-policy.md) any more.

**When you add a column:** ask what it says about a person and for how long it is kept. Change the policy first if it does not cover it, and [delete-account.md](delete-account.md) if it stays when an account goes. Then write the column down here.

## The app's tables

| Table | Columns | In the policy |
|---|---|---|
| `students` | `id`, `full_name`, `class_id`, `left_on`, `created_at`, `schedule_id` | "Name, class, the date they were added, and the dates they left or came back" |
| `times_away` | `student_id`, `left_on`, `back_on` | "the dates they left or came back" |
| `earlier_days` | `student_id`, `until`, `days`, `is_first` | "The days and the time they come" |
| `student_setup` | `student_id`, `lines_per_page`, `print_name`, `current_juz`, `surah_order` | "The kind of printed Quran they use" |
| `finished_juz` | `student_id`, `juz`, `finished_on` | "which juz they have finished and when" |
| `attendance` | `student_id`, `day`, `status`, `marked_by`, `marked_at`, `arrived_at` | "when a late student arrived, and who marked it and when" |
| `absence_reports` | `id`, `student_id`, `first_day`, `last_day`, `reason`, `status`, `reported_by`, `reported_at`, `decided_by`, `decided_at` | "the days, the reason, who reported it and when, and what the school decided, who decided it and when" |
| `recitations` | `id`, `student_id`, `day`, `kind`, `slot`, `juz`, `start_surah`, `start_ayah`, `end_surah`, `end_ayah`, `ends_partway`, `lines`, `page_from`, `page_to`, `quarters`, `result`, `note`, `recorded_by`, `created_at`, `updated_at` | "what was recited, how much of it, the result, the teacher's note, and who recorded it and when" |
| `recitation_mistakes` | `recitation_id`, `mistakes` | "How many mistakes were counted" |
| `next_portions` | `student_id`, `kind`, `slot`, `juz`, `start_surah`, `start_ayah`, `end_surah`, `end_ayah`, `page_from`, `page_to`, `quarters`, `is_repeat`, `due_on`, `updated_at` | "What to recite next, and any test that is booked" |
| `course_students` | `student_id`, `course_id` | "which school classes they take" |
| `grades` | `id`, `student_id`, `course_id`, `day`, `grade`, `percent_complete`, `missing_work`, `recorded_by`, `updated_at` | "the grade, how much is complete, how many pieces of work are missing, and who entered it and when" |
| `profiles` | `id`, `full_name`, `email`, `phone`, `created_at` | "Name, and an email address, a phone number, or both", "The date your account was added" |
| `guardians` | `profile_id`, `student_id` | "Which students you are linked to" |
| `staff` | `profile_id`, `display_name`, `is_admin`, `is_active` | "the name shown to parents", "whether they are an admin, whether their account is active" |
| `class_teachers` | `class_id`, `teacher_id` | "Which classes they teach" |
| `announcements` | `id`, `text`, `class_ids`, `posted_on`, `posted_at` | "until the school deletes them" |
| `announcement_reads` | `announcement_id`, `profile_id`, `read_at` | "Which announcements from the school you have marked as read, and when" |
| `messages` | `id`, `profile_id`, `student_id`, `day`, `kind`, `title`, `body`, `send_after`, `sent_at`, `attempts`, `last_error`, `after_correction`, `report_id`, `announcement_id`, `changed_at` | "what they say, when they were sent, and whether they arrived" |
| `push_tokens` | `id`, `token`, `profile_id`, `updated_at` | "a code that lets us send them to your phone" |
| `push_tickets` | `id`, `created_at`, `profile_id`, `message_id`, `phone_id` | "whether they arrived" |
| `text_agreements` | `id`, `profile_id`, `phone`, `agreed_on`, `how`, `wording`, `recorded_by`, `recorded_at`, `confirmed_at`, `ended_at`, `ended_by` | "the mobile number, the day, the form and the words you signed, and who entered it and when", "whether and how you stopped" |
| `text_stops` | `phone`, `stopped_at`, `started_at` | "the number and the day stay, also after the account is gone" |
| `texts` | `id`, `agreement_id`, `kind`, `message_id`, `student_id`, `day`, `queued_at`, `send_after`, `attempts`, `sent_at`, `sid`, `last_error`, `changed_at` | "which child and day each was about, when it was sent, and whether it arrived" |
| `text_wordings` | `version`, `words`, `added_at` | Nothing about a person |
| `classes` | `id`, `name` | Nothing about a person |
| `courses` | `id`, `name` | Nothing about a person |
| `schedules` | `id`, `name`, `days`, `starts_at` | Nothing about a person |
| `school_breaks` | `id`, `name`, `starts_on`, `ends_on` | Nothing about a person |
| `school_settings` | `id`, `school_name`, `time_zone`, `school_days`, `daily_message_at`, `absence_alert_minutes`, `study_days_per_year`, `starts_at`, `keep_messages_days` | Nothing about a person |

## Everywhere else

Checked by hand on January 1, 2027, on the database with migrations 0001 to 0022.

| Where | What | How long |
|---|---|---|
| `private.saves`, `private.clean_up` | Numbers and times that name nobody | |
| `private.texting` | Whether texting is on, and the school's own contact for HELP | |
| `auth.users`, `auth.identities`, `auth.sessions` and the tables beside them (Supabase's sign-in) | Email, phone number, the latest sign-in, and for each phone that is signed in the IP address and the kind of device | With the account. A session goes when its phone signs out. |
| `auth.audit_log_entries` | Who signed in and when, with the email | 30 days, and within the hour when the login is gone: `private.forget_old_sign_ins` (migration 0021) |
| Supabase's logs of requests | Time, IP address, kind of device, the address (URL) of the request | 1 day on the free plan, 7 on Pro ([prices](https://supabase.com/pricing)) |
| Supabase's backups | Everything | None on the free plan, 7 days on Pro |
| Expo | The push token and the words of a message, "only in memory and in message queues" ([source](https://docs.expo.dev/push-notifications/faq/)) | Section 5 of the spec |
| Apple and Google | The same, for a phone that is off | Up to four weeks (section 5 of the spec) |
| Twilio, once texting is on (section 23 of the spec) | The phone number and the words of each text, and what parents reply | Up to 13 months, unless the school turns it down ([source](https://help.twilio.com/articles/4410585868443-Data-Retention-and-Deletion-in-Twilio-Products)) |
| The phone | The sign-in, the push token, which view was open last, whether it was asked about messages | Until signing out, mostly (`thisPhone.ts`, `lastView.ts`) |

## What deleting an account does

`delete-my-account` and "Remove this login" both delete the row in `auth.users`. The database does the rest:

| Goes with it (`on delete cascade`) | Stays without the name (`on delete set null`) |
|---|---|
| `profiles`, `staff`, `guardians`, `class_teachers`, `push_tokens`, `push_tickets`, `messages` to this person, `announcement_reads`, `text_agreements` and the `texts` under them | `attendance.marked_by`, `recitations.recorded_by`, `grades.recorded_by`, `absence_reports.reported_by` and `decided_by`, `text_agreements.recorded_by` |

`supabase/tests/08_deleting_people.sql` tests most of this. Three things are easy to overlook: a **number that replied STOP** stays in `text_stops`, without a name. The **reason** that a parent wrote stays in `absence_reports`. And a **teacher's display name** stays in the day's records that other parents were sent, until those messages are deleted.

Deleting a **student** deletes every row about them.
