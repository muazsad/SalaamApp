# Paperwork for Salaam Institute

**Drafts for the school to read, correct and adopt. Not legal advice.** Nothing here has been published, submitted, registered or agreed to.

| File | What it is |
|---|---|
| [privacy-policy.md](privacy-policy.md) | The app's privacy policy, for the school's website and both app stores |
| [texting-terms.md](texting-terms.md) | The terms for texts, for the school's website and Twilio |
| [enrollment-consent.md](enrollment-consent.md) | The box parents sign on the enrollment form |
| [checklist.md](checklist.md) | What to sign up for, who does it, what it costs, how long it takes, and in what order |

**Start with the D-U-N-S number.** Both app stores need it. It is free, and the official pages say anything from 5 to 30 business days.

This repository is public. Fill in the blanks in the school's own copy, and never put the EIN, IRS letters, signed forms or real families' details here.

## Details the school must fill in

- Full legal name, exactly as on the IRS letter
- Street and mailing address, phone number, and an email on the school's own domain
- Who answers privacy questions
- Web addresses for the privacy policy, the texting terms, the account deletion page, and a picture of the blank enrollment form
- The email service that sends sign-in codes, once chosen
- Who maintains the app for the school
- Start dates for both pages
- How long to keep records (see below)

## Decisions for the school, or a lawyer (decide)

1. **Which student privacy rules apply** (A8 in the spec). See the next section. Ask a lawyer.
2. **How long to keep things:** a student's records after they leave, parents' accounts, and consent forms. The spec sets no time for any of these. For sent messages it suggests 30 days, and the app is set to that (A11 and section 5 of the spec). Confirm it or choose another number.
3. **Whether the policy's promises are right for the school,** above all: the companies it uses must agree to protect the information as well as the policy says, and parents may ask about mistake counts.
4. **The people who build the app** will be able to see real records in the live database. Decide who, and put it in a written agreement.
5. **Religion on the store forms.** Lesson records at an Islamic school can show a family's religion. Ask a lawyer how to answer both stores.
6. **Optional texts.** The drafts say that parents can enroll without agreeing to texts. Confirm this.
7. **Local or toll-free number.** The checklist gives both.
8. **Other languages.** The drafts are in English only. If some parents do not read English well, translate the consent box before anyone signs it.
9. **The older website** keeps more than the app does, such as birth dates and tuition. This policy does not cover it.

## Which privacy rules apply: what the official pages say

This is for the lawyer's starting point. It is not an answer.

| Rule | What the page says | What to check |
|---|---|---|
| **FERPA** (federal student records) | It covers schools that receive U.S. Department of Education funds. Private and religious K-12 schools generally do not ([source](https://studentprivacy.ed.gov/faq/which-educational-agencies-or-institutions-does-ferpa-apply)). | Does the school receive any of those funds? |
| **Massachusetts student records,** 603 CMR 23.00 | A "student" is someone in a public school. Private special education schools approved by the state are also covered ([source](https://www.doe.mass.edu/lawsregs/603cmr23.html?section=02)). | Is the school one of those? Students also attend an outside online school, which may have its own duties. |
| **COPPA** (children under 13 online) | It covers information collected online *from* children, by commercial services, and generally not nonprofits ([source](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions)). Students have no login here. | Keep it that way. Ask again before any student login. |
| **Massachusetts data breach law** | It covers a name together with a Social Security, driver's license or financial account number ([source](https://www.mass.gov/info-details/requirements-for-data-breach-notifications)). The app stores none of those. | The school's other records may be covered. |
| **Massachusetts Data Privacy Act** (S.2619) | Not law. Both chambers passed versions, and it was still with a conference committee on December 30, 2026 ([source](https://malegislature.gov/bills/194/s2619)). | Look again in 2027. |
| **Texting** (federal, FCC) | People must be able to stop texts, and a request must be honored within 10 business days ([rule](https://www.law.cornell.edu/cfr/text/47/64.1200)). Changed on November 25, 2026 ([notice](https://www.federalregister.gov/documents/2026/10/26/2026-21821/enhancing-the-ability-of-consumers-to-control-the-robocalls)). | The drafts follow the stricter reading: STOP ends everything, and parents can also just tell the school. |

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

## Things to add to the spec before those phases are built

The drafts promise these, or a reviewer will look for them. The spec does not have them yet, and it has not been changed here.

1. **Texts must name the school.** The spec's messages do not. With "Salaam Institute:" in front, the example message still fits in two billed parts. (Phase 8)
2. **Send a confirmation text** when a parent is added. Twilio requires one for any repeating texts. (Phase 8)
3. **After STOP, two things are needed to start again:** a new date in the app, and START from the parent's phone, because [Twilio blocks the number](https://www.twilio.com/docs/api/errors/21610) until then. (Phase 8)
4. **Turn down Twilio's storage.** It keeps message text for [up to 13 months unless you change it](https://help.twilio.com/articles/4410585868443-Data-Retention-and-Deletion-in-Twilio-Products). (Phase 8)
5. **Clear old messages and push tickets.** Done: section 5 of the spec, "What is kept, and for how long".
6. **A web page to ask for account deletion.** Google wants a link that works without the app. (Phase 7)

## What could not be checked

- The FCC's own summary page for schools would not open. The ruling itself ([FCC 16-88](https://docs.fcc.gov/public/attachments/FCC-16-88A1.pdf)) was read instead. FCC sites refuse some automated visitors, so open that link once yourself.
- Neither Apple nor Google says how long an organization account takes to approve.
- Whether the school already has a D-U-N-S number, 501(c)(3) status, accreditation or a working website.
