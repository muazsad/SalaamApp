# Paperwork for Salaam Institute

**Drafts for the school to read, correct and adopt. Not legal advice.** Nothing here has been published, submitted, registered or agreed to.

| File | What it is |
|---|---|
| [privacy-policy.md](privacy-policy.md) | The app's privacy policy, for the school's website and both app stores |
| [texting-terms.md](texting-terms.md) | The terms for texts, for the school's website and Twilio |
| [delete-account.md](delete-account.md) | How to have an account deleted, for the school's website and Google Play |
| [what-is-stored.md](what-is-stored.md) | For whoever changes the app: every column in the database, and the sentence of the policy about it |
| [enrollment-consent.md](enrollment-consent.md) | The box parents sign on the enrollment form |
| [checklist.md](checklist.md) | What to sign up for, who does it, what it costs, how long it takes, and in what order |

**Start with the D-U-N-S number.** Both app stores need it. It is free, and the official pages say anything from 5 to 30 business days.

This repository is public. Fill in the blanks in the school's own copy, and never put the EIN, IRS letters, signed forms or real families' details here.

## The three web pages

The policy, the terms and the deletion page are also drafts of web pages. This makes them, in `docs/paperwork/pages`, and lists every gap:

```sh
npm run pages
```

Open one of the `.html` files in a browser to read it. Correct the document, never the page. Git ignores the pages, no build of the app holds them, and each says "Draft, not published" on top. Section 22 of the spec says how they would be published.

Three marks stand for what is open:

- `[SCHOOL TO FILL IN: …]` is a detail that only the school has.
- `[SCHOOL TO CONFIRM: …]` is a promise or a number that the school has to agree to.
- `[NOT BUILT YET: …]` goes when texting works (Phase 8).

## Details the school must fill in

- Full legal name, exactly as on the IRS letter
- Street and mailing address, phone number, and an email on the school's own domain
- Who answers privacy questions, and who reads requests to delete an account
- The email service that sends sign-in codes, once chosen
- Who maintains the app for the school
- Start dates for the policy and the terms
- The times in the next section
- For the enrollment form and Twilio: the web addresses of the policy and the terms, and of a picture of the blank form

## Decisions for the school, or a lawyer (decide)

The suggestions are ours, not a lawyer's.

