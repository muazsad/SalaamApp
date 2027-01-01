# Sign-up checklist: D-U-N-S, Twilio, Apple and Google

**For Salaam Institute.** Someone who may sign for the school has to do these. Nobody building the app can agree to terms, sign or pay for the school. Nothing here has been started or submitted.

Prices and times come from the official pages linked in each row, read on December 30, 2026. "Not stated" means the page gives no time.

**Do not put the EIN, IRS letters, signed forms or passwords in this repository. Anyone can read it.**

## The order

Start steps 1, 2 and 3 on the same day. Everything else waits for one of them.

```
1 Legal papers ─┬─> 3 D-U-N-S number ───────────────┬─> 6 Apple account ──┐
                │                                   └─> 7 Google account ─┴─> 8 Store forms, then review
2 Website and email ─> 4 Publish the pages ─> 5 Twilio registration
```

- **Start first: the D-U-N-S number.** Both stores need it, and it can be the longest wait.
- **The website is the other hold-up.** Twilio, Apple and Google all ask for one, and an address like `office@yourschool.org`.
- **Use one spelling everywhere.** The legal name and address must match the IRS letter in every form. A mismatch is a common reason to be turned down, and then you wait again.

## 1. Legal papers (nothing to wait for)

| | |
|---|---|
| **Needs** | The exact legal name, address and EIN as on the IRS letter (CP 575). Twilio says not to copy the name from a W-2 or W-9 ([source](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc/collect-business-info)). Lost it? Ask the IRS for letter 147C at 800-829-4933 ([source](https://www.irs.gov/businesses/employer-identification-number)). |
| | Whether the school is a 501(c)(3). Look it up in the [IRS search](https://www.irs.gov/charities-non-profits/search-for-tax-exempt-organizations). Some religious organizations are exempt but not listed there. This changes the Twilio choice in step 5 and Apple's fee waiver in step 6. |
| | Who signs for the school: name, job title, phone, and an email on the school's domain. |
| **Who** | School director or whoever keeps the school's papers |
| **Costs** | Free. An EIN is free too. |
| **Takes** | No wait if you have the letter. A brand-new EIN can take 30 to 90 days to reach the databases Twilio's partners check ([source](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc/collect-business-info)). |

## 2. Website and school email

| | |
|---|---|
| **Needs** | A public website on the school's own domain that shows the school's name and works without a login. Apple does not accept social media pages or sites with very little on them ([source](https://developer.apple.com/programs/enroll/)). |
| | An email address on that domain. Apple requires it, and Twilio says organizations should not use Gmail or Yahoo ([source](https://help.twilio.com/articles/11847054539547-A2P-10DLC-Campaign-Approval-Requirements)). |
| **Who** | School, with help from whoever runs its website |
| **Costs** | Depends on the provider. [SCHOOL TO FILL IN] |
| **Takes** | Up to the school |

## 3. D-U-N-S number

A free nine-digit business number from Dun & Bradstreet. Apple and Google use it to check that the school is real.

| | |
|---|---|
| **Needs** | Legal name, address, phone, head of the school, legal structure, year started, main activity, number of employees ([source](https://www.dnb.com/en-us/smb/duns/get-a-duns.html)). Keep the registration papers ready, because they may call. |
| **Who** | Someone who can answer for the school |
| **Costs** | Free. A faster service costs extra, and Apple says paying does not shorten the wait for numbers requested through its page ([source](https://developer.apple.com/help/account/membership/D-U-N-S/)). |
| **Takes** | **The official pages disagree.** Dun & Bradstreet: up to 30 business days, or up to 8 with the paid service. Apple's page: up to 5 business days, then up to 2 more before Apple can see it. Google: up to 30 days ([source](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en)). Plan for six weeks. |

- [ ] First **look the school up** from [Apple's D-U-N-S page](https://developer.apple.com/help/account/membership/D-U-N-S/). It may already have a number.
- [ ] If not, ask for one through the same page. It is free and gives the shortest official time.
- [ ] Check that it is recorded as a legal entity. Apple turns down trade names and branches.

## 4. Publish the privacy policy, the texting terms and the deletion page

| | |
|---|---|
| **Needs** | [privacy-policy.md](privacy-policy.md) and [texting-terms.md](texting-terms.md), filled in and approved by the school, each on its own public page. The consent box from [enrollment-consent.md](enrollment-consent.md) on the enrollment form, and a public picture of the blank form. |
| | [delete-account.md](delete-account.md) on a page of its own, once somebody at the school answers those requests. Google asks for this link ([source](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)). |
| **Who** | School approves. A lawyer should read both pages first. |
| **Costs** | Free, apart from the lawyer |
| **Takes** | Up to the school. Twilio reviews both pages, so do not register before they are live. |

## 5. Twilio

Three reviews, one after another. The school registers itself, not a developer's business.

| Review | Needs | Costs | Takes |
|---|---|---|---|
| **a. Business profile** | Steps 1 and 2 | Free | 72 hours or more ([source](https://www.twilio.com/docs/sms/a2p-10dlc/onboarding)) |
| **b. Brand** (who is texting) | Same legal name and EIN | **501(c)(3):** choose *Standard*, $46 once. **Otherwise:** *Low-Volume Standard*, $4.50 once | Usually minutes. Seven business days or more if a person has to check it ([source](https://www.twilio.com/docs/sms/a2p-10dlc/onboarding)) |
| **c. Campaign** (what is sent) | Step 4, a Twilio phone number, and the wording below | $15 for each review, not refunded. Then **501(c)(3):** $3 a month. **Otherwise:** $1.50 a month for *low-volume mixed*. The number is $1.15 a month | Up to 5 business days ([source](https://help.twilio.com/articles/11587910480155-A2P-10DLC-Campaign-Vetting-FAQ)) |

Fees: [registration](https://help.twilio.com/articles/1260803965530-What-pricing-and-fees-are-associated-with-the-A2P-10DLC-service-), [numbers and messages](https://www.twilio.com/en-us/sms/pricing/us), [nonprofits](https://help.twilio.com/articles/4405850570267-Nonprofit-and-Government-Guide-to-A2P-10DLC-Text-Messaging).

- **If the school is a 501(c)(3),** Twilio says to register as a *Standard* nonprofit brand, and only the *Charity / 501(c)(3)* campaign (or *Emergency*, which does not fit) will be offered. AT&T and T-Mobile then waive their per-text fees. Educational and religious organizations qualify if they are registered 501(c)(3)s ([source](https://help.twilio.com/articles/4402972441243-Special-Use-Cases-for-A2P-10DLC)).
- **Leave *K-12 Education* alone** unless Twilio advises it. It costs $10 a month, the carriers must approve it separately, and Twilio describes it as for one-to-one messages between a teacher and a parent.
- **Ask Twilio about one fee.** Its nonprofit guide mentions a one-time $50 T-Mobile fee. Its newer pricing page does not.
- **Sending costs** about $133 a year before carrier fees, for 40 families, 200 days, and a message the length of the example in the spec (16,000 billed parts at $0.0083). Carrier fees of $0.0035 to $0.005 a part would add about $56 to $80. Longer notes cost more.
- **Total wait, if nothing is turned down:** about three weeks at the longest stated times.

**Another way:** a toll-free number skips the brand and campaign reviews. Twilio says it reviews those requests within three business days ([source](https://www.twilio.com/docs/messaging/compliance/toll-free/api-onboarding)). It still needs an approved business profile, the EIN, a website and a picture of the consent form. The number is $2.15 a month. The spec assumes a local number, so this is the school's choice.

### Wording for the texting registration

Paste these in, with the blanks filled. Keep the square brackets around student and teacher names: Twilio does not want real people in the form.

**Description**

> Messages are sent by [SCHOOL TO FILL IN: full legal name] (Salaam Institute), a school in Springfield, Massachusetts, to parents and guardians who signed the texting section of the school's enrollment form. Messages tell them when their child is marked absent, and give the day's record of their child's Quran lessons. [SCHOOL TO CONFIRM: the day's record]

**How people sign up**

> Parents complete and sign the texting section of the school's paper enrollment form. They write their own mobile number, tick an empty box, sign and date it. The form says what is sent, how often, that message and data rates may apply, and how to reply HELP or STOP, and it links to the terms and privacy policy. Texts are optional and not needed to enroll. The school keeps the signed forms. Parents then receive a confirmation text. Blank form: [SCHOOL TO FILL IN: public web address of a picture of the form]

**Sample messages** (tick "includes phone numbers", not "includes links")

> Salaam Institute: [Student name], Wednesday 6 January. Sabaq: [passage]. Good. Sabaq para: [pages]. Passed with mistakes. Dhor 1: [portion]. To repeat. [Teacher name]: [note]. Reply STOP to opt out.

> Salaam Institute: [Student name] is absent today. If you think this is a mistake, please contact the school. Reply STOP to opt out.

> Salaam Institute: [Student name] is at school. Arrived late today.

**Confirmation text**

> Salaam Institute: You're signed up for texts about your child's school day, such as absences. Message frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to cancel.

**Reply to HELP**

> Salaam Institute ControlPad texts: for help, email [SCHOOL TO FILL IN: email] or call [SCHOOL TO FILL IN: phone number]. Message frequency varies. Msg & data rates may apply. Reply STOP to cancel.

**Reply to STOP**

> Salaam Institute: You are unsubscribed from ControlPad texts, including absence messages. No more texts will be sent. Questions? Call [SCHOOL TO FILL IN: phone number].

## 6. Apple Developer account

| | |
|---|---|
| **Needs** | Steps 1, 2 and 3. An Apple Account with two-factor sign-in, in the person's own legal name. That person must be allowed to sign contracts for the school, and Apple may ask for someone to confirm it ([source](https://developer.apple.com/help/account/membership/program-enrollment/)). |
| **Who** | School director, or a member of staff the director authorizes. Not a developer: the school enrolls, then adds the developers to its team. |
| **Costs** | $99 a year. **Ask for the fee waiver while enrolling, before paying.** Apple does not refund a fee already paid. It is for recognized nonprofits and accredited schools that sell nothing in their apps, and is confirmed each year ([source](https://developer.apple.com/help/account/membership/fee-waivers/)). |
| **Takes** | Not stated |

## 7. Google Play developer account

| | |
|---|---|
| **Needs** | Step 3, the school's website and phone number, a Google account, a government ID for the person, and an official document for the school that matches the form exactly. Google also checks the website and phone number ([source](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en), [source](https://support.google.com/googleplay/android-developer/answer/10841920?hl=en)). |
| | Choose an **organization** account. A new personal account must first run a test with 12 people for 14 days in a row ([source](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)). |
| **Who** | Same person as step 6, aged 18 or over |
| **Costs** | $25 once. Prepaid cards are not accepted, and the fee can be lost if the ID details are wrong ([source](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en)). |
| **Takes** | Not stated. Checking a payment method can take up to five days. |

**Google shows the school's legal name, address, D-U-N-S number, email and phone number to everyone.** Use the school's details, not someone's home.

## 8. Before the app goes to review (Phase 7)

- [ ] **Bundle ID chosen** by the school. It can never change.
- [ ] **Privacy policy linked** in both stores and inside the app. Apple requires both ([guideline 5.1.1](https://developer.apple.com/app-store/review/guidelines/)).
- [ ] **Delete account** works inside the app ([Apple](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion)) and from a web page ([Google](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)).
- [ ] **Two reviewer accounts** in a made-up class, with passwords that do not expire. Google does not accept one-time codes for reviewers ([source](https://support.google.com/googleplay/android-developer/answer/15748846?hl=en)).
- [ ] **Audience: adults.** On Google Play choose 18 and over, because only parents and staff use the app. Avoid pictures that make it look like an app for children ([source](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en)).
- [ ] **Apple: ask for an unlisted app.** Submit the finished app, say so in the review notes, then send the request form. Test versions are declined. Anyone with the link can download it, so the sign-in is what keeps people out ([source](https://developer.apple.com/support/unlisted-app-distribution)).
- [ ] **Data forms** filled in for both stores, as below. Costs nothing.

### Answers for the stores' data forms

Based on the spec. Check them against the finished app. Definitions: [Apple](https://developer.apple.com/app-store/app-privacy-details/), [Google](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).

| What the app has | Apple calls it | Google calls it |
|---|---|---|
| Names | Name | Name |
| Emails | Email Address | Email address |
| Phone numbers | Phone Number | Phone number |
| Attendance, lesson records, notes, school grades | Other User Content | Other user-generated content |
| The reason for an absence | **Ask a lawyer:** it can be about a child's health | **Ask a lawyer:** the same question |
| Account ID | User ID | User IDs |
| Push token | Device ID | Device or other IDs |
| Lessons at an Islamic school | **Ask a lawyer:** "Sensitive Info" includes religious beliefs | **Ask a lawyer:** check the same question |

For every row: collected, linked to the person, used to make the app work, not used for tracking or ads. For Google, also: encrypted on the way, people can ask for deletion, and not "shared", because the companies in the privacy policy work only for the school.
