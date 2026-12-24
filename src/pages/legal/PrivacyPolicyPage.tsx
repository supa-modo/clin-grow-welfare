import { Link } from "react-router-dom";
import {
  LegalContact,
  LegalList,
  LegalPage,
  LegalTable,
  type LegalSection,
} from "@/components/legal/LegalPage";

const sections: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who is responsible for your information",
    body: (
      <>
        <p>
          Clin-Grow Welfare Group ("the group", "we") decides why and how your
          information is used. In Kenya's Data Protection Act, 2019 this makes the
          group the data controller. The group is a voluntary, non-profit welfare
          group for current and former staff of the Centre for Research in
          Therapeutic Sciences (CREATES) at Strathmore University.
        </p>
        <p>
          Send privacy questions and requests to the Secretary, who keeps the
          members' register.
        </p>
        <LegalContact />
      </>
    ),
  },
  {
    id: "what-we-collect",
    title: "What we collect",
    body: (
      <>
        <LegalTable
          caption="Information the group collects"
          headings={["Type", "What it includes"]}
          rows={[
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
          ]}
        />
        <p>
          The app asks for your camera or photos only when you choose to add a
          profile picture. The portal and app do not collect your location or
          contact list, and they do not process payments or ask for your M-PESA or
          bank PIN.
        </p>
      </>
    ),
  },
  {
    id: "where-it-comes-from",
    title: "Where we get it, and what you must provide",
    body: (
      <>
        <p>
          Most of it comes from you, through the portal, the app or an official.
          Officials add records from meetings, payments and decisions. If you use
          Google sign-in, Google confirms your email address to us. Another member
          may give us your details if they name you as their beneficiary or
          dependant.
        </p>
        <p>
          We need your name, a phone number and a beneficiary's details to consider
          an application. The mobile app also requires your email and national ID
          number. You need an email address on record to get a member account. We
          cannot process an application, loan or claim without the information it
          depends on. Everything marked optional is your choice.
        </p>
        <p>
          If you give us someone else's details, please tell them, share this policy
          with them, and give us only what is needed.
        </p>
      </>
    ),
  },
  {
    id: "how-we-use-it",
    title: "Why we use it",
    body: (
      <>
        <p>
          The law requires a valid reason for each use of your information. These are
          ours.
        </p>
        <LegalTable
          caption="Purposes and legal reasons"
          headings={["Purpose", "Legal reason"]}
          rows={[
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
            [
              "Sending notices, reminders, receipts and account messages",
              "Your membership agreement",
            ],
            [
              "Auditing accounts, preventing fraud and keeping the service secure",
              "The group's legitimate interests, and legal duties where they apply",
            ],
            [
              "Showing your profile photo and linking a Google account",
              "Your consent, given when you choose to use them",
            ],
          ]}
        />
        <p>
          We do not sell your information, use it for advertising, or use it for a
          new, unrelated purpose without asking you first.
        </p>
      </>
    ),
  },
  {
    id: "sensitive-information",
    title: "Health, family and other sensitive information",
    body: (
      <>
        <p>
          Kenyan law gives extra protection to information about health, marital
          status, property and family, including the names of your children, parents
          or spouse. We hold some of this in beneficiary and dependant records and in
          welfare claims.
        </p>
        <p>
          We use it only to run your membership and to decide and pay claims.
          Officials who handle it must keep it confidential. Please send only what
          supports your claim, and cover medical details that are not needed. Avoid
          putting private medical details in a meeting apology. A general reason is
          enough.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        Members must be at least 18. We hold a child's details only when a member
        names the child as a beneficiary or dependant, or in a claim. The member must
        be the child's parent or guardian, or have that person's permission. A parent
        or guardian can use the rights in this policy for the child.
      </p>
    ),
  },
  {
    id: "who-can-see-it",
    title: "Who can see it",
    body: (
      <>
        <h3>Other members</h3>
        <p>
          You can open only your own profile, statements, loans and claims in the
          portal and app. Meeting minutes are different. Members can download the
          minutes of closed meetings, which can name members and show attendance,
          fines, contributions, repayments and loan applications. Members must keep
          them confidential.
        </p>
        <h3>Officials and auditors</h3>
        <p>
          The Chairperson, Secretary, Assistant Secretary, Treasurer, nominated
          signatory, auditors and system administrators can see what their role
          allows. The system limits access by role.
        </p>
        <h3>Companies that help us run the service</h3>
        <LegalList
          items={[
            "Hosting companies: Vercel delivers the web portal, and Akamai (Linode) hosts the server that holds our records.",
            "An email delivery company sends our notices, receipts and password messages. If we send text messages, a text message company receives your phone number and the message.",
            "Google signs you in if you choose Google sign-in. The web portal also loads its fonts from Google, which receives your IP address when it does.",
            "Technicians who maintain the system may see records when they fix a problem.",
          ]}
        />
        <h3>Others</h3>
        <LegalList
          items={[
            "The group's bank or other financial institution, which may ask for members' identification documents, minutes and resolutions.",
            "Your beneficiary, for the payment due to them.",
            "Courts, police, regulators or legal advisers, where the law requires it or to make or defend a legal claim.",
          ]}
        />
        <p>
          The group also uses an official WhatsApp group for notices and votes.
          Members of that group can see your phone number and what you post, and
          WhatsApp's own privacy policy applies.
        </p>
      </>
    ),
  },
  {
    id: "google-sign-in",
    title: "Google sign-in",
    body: (
      <>
        <p>
          Google sign-in is optional. If you use it, we ask Google for your basic
          profile and email address. We use them only to confirm who you are and open
          your existing account.
        </p>
        <LegalList
          items={[
            "We store your Google account's ID, its email address and the date it was linked. We do not store your Google name or photo.",
            "We never receive your Google password, and we cannot read your Gmail, Drive, contacts or calendar.",
            "We do not share this information with others, except with the company hosting our records or where the law requires it. We do not use it for advertising or to train artificial intelligence.",
          ]}
        />
        <p>
          You can remove our access at any time in{" "}
          <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">
            your Google Account
          </a>{" "}
          and sign in with your password. Ask the Secretary if you also want the stored
          link deleted. Our use of information received from Google follows the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noreferrer"
          >
            Google API Services User Data Policy
          </a>
          , including its Limited Use requirements.
        </p>
      </>
    ),
  },
  {
    id: "outside-kenya",
    title: "Storage outside Kenya",
    body: (
      <p>
        Some of the companies named above store or handle information outside Kenya.
        Kenyan law allows this only with proper safeguards, where it is necessary for
        reasons the law recognises, or with your consent. You can ask the Secretary
        where your information is held and what safeguards apply.
      </p>
    ),
  },
  {
    id: "device-storage",
    title: "Cookies and storage on your device",
    body: (
      <>
        <p>We do not use advertising or analytics cookies. We do use:</p>
        <LegalList
          items={[
            "Your browser's storage, to keep you signed in to the portal for up to 7 days, remember your sign-in name if you tick “Remember me”, and save drafts and display choices.",
            "The phone's secure storage, to keep you signed in to the app for up to 30 days.",
            "One cookie during Google sign-in. It protects the sign-in and lasts no more than 10 minutes.",
          ]}
        />
        <p>
          Signing out ends your session. On a shared computer, sign out and leave
          “Remember me” unticked.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "How we protect it",
    body: (
      <>
        <LegalList
          items={[
            "Connections to the portal and server are encrypted.",
            "Passwords are stored in a form that cannot be read back, even by officials.",
            "Access depends on each person's role, and important changes are recorded.",
            "Repeated wrong passwords lock an account for a time.",
            "Changing your password signs out your other devices.",
          ]}
        />
        <p>
          No system is completely safe. If someone gains access to personal information
          without permission and there is a real risk of harm, we will tell the Data
          Commissioner within 72 hours of learning of it. We will also tell the people
          affected in writing within a reasonable time, as the law requires.
        </p>
      </>
    ),
  },
  {
    id: "how-long",
    title: "How long we keep it",
    body: (
      <>
        <p>
          We keep your information while you are a member. After you leave, we keep only
          what is still needed to settle balances, complete audits, support the group's
          accounts, deal with disputes or meet a legal duty. We then delete it or remove
          the details that identify you.
        </p>
        <p>
          Financial entries and minutes usually need to stay longer than contact
          details, photos and supporting documents. Deleted information can remain in
          backup copies until those copies are replaced.
        </p>
      </>
    ),
  },
  {
    id: "your-rights",
    title: "Your rights",
    body: (
      <>
        <LegalTable
          caption="Your rights and how quickly we must act"
          headings={["You can ask us to", "Time limit", "Cost"]}
          rows={[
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
          ]}
        />
        <p>
          You can also withdraw consent at any time. That does not affect what we did
          before. We may refuse a request where the law allows it, for example where a
          record is needed for the accounts or a legal claim. If we do, we will give you
          the reasons in writing.
        </p>
        <p>
          You can change your email and phone number, choose your notifications and ask
          for a beneficiary change in the portal or app. For anything else, contact the
          Secretary. We may need to check your identity first.
        </p>
        <h3>Decisions made by computer</h3>
        <p>
          The system calculates your loan limit from your savings and shares, along with
          other eligibility checks. It does not approve loans or welfare claims. People
          do. You can ask an official to explain or recheck a calculation.
        </p>
      </>
    ),
  },
  {
    id: "delete-account",
    title: "Deleting your account",
    body: (
      <>
        <p>
          To delete your Clin-Grow account, contact the Secretary using the details in
          section 1. Give your name and membership number, and say that you want your
          account deleted. You do not need the app to do this.
        </p>
        <LegalList
          items={[
            "We will confirm that the request is yours, close your sign-in access, and delete your profile photo, Google link and other details we no longer need.",
            "We will keep the financial records, minutes and other information we still need, as explained in section 12.",
            "Closing your account does not end your membership or cancel a loan. Leaving the group takes 3 months' written notice so that your contributions and dues can be settled.",
            "If you applied but were not admitted, you can ask us to delete your application.",
          ]}
        />
      </>
    ),
  },
  {
    id: "complaints",
    title: "Complaints",
    body: (
      <p>
        Please raise a concern with the Secretary or Chairperson first, so that we can
        put it right. You can also complain at any time to the Office of the Data
        Protection Commissioner through its{" "}
        <a href="https://www.odpc.go.ke/file-a-complaint" target="_blank" rel="noreferrer">
          complaints page
        </a>
        , by email at <a href="mailto:info@odpc.go.ke">info@odpc.go.ke</a>, or by post at
        P.O. Box 30920-00100, Nairobi.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We will update this page when our practices or the law change, and show the date
        the new version takes effect. We will tell members about important changes before
        they apply.
      </p>
    ),
  },
];

export function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <>
          <p>
            This policy explains what personal information Clin-Grow Welfare Group
            collects, why we need it, who can see it and what you can ask us to do with
            it. It covers the web portal, the Clin-Grow mobile app and the group's
            membership, meeting and financial records.
          </p>
          <p>
            It applies to members, applicants, officials, and the beneficiaries and
            dependants whose details members give us. Our{" "}
            <Link to="/terms">Terms and Conditions</Link> cover the use of the portal and
            app.
          </p>
        </>
      }
      sections={sections}
      other={{ to: "/terms", label: "Terms and Conditions" }}
    />
  );
}
