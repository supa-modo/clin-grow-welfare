/**
 * Wording of the Privacy Policy and the Terms and Conditions.
 *
 * The web portal and the mobile app each hold a copy of this file:
 *   client/src/lib/legalContent.ts
 *   mobile/lib/legalContent.ts
 * Keep the two copies identical. Change one, then copy it over the other.
 */

/**
 * Facts the officials must confirm. Leave a value null until then: the pages
 * leave it out instead of showing a guess.
 */
type LegalDetails = {
  /** ISO date the Management Committee approved the pages. While null, both pages say they are drafts. */
  effectiveDate: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  /** The number on the group's registration certificate. */
  registrationNumber: string | null;
};

export const legalDetails: LegalDetails = {
  effectiveDate: "2026-12-12",
  contactEmail: "support@clingrowwelfare.com",
  contactPhone: "0790 193 402",
  registrationNumber: null,
};

export const draftNotice =
  "This is a draft. It takes effect once the Management Committee approves it.";

export const legalContact = {
  name: "The Secretary, Clin-Grow Welfare Group",
  address: "CREATES, Strathmore University, Ole Sangale Road, Nairobi, Kenya",
  note: "You can also speak to any official at a group meeting.",
};

/** Text can hold links written as [label](address). */
export type LegalBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "list"; items: string[] }
  | { type: "table"; caption: string; headings: string[]; rows: string[][] }
  | { type: "contact" };

export type LegalDocument = {
  title: string;
  intro: string[];
  sections: { id: string; title: string; blocks: LegalBlock[] }[];
};

export type LegalPageName = "privacy" | "terms";

/** Splits text into plain parts and links. */
export function legalTextParts(text: string): { text: string; href?: string }[] {
  return text
    .split(/(\[[^\]]+\]\([^)]+\))/)
    .filter(Boolean)
    .map((part) => {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      return link ? { text: link[1], href: link[2] } : { text: part };
    });
}