1. **Which student privacy rules apply** (A8 in the spec). See the next section. Ask a lawyer.
2. **How long to keep things.** The app only deletes the first two rows by itself. For the others the school promises something that an admin has to do by hand.

   | What | Suggestion | Why |
   |---|---|---|
   | Messages to parents | 30 days, as the app is set (A11 in the spec) | Long enough for "was I told?" |
   | Who signed in and when | 30 days, as the app is set (section 21 of the spec) | The same |
   | A student's records after they leave | One more school year, then "Delete for good" | They may come back, or a new school may ask. For comparison: Massachusetts public schools have to destroy everything but the transcript within seven years ([603 CMR 23.06](https://www.doe.mass.edu/lawsregs/603cmr23.html?section=all)). |
   | A parent's account after the last child leaves | 30 days, then "Remove this login" | Nothing new comes, and one more login is one more risk |
   | Signed texting forms | Four years after the last text | The general time for a claim under a federal law ([28 U.S.C. 1658](https://www.law.cornell.edu/uscode/text/28/1658)). Ask the lawyer. |
   | Answering a request to delete an account | 7 days | Google asks for "a reasonably quick period of time". It is one tap for an admin. |

3. **Whether the policy's promises are right for the school,** above all: the companies it uses must agree to protect the information as well as the policy says (Apple asks for that sentence), and parents may ask about mistake counts and about the lists for admins. Suggestion: read each company's data agreement before the real database is set up, and tell a parent who asks.
4. **The people who build the app** will be able to see real records in the live database. Decide who, and put it in a written agreement.
5. **Religion and health on the store forms.** Lesson records at an Islamic school can show a family's religion, and the reason for an absence can be about a child's health. Ask a lawyer how to answer both stores.
6. **Grades from the online school.** The teachers copy them by hand from GCVS. A Commonwealth virtual school is a public school ([603 CMR 52.02](https://www.mass.gov/doc/603-cmr-52-commonwealth-of-massachusetts-virtual-schools/download)), so the rules for public student records hold for it. Ask the lawyer whether parents have to agree in writing that Salaam Institute gets and keeps them. Suggestion: add a line to the enrollment form.
7. **Optional texts.** The drafts say that parents can enroll without agreeing to texts. Suggestion: keep it so. An agreement that nobody can refuse is a weak one.
8. **Local or toll-free number.** The checklist gives both.
9. **Other languages.** The drafts are in English only. If some parents do not read English well, translate the consent box before anyone signs it.
10. **The older website** keeps more than the app does, such as birth dates and tuition. This policy does not cover it.

## True only once it is done

The policy describes the school's own database, which does not exist yet. Before it is published:

- The database is a Supabase **Pro** project in the eastern United States, with migrations 0001 to 0021 and the Edge Functions. On the free plan there are no backups, and the logs last one day instead of seven.
- `keep_messages_days` is the number in the policy.
- The email service is chosen and named.
- Enhanced push security is on in the Expo account (README of the repository).

The texting terms, and every sentence about texts in the policy, also need this from Phase 8:

- Every text begins with the school's name.
- A text to confirm goes out when a parent is added, before any other. It gives the program's name, how often, "message and data rates may apply", HELP and STOP.
- STOP, END, CANCEL, QUIT, UNSUBSCRIBE and the others that Twilio knows end all texts to that number, and clear the date of the agreement in the app.
- HELP is answered with the school's email or phone number.
- Nobody without a date of agreement is texted, and a new number starts without one. The second half is built.
- A parent with the app gets the day's record there, and absences both ways.
- If anything else is texted later, such as announcements, the terms, the consent box and the Twilio registration change first.

## Which privacy rules apply: what the official pages say

This is for the lawyer's starting point. It is not an answer. Read again on January 1, 2027, some of them as copies that were saved in the days before.

| Rule | What the page says | What to check |
|---|---|---|
| **FERPA** (federal student records) | It covers schools that receive U.S. Department of Education funds. Private and religious K-12 schools generally do not ([source](https://studentprivacy.ed.gov/faq/which-educational-agencies-or-institutions-does-ferpa-apply)). | Does the school receive any of those funds? |
| **Massachusetts student records,** 603 CMR 23.00 | A "student" is someone in a public school. Private special education schools approved by the state are also covered ([source](https://www.doe.mass.edu/lawsregs/603cmr23.html?section=02)). | Is the school one of those? The online school that the students attend is a public one: see decision 6. |
| **COPPA** (children under 13 online) | It covers information collected online *from* children, by commercial services, and generally not nonprofits ([source](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions)). Students have no login here. Where it does hold, a policy has to say how long things are kept, and nothing may be kept forever ([16 CFR 312.4 and 312.10](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312), changed in 2025). | Keep it that way. Ask again before any student login. The draft names a time for everything all the same. |
| **Massachusetts data breach law** | It covers a name together with a Social Security, driver's license or financial account number ([source](https://www.mass.gov/info-details/requirements-for-data-breach-notifications)). The app stores none of those. | The school's other records may be covered. |
| **Massachusetts Data Privacy Act** (S.2619) | Not law. Both chambers passed versions, and it was still with a conference committee on January 1, 2027 ([source](https://malegislature.gov/bills/194/s2619)). | Look again in 2027. |
| **Texting** (federal, FCC) | People must be able to stop texts, and a request must be honored within 10 business days ([rule](https://www.law.cornell.edu/cfr/text/47/64.1200)). Since November 25, 2026, a school may let STOP end only the kind of text that it answers, and may name the only ways to stop ([notice](https://www.federalregister.gov/documents/2026/10/26/2026-21821/enhancing-the-ability-of-consumers-to-control-the-robocalls)). | The drafts give parents more than that: STOP ends everything, as Twilio does it anyway, and they can also just tell the school. |

## What the stores and Twilio ask of the three pages

Read on January 1, 2027.

| Who | What the pages need | Where it is |
|---|---|---|
| **Google Play,** [user data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) | The name of the school or the app, somebody to ask about privacy, what is collected, used and shared, how it is kept safe, how long it is kept and how it is deleted. A public web page, no PDF, with "privacy policy" in its title. | The policy |
| **Google Play,** [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) | A page that names the app, shows clearly how to ask, and does not send people back to the app. An email address is enough. It should say how long it takes. What is kept has to be disclosed. **The rule is for apps in which people can make an account.** Here an admin makes them, so it may not apply. Have the page anyway. | The deletion page |
| **Apple,** [guideline 5.1.1](https://developer.apple.com/app-store/review/guidelines/) | What is collected, how, and every use. That each company gives the same protection. How long things are kept, and how to take back an agreement or ask for deletion. A link in the app and in the store. | The policy. The link in the app comes when it is published. |
| **Twilio,** [campaign guide](https://help.twilio.com/articles/11847054539547-A2P-10DLC-Campaign-Approval-Requirements) | In the policy: what is collected, the sentence about SMS opt-in data word for word, the title, the registered name. In the terms: program name, what it is, rates, how often, a contact, HELP and STOP in bold, a link to the policy, the sentence about carriers. | The policy and the terms |
| **The carriers,** [CTIA's principles](https://api.ctia.org/wp-content/uploads/2023/05/230523-CTIA-Messaging-Principles-and-Best-Practices-FINAL.pdf) (May 2023, the latest found) | More than one way to stop, a text to confirm, and a record of who agreed to which words and when. | The terms, and the signed form |

## What the spec says, checked against the official pages

| Spec | Result |
|---|---|
| Apple $99 a year, with waivers for nonprofits and accredited schools | Right. Add: ask **while enrolling**, because Apple does not refund. |
| Google $25 once. Personal accounts need 12 testers for 14 days | Right |
| Both stores need a D-U-N-S number | Right. The spec gives no time, and the official pages disagree. |
| Twilio: 72 hours or more, then up to 5 business days | Right, but a **brand** review sits between them: usually minutes, sometimes 7 business days or more. |
| A rejection starts the wait again | Each new campaign review also costs $15. |
| About 16,000 texts a year for roughly $200, plus registration | Right: about $189 to $213, with carrier fees |
| Unlisted app: submit it finished, with a note, then send the form | Right |
| Apple often refuses public listings for one organization's app | Not found on the official pages read. Unlisted is still the safer plan. |
| Supabase Pro $25 a month, free projects pause after a week, two sign-in emails an hour | Right ([prices](https://supabase.com/pricing), [limits](https://supabase.com/docs/guides/auth/rate-limits)) |

## Still to add to the spec before texting is built (Phase 8)

1. **Texts must name the school.** The spec's messages do not. With "Salaam Institute:" in front, the example message still fits in two billed parts.
2. **Send a text to confirm** when a parent is added. Twilio requires one for any repeating texts.
3. **After STOP, two things are needed to start again:** a new date in the app, and START from the parent's phone, because [Twilio blocks the number](https://www.twilio.com/docs/api/errors/21610) until then. HELP may not be answered after STOP either ([source](https://www.twilio.com/docs/messaging/tutorials/advanced-opt-out)).
4. **Turn down Twilio's storage.** It keeps message text for [up to 13 months unless you change it](https://help.twilio.com/articles/4410585868443-Data-Retention-and-Deletion-in-Twilio-Products). Whatever it is set to belongs in the policy, under "How long we keep it".

## What could not be checked

- The FCC's own summary page for schools would not open. The ruling itself ([FCC 16-88](https://docs.fcc.gov/public/attachments/FCC-16-88A1.pdf)) was read instead. FCC sites refuse some automated visitors, so open that link once yourself.
- Neither Apple nor Google says how long an organization account takes to approve.
- Whether the school already has a D-U-N-S number, 501(c)(3) status, accreditation or a working website.