/** "In force from 5 January 2027", or null while the pages are drafts. */
export function legalEffectiveLine() {
  if (!legalDetails.effectiveDate) return null;
  const date = new Date(`${legalDetails.effectiveDate.slice(0, 10)}T12:00:00Z`);
  const months = [
    "January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December",
  ];
  return `In force from ${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export const legalDocuments: Record<LegalPageName, LegalDocument> = {
  privacy: {
    title: "Privacy Policy",
    intro: [
      "This policy explains what personal information Clin-Grow Welfare Group collects, why we need it, who can see it and what you can ask us to do with it. It covers the web portal, the Clin-Grow mobile app and the group's membership, meeting and financial records.",
      "It applies to members, applicants, officials, and the beneficiaries and dependants whose details members give us. Our [Terms and Conditions](/terms) cover the use of the portal and app.",
    ],
    sections: [
      {
        id: "who-we-are",
        title: "Who is responsible for your information",
        blocks: [
          {
            type: "paragraph",
            text: "Clin-Grow Welfare Group (\"the group\", \"we\") decides why and how your information is used. In Kenya's Data Protection Act, 2019 this makes the group the data controller. The group is a voluntary, non-profit welfare group for current and former staff of the Centre for Research in Therapeutic Sciences (CREATES) at Strathmore University.",
          },
          {
            type: "paragraph",
            text: "Send privacy questions and requests to the Secretary, who keeps the members' register.",
          },
          { type: "contact" },
        ],
      },
      {
        id: "what-we-collect",
        title: "What we collect",
        blocks: [
          {
            type: "table",
            caption: "Information the group collects",
            headings: ["Type", "What it includes"],
            rows: [
              [
                "Your membership",
                "Name, phone number, email address, national ID number, date of birth, department, whether you are current or former CREATES staff, who introduced you, membership number, status and joining date, and when you accepted the constitution. Some of these are optional.",
              ],
              [
                "Beneficiaries and dependants",
                "Their names, relationship to you, phone numbers, ID numbers and dates of birth where given, your notes, and documents you upload to support them.",
              ],
              [
                "Money records",
                "Registration fee, share capital, savings, welfare contributions, fines, loans, interest, repayments, share-outs, payment methods and payment references such as an M-PESA code.",
              ],
              [
                "Loan applications",
                "The amount and purpose, your eligibility calculation, decisions, and your acknowledgement of the loan agreement.",
              ],
              [
                "Welfare claims",
                "The type of claim, amount, your reasons and any supporting documents. These can reveal health, bereavement, birth or marriage details about you or your family.",
              ],
              [
                "Meetings",
                "Attendance, lateness, apologies and the reasons you give, contributions made, resolutions and minutes.",
              ],
              [
                "Your account",
                "A protected form of your password, sign-in times and method, failed sign-in attempts, notification choices, your linked Google account if you use one, and a profile photo if you add one.",
              ],
              [
                "Technical records",
                "Your internet (IP) address, the browser or app you use, the pages of our service that were requested, and a history of important actions such as changes to records and downloads.",
              ],
              [
                "Constitution suggestions",
                "Your suggestions, with your name, contact details and membership number.",
              ],
            ],
          },
          {
            type: "paragraph",
            text: "The app asks for your camera or photos only when you choose to add a profile picture. The portal and app do not collect your location or contact list, and they do not process payments or ask for your M-PESA or bank PIN.",
          },
        ],
      },
      {
        id: "where-it-comes-from",
        title: "Where we get it, and what you must provide",
        blocks: [
          {
            type: "paragraph",
            text: "Most of it comes from you, through the portal, the app or an official. Officials add records from meetings, payments and decisions. If you use Google sign-in, Google confirms your email address to us. Another member may give us your details if they name you as their beneficiary or dependant.",
          },
          {
            type: "paragraph",
            text: "We need your name, a phone number and a beneficiary's details to consider an application. The mobile app also requires your email and national ID number. You need an email address on record to get a member account. We cannot process an application, loan or claim without the information it depends on. Everything marked optional is your choice.",
          },
          {
            type: "paragraph",
            text: "If you give us someone else's details, please tell them, share this policy with them, and give us only what is needed.",
          },
        ],
      },
      {
        id: "how-we-use-it",
        title: "Why we use it",
        blocks: [
          {
            type: "paragraph",
            text: "The law requires a valid reason for each use of your information. These are ours.",
          },
          {
            type: "table",
            caption: "Purposes and legal reasons",
            headings: ["Purpose", "Legal reason"],
            rows: [
              [
                "Considering your application and keeping the members' register",
                "Steps you asked for before joining, and your membership agreement under the constitution",
              ],
              [
                "Recording contributions, fines, loans, repayments and share-outs",
                "Your membership and loan agreements",
              ],
              [
                "Deciding and paying welfare claims",
                "The rights and duties that you and the group have under the constitution",
              ],
              [
                "Paying your beneficiary if you die",
                "The rights and duties under the constitution, and the beneficiary's interests",
              ],
              [
                "Running meetings and publishing minutes to members",
                "The group's legitimate interest in open and accountable decisions",
              ],
              ["Sending notices, reminders, receipts and account messages", "Your membership agreement"],
              [
                "Auditing accounts, preventing fraud and keeping the service secure",
                "The group's legitimate interests, and legal duties where they apply",
              ],
              [
                "Showing your profile photo and linking a Google account",
                "Your consent, given when you choose to use them",
              ],
            ],
          },
          {
            type: "paragraph",
            text: "We do not sell your information, use it for advertising, or use it for a new, unrelated purpose without asking you first.",
          },
        ],
      },
      {
        id: "sensitive-information",
        title: "Health, family and other sensitive information",
        blocks: [
          {
            type: "paragraph",
            text: "Kenyan law gives extra protection to information about health, marital status, property and family, including the names of your children, parents or spouse. We hold some of this in beneficiary and dependant records and in welfare claims.",
          },
          {
            type: "paragraph",
            text: "We use it only to run your membership and to decide and pay claims. Officials who handle it must keep it confidential. Please send only what supports your claim, and cover medical details that are not needed. Avoid putting private medical details in a meeting apology. A general reason is enough.",
          },
        ],
      },
      {
        id: "children",
        title: "Children",
        blocks: [
          {
            type: "paragraph",
            text: "Members must be at least 18. We hold a child's details only when a member names the child as a beneficiary or dependant, or in a claim. The member must be the child's parent or guardian, or have that person's permission. A parent or guardian can use the rights in this policy for the child.",
          },
        ],
      },
      {
        id: "who-can-see-it",
        title: "Who can see it",
        blocks: [
          { type: "heading", text: "Other members" },
          {
            type: "paragraph",
            text: "You can open only your own profile, statements, loans and claims in the portal and app. Meeting minutes are different. Members can download the minutes of closed meetings, which can name members and show attendance, fines, contributions, repayments and loan applications. Members must keep them confidential.",
          },
          { type: "heading", text: "Officials and auditors" },
          {
            type: "paragraph",
            text: "The Chairperson, Secretary, Assistant Secretary, Treasurer, nominated signatory, auditors and system administrators can see what their role allows. The system limits access by role.",
          },
          { type: "heading", text: "Companies that help us run the service" },
          {
            type: "list",
            items: [
              "Hosting companies: Vercel delivers the web portal, and Akamai (Linode) hosts the server that holds our records, in Germany.",
              "Amazon Web Services sends our notices, receipts and password messages through its email service, Amazon SES. If we send text messages, a text message company receives your phone number and the message.",
              "Google signs you in if you choose Google sign-in. The web portal also loads its fonts from Google, which receives your IP address when it does.",
              "Technicians who maintain the system may see records when they fix a problem.",
            ],
          },
          { type: "heading", text: "Others" },
          {
            type: "list",
            items: [
              "The group's bank or other financial institution, which may ask for members' identification documents, minutes and resolutions.",
              "Your beneficiary, for the payment due to them.",
              "Courts, police, regulators or legal advisers, where the law requires it or to make or defend a legal claim.",
            ],
          },
          {
            type: "paragraph",
            text: "The group also uses an official WhatsApp group for notices and votes. Members of that group can see your phone number and what you post, and WhatsApp's own privacy policy applies.",
          },
        ],
      },
      {
        id: "google-sign-in",
        title: "Google sign-in",
        blocks: [
          {
            type: "paragraph",
            text: "Google sign-in is optional. If you use it, we ask Google for your basic profile and email address. We use them only to confirm who you are and open your existing account.",
          },
          {
            type: "list",
            items: [
              "We store your Google account's ID, its email address and the date it was linked. We do not store your Google name or photo.",
              "We never receive your Google password, and we cannot read your Gmail, Drive, contacts or calendar.",
              "We do not share this information with others, except with the company hosting our records or where the law requires it. We do not use it for advertising or to train artificial intelligence.",
            ],
          },
          {
            type: "paragraph",
            text: "You can remove our access at any time in [your Google Account](https://myaccount.google.com/connections) and sign in with your password. Ask the Secretary if you also want the stored link deleted. Our use of information received from Google follows the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including its Limited Use requirements.",
          },
        ],
      },
      {
        id: "outside-kenya",
        title: "Storage outside Kenya",
        blocks: [
          {
            type: "paragraph",
            text: "Our records are stored on a server in Germany, and some of the other companies named above also handle information outside Kenya. Kenyan law allows this only with proper safeguards, where it is necessary for reasons the law recognises, or with your consent. You can ask the Secretary what safeguards apply.",
          },
        ],
      },
      {
        id: "device-storage",
        title: "Cookies and storage on your device",
        blocks: [
          { type: "paragraph", text: "We do not use advertising or analytics cookies. We do use:" },
          {
            type: "list",
            items: [
              "Your browser's storage, to keep you signed in to the portal for up to 7 days, remember your sign-in name if you tick “Remember me”, and save drafts and display choices.",
              "The phone's secure storage, to keep you signed in to the app for up to 30 days.",
              "One cookie during Google sign-in. It protects the sign-in and lasts no more than 10 minutes.",
            ],
          },
          {
            type: "paragraph",
            text: "Signing out ends your session. On a shared computer, sign out and leave “Remember me” unticked.",
          },
        ],
      },
      {
        id: "security",
        title: "How we protect it",
        blocks: [
          {
            type: "list",
            items: [
              "Connections to the portal and server are encrypted.",
              "Passwords are stored in a form that cannot be read back, even by officials.",
              "Access depends on each person's role, and important changes are recorded.",
              "Repeated wrong passwords lock an account for a time.",
              "Changing your password signs out your other devices.",
            ],
          },
          {
            type: "paragraph",
            text: "No system is completely safe. If someone gains access to personal information without permission and there is a real risk of harm, we will tell the Data Commissioner within 72 hours of learning of it. We will also tell the people affected in writing within a reasonable time, as the law requires.",
          },
        ],
      },
      {
        id: "how-long",
        title: "How long we keep it",
        blocks: [
          {
            type: "paragraph",
            text: "We keep your information while you are a member. After you leave, we keep only what is still needed to settle balances, complete audits, support the group's accounts, deal with disputes or meet a legal duty. We then delete it or remove the details that identify you.",
          },
          {
            type: "paragraph",
            text: "Financial entries and minutes usually need to stay longer than contact details, photos and supporting documents. Deleted information can remain in backup copies until those copies are replaced.",
          },
        ],
      },
      {
        id: "your-rights",
        title: "Your rights",
        blocks: [
          {
            type: "table",
            caption: "Your rights and how quickly we must act",
            headings: ["You can ask us to", "Time limit", "Cost"],
            rows: [
              ["Give you a copy of your information", "7 days", "Free"],
              ["Correct information that is wrong, out of date or incomplete", "14 days", "Free"],
              ["Delete information we no longer need or may not keep", "14 days", "Free"],
              ["Limit how we use it while a concern is settled", "14 days", "Free"],
              ["Stop a use you object to", "14 days", "Free"],
              [
                "Send it to you or another organisation in a common electronic format",
                "30 days",
                "No more than what it costs us",
              ],
            ],
          },
          {
            type: "paragraph",
            text: "You can also withdraw consent at any time. That does not affect what we did before. We may refuse a request where the law allows it, for example where a record is needed for the accounts or a legal claim. If we do, we will give you the reasons in writing.",
          },
          {
            type: "paragraph",
            text: "You can change your email and phone number, choose your notifications and ask for a beneficiary change in the portal or app. For anything else, contact the Secretary. We may need to check your identity first.",
          },
          { type: "heading", text: "Decisions made by computer" },
          {
            type: "paragraph",
            text: "The system calculates your loan limit from your savings and shares, along with other eligibility checks. It does not approve loans or welfare claims. People do. You can ask an official to explain or recheck a calculation.",
          },
        ],
      },
      {
        id: "delete-account",
        title: "Deleting your account",
        blocks: [
          {
            type: "paragraph",
            text: "To delete your Clin-Grow account, contact the Secretary using the details in section 1. Give your name and membership number, and say that you want your account deleted. You do not need the app to do this.",
          },
          {
            type: "list",
            items: [
              "We will confirm that the request is yours, close your sign-in access, and delete your profile photo, Google link and other details we no longer need.",
              "We will keep the financial records, minutes and other information we still need, as explained in section 12.",
              "Closing your account does not end your membership or cancel a loan. Leaving the group takes 3 months' written notice so that your contributions and dues can be settled.",
              "If you applied but were not admitted, you can ask us to delete your application.",
            ],
          },
        ],
      },
      {
        id: "complaints",
        title: "Complaints",
        blocks: [
          {
            type: "paragraph",
            text: "Please raise a concern with the Secretary or Chairperson first, so that we can put it right. You can also complain at any time to the Office of the Data Protection Commissioner through its [complaints page](https://www.odpc.go.ke/file-a-complaint), by email at [info@odpc.go.ke](mailto:info@odpc.go.ke), or by post at P.O. Box 30920-00100, Nairobi.",
          },
        ],
      },
      {
        id: "changes",
        title: "Changes to this policy",
        blocks: [
          {
            type: "paragraph",
            text: "We will update this page when our practices or the law change, and show the date the new version takes effect. We will tell members about important changes before they apply.",
          },
        ],
      },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    intro: [
      "These are the rules for using the Clin-Grow Welfare Group web portal and mobile app, with a summary of the main rules of membership. Please read them with our [Privacy Policy](/privacy).",
    ],
    sections: [
      {
        id: "agreement",
        title: "What these terms cover",
        blocks: [
          {
            type: "paragraph",
            text: "These terms are between you and Clin-Grow Welfare Group (\"the group\", \"we\"). They apply when you use the web portal or mobile app, apply for membership, or take part in the group through them. If you do not agree with them, please do not use the portal or app. You can still deal with the group through its officials.",
          },
          {
            type: "paragraph",
            text: "The group's constitution governs membership, money, meetings and discipline. These terms summarise parts of it. If the two differ, the constitution and resolutions properly passed under it apply. Members can read the current constitution in the portal and app.",
          },
        ],
      },
      {
        id: "membership",
        title: "Applying for membership",
        blocks: [
          { type: "paragraph", text: "To become a member you must:" },
          {
            type: "list",
            items: [
              "be at least 18 years old and of sound mind;",
              "be a current or former member of CREATES staff at Strathmore University;",
              "be introduced by a registered member;",
              "be approved by the General Meeting;",
              "pay the registration fee, which is not refundable, and the minimum share capital; and",
              "accept the constitution.",
            ],
          },
          {
            type: "paragraph",
            text: "New members are registered in the first three months of the financial year, which runs from 1 January to 31 December.",
          },
          {
            type: "paragraph",
            text: "Sending an application does not make you a member. The number you receive is provisional until you are approved. The information you give must be true and complete.",
          },
        ],
      },
      {
        id: "your-account",
        title: "Your account",
        blocks: [
          {
            type: "list",
            items: [
              "Your account is for you alone. Keep your password private, and change the temporary password we send you as soon as you sign in.",
              "Keep your phone number and email up to date so that notices reach you.",
              "You can sign in with Google only if the group has turned it on and your Google email matches the one on your account.",
              "For safety, sessions end after 7 days on the portal and 30 days in the app. Several wrong passwords in a row lock the account for a time.",
              "Tell an official straight away if you lose your phone or think someone else has used your account.",
              "You are responsible for what you do through your account. You are not responsible for use you did not allow, unless you shared your sign-in details or failed to report a problem you knew about.",
            ],
          },
        ],
      },
      {
        id: "contributions",
        title: "Contributions",
        blocks: [
          { type: "paragraph", text: "The revised constitution sets these amounts:" },
          {
            type: "table",
            caption: "Contributions in the revised constitution",
            headings: ["Contribution", "Amount", "When"],
            rows: [
              ["Registration fee", "KES 1,000", "Once, on admission. Not refundable"],
              [
                "Share capital",
                "KES 500 to 5,000",
                "Within one month of the start of the financial year",
              ],
              [
                "Savings",
                "KES 250 to 1,000",
                "Every week, until at least 2 months before the Annual General Meeting",
              ],
              ["Welfare contribution", "KES 250", "Every month, within that month"],
            ],
          },
          {
            type: "paragraph",
            text: "Members may change amounts through the constitution's own process. The portal and app record payments but do not take them. Pay only through the channels the officials announce, and keep your proof of payment.",
          },
        ],
      },
      {
        id: "loans",
        title: "Loans",
        blocks: [
          {
            type: "paragraph",
            text: "Loans are for members only. The loan agreement you accept for each loan sets its terms. Under the revised constitution:",
          },
          {
            type: "list",
            items: [
              "You can apply after one month of membership.",
              "The most you can borrow is three times your total savings and shares.",
              "The least you can borrow is 70% of that maximum. Members may approve less when the money available is not enough.",
              "Loans follow a rotation register, so each member is offered a turn before anyone has a second one. Two members may agree to exchange turns.",
              "New loans stop on the last Thursday of September each year.",
              "Members approve loans at the weekly meeting. An eligibility figure in the portal or app is a guide and does not promise a loan.",
              "Interest is 10% a month and compounds. Unpaid interest is added to the balance, and the next interest is charged on the new total. The system counts a loan month as four weeks.",
              "Repayment is due within one month, and must not take longer than three. A loan that is rolled over within that time keeps attracting compound interest.",
              "A loan still unpaid after three months attracts a penalty of 20% in addition to the amount owed. The system currently adds this 20%, together with the 10% interest, for each four-week period after the third.",
              "Members who keep defaulting may be refused loans and face disciplinary or legal action.",
            ],
          },
          {
            type: "paragraph",
            text: "For example, a KES 10,000 loan costs KES 11,000 to clear after one month. If nothing is paid, the balance is KES 12,100 after two months and KES 13,310 after three, before any penalty.",
          },
          {
            type: "paragraph",
            text: "The loan agreement form also explains what happens to a balance if you leave your employer. Read the agreement in full before you accept it, and ask an official about anything that is unclear.",
          },
        ],
      },
      {
        id: "welfare",
        title: "Welfare claims",
        blocks: [
          {
            type: "paragraph",
            text: "The welfare fund is kept apart from savings and loans. The revised constitution provides:",
          },
          {
            type: "table",
            caption: "Welfare support in the revised constitution",
            headings: ["Event", "Support"],
            rows: [
              ["Hospitalisation", "KES 5,000 during the hospital stay"],
              ["Death of a member", "KES 20,000"],
              ["Death of a parent, spouse or child", "KES 15,000"],
              ["Newborn (member)", "KES 25,000"],
              ["Wedding (member)", "KES 15,000"],
              ["Other emergency", "An amount approved by members"],
            ],
          },
          {
            type: "paragraph",
            text: "Newborn and wedding support comes from equal contributions by members when the need arises. Only registered members who are up to date with the group's rules can benefit. The Management Committee decides claims and may ask for supporting documents. A false claim is gross misconduct.",
          },
        ],
      },
      {
        id: "meetings",
        title: "Meetings, notices and fines",
        blocks: [
          {
            type: "paragraph",
            text: "Meetings are normally held every Thursday from 5 pm to 6 pm. You agree to receive notices through the portal, app, email, text message or the group's official WhatsApp group. You can turn off some notifications, but you are still responsible for checking for notices.",
          },
          {
            type: "table",
            caption: "Fines in the revised constitution",
            headings: ["Reason", "Fine"],
            rows: [
              ["Arriving late or leaving before the end", "KES 100"],
              ["Absent with an apology", "KES 150"],
              ["Absent without an apology", "KES 200"],
              ["Not paying the weekly saving", "KES 250"],
            ],
          },
        ],
      },
      {
        id: "records",
        title: "Statements, share-outs and mistakes",
        blocks: [
          {
            type: "paragraph",
            text: "Check your statements and tell the Treasurer promptly if something looks wrong. We will correct proven mistakes, including any made in your favour.",
          },
          {
            type: "paragraph",
            text: "A share-out figure is an estimate until the Annual General Meeting approves it. New transactions, corrections and the audit can change it. Savings with the group are not a bank deposit, and we do not promise any level of return.",
          },
        ],
      },
      {
        id: "acceptable-use",
        title: "Using the service properly",
        blocks: [
          { type: "paragraph", text: "You must not:" },
          {
            type: "list",
            items: [
              "use another person's account or look for records you are not allowed to see;",
              "give false information or upload forged, unlawful or harmful files;",
              "try to break, overload or get around the security of the service;",
              "copy records in bulk or use them for business or advertising; or",
              "use the service to harass, threaten or defraud anyone.",
            ],
          },
        ],
      },
      {
        id: "confidentiality",
        title: "Confidentiality and privacy",
        blocks: [
          {
            type: "paragraph",
            text: "Minutes and other group records can contain personal and financial details about members. Keep them confidential and do not share them outside the group. The constitution treats unauthorised sharing as gross misconduct.",
          },
          {
            type: "paragraph",
            text: "Our [Privacy Policy](/privacy) explains how we use personal information and what rights you have. If you give us another person's details, you must be entitled to do so.",
          },
        ],
      },
      {
        id: "documents",
        title: "Documents you send and our content",
        blocks: [
          {
            type: "paragraph",
            text: "You keep your rights in the documents and photos you upload. You allow the group to store and use them to run your membership. The Clin-Grow name, logo, portal and app belong to the group or to those who license them to it. You may use them only for your membership.",
          },
        ],
      },
      {
        id: "availability",
        title: "Availability",
        blocks: [
          {
            type: "paragraph",
            text: "We try to keep the portal and app working and accurate, but they may sometimes be unavailable or out of date. A fault does not remove a payment or notice deadline. If a fault stops you from meeting one, tell an official as soon as you can so that it can be considered fairly. We may change or withdraw features.",
          },
        ],
      },
      {
        id: "liability",
        title: "Responsibility for loss",
        blocks: [
          {
            type: "paragraph",
            text: "As far as the law allows, the group is not responsible for loss caused by events outside its reasonable control, by a phone, network or outside service, or by your failure to protect your sign-in details.",
          },
          {
            type: "paragraph",
            text: "Nothing in these terms removes responsibility for fraud, for misuse of members' money, or for anything else the law does not allow us to exclude. It does not reduce your rights under the constitution, consumer law or data protection law.",
          },
        ],
      },
      {
        id: "ending",
        title: "Suspension and leaving the group",
        blocks: [
          {
            type: "paragraph",
            text: "We may limit an account to protect members' money or information, or during an investigation. Disciplinary action follows the constitution. You will be told the allegations in writing and given a chance to respond. You can appeal to the General Meeting within 14 days.",
          },
          {
            type: "list",
            items: [
              "To leave the group, give 3 months' written notice so that your contributions and dues can be settled.",
              "Membership may also end through expulsion or for other reasons in the constitution, including missing meetings or contributions for four consecutive sittings without a valid reason.",
              "If you die, your savings, shares and interest go to the beneficiary you named, after anything you owe the group is deducted. Keep your beneficiary up to date.",
              "What you owe stays payable after you leave.",
            ],
          },
          {
            type: "paragraph",
            text: "To delete only your online account, see [Deleting your account](/privacy#delete-account).",
          },
        ],
      },
      {
        id: "disputes",
        title: "Disputes and governing law",
        blocks: [
          {
            type: "paragraph",
            text: "Raise a dispute with the Management Committee first. If it is not settled, it goes to a General or Ordinary Meeting for a decision, as the constitution provides. The laws of Kenya apply to these terms. Nothing here stops you from going to a court or regulator where the law gives you that right.",
          },
        ],
      },
      {
        id: "changes",
        title: "Changes to these terms",
        blocks: [
          {
            type: "paragraph",
            text: "We may update these terms when the service, the constitution or the law changes. We will show the date the new version takes effect and tell members about important changes before they apply. Changes to the constitution itself need the vote it sets out.",
          },
        ],
      },
      { id: "contact", title: "Contact", blocks: [
          { type: "contact" },
        ] },
    ],
  },
};
