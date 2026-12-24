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
    id: "agreement",
    title: "What these terms cover",
    body: (
      <>
        <p>
          These terms are between you and Clin-Grow Welfare Group ("the group", "we").
          They apply when you use the web portal or mobile app, apply for membership, or
          take part in the group through them. If you do not agree with them, please do
          not use the portal or app. You can still deal with the group through its
          officials.
        </p>
        <p>
          The group's constitution governs membership, money, meetings and discipline.
          These terms summarise parts of it. If the two differ, the constitution and
          resolutions properly passed under it apply. Members can read the current
          constitution in the portal and app.
        </p>
      </>
    ),
  },
  {
    id: "membership",
    title: "Applying for membership",
    body: (
      <>
        <p>To become a member you must:</p>
        <LegalList
          items={[
            "be at least 18 years old and of sound mind;",
            "be a current or former member of CREATES staff at Strathmore University;",
            "be introduced by a registered member;",
            "be approved by the General Meeting;",
            "pay the registration fee, which is not refundable, and the minimum share capital; and",
            "accept the constitution.",
          ]}
        />
        <p>
          New members are registered in the first three months of the financial year,
          which runs from 1 January to 31 December.
        </p>
        <p>
          Sending an application does not make you a member. The number you receive is
          provisional until you are approved. The information you give must be true and
          complete.
        </p>
      </>
    ),
  },
  {
    id: "your-account",
    title: "Your account",
    body: (
      <LegalList
        items={[
          "Your account is for you alone. Keep your password private, and change the temporary password we send you as soon as you sign in.",
          "Keep your phone number and email up to date so that notices reach you.",
          "You can sign in with Google only if the group has turned it on and your Google email matches the one on your account.",
          "For safety, sessions end after 7 days on the portal and 30 days in the app. Several wrong passwords in a row lock the account for a time.",
          "Tell an official straight away if you lose your phone or think someone else has used your account.",
          "You are responsible for what you do through your account. You are not responsible for use you did not allow, unless you shared your sign-in details or failed to report a problem you knew about.",
        ]}
      />
    ),
  },
  {
    id: "contributions",
    title: "Contributions",
    body: (
      <>
        <p>The constitution of May 2026 sets these amounts:</p>
        <LegalTable
          caption="Contributions in the May 2026 constitution"
          headings={["Contribution", "Amount", "When"]}
          rows={[
            ["Registration fee", "KES 1,000", "Once, on admission. Not refundable"],
            ["Share capital", "KES 500 to 5,000", "Within one month of the start of the financial year"],
            ["Savings", "KES 250 to 1,000", "Every week, until at least 2 months before the Annual General Meeting"],
            ["Welfare contribution", "KES 250", "Every month, within that month"],
          ]}
        />
        <p>
          Members may change amounts through the constitution's own process. The portal
          and app record payments but do not take them. Pay only through the channels the
          officials announce, and keep your proof of payment.
        </p>
      </>
    ),
  },
  {
    id: "loans",
    title: "Loans",
    body: (
      <>
        <p>
          Loans are for members only. The loan agreement you accept for each loan sets
          its terms. Under the constitution of May 2026:
        </p>
        <LegalList
          items={[
            "You can apply after one month of membership.",
            "The most you can borrow is three times your total savings and shares.",
            "Members approve loans at the weekly meeting. An eligibility figure in the portal or app is a guide and does not promise a loan.",
            "Interest is 10% a month and compounds. Unpaid interest is added to the balance, and the next interest is charged on the new total. The system counts a loan month as four weeks.",
            "Repayment is due within one month, and must not take longer than three. A loan that is rolled over within that time keeps attracting compound interest.",
            "A loan still unpaid after three months attracts a penalty of 20% in addition to the amount owed. The system currently adds this 20%, together with the 10% interest, for each four-week period after the third.",
            "Members who keep defaulting may be refused loans and face disciplinary or legal action.",
          ]}
        />
        <p>
          For example, a KES 10,000 loan costs KES 11,000 to clear after one month. If
          nothing is paid, the balance is KES 12,100 after two months and KES 13,310 after
          three, before any penalty.
        </p>
        <p>
          The loan agreement form also explains what happens to a balance if you leave
          your employer. Read the agreement in full before you accept it, and ask an
          official about anything that is unclear.
        </p>
      </>
    ),
  },
  {
    id: "welfare",
    title: "Welfare claims",
    body: (
      <>
        <p>
          The welfare fund is kept apart from savings and loans. The constitution of May
          2026 provides:
        </p>
        <LegalTable
          caption="Welfare support in the May 2026 constitution"
          headings={["Event", "Support"]}
          rows={[
            ["Hospitalisation", "KES 5,000 during the hospital stay"],
            ["Death of a member", "KES 20,000"],
            ["Death of a parent, spouse or child", "KES 15,000"],
            ["Newborn (member)", "KES 10,000"],
            ["Wedding (member)", "KES 15,000"],
            ["Other emergency", "An amount approved by members"],
          ]}
        />
        <p>
          Newborn and wedding support comes from equal contributions by members when the
          need arises. Only registered members who are up to date with the group's rules
          can benefit. The Management Committee decides claims and may ask for supporting
          documents. A false claim is gross misconduct.
        </p>
      </>
    ),
  },
  {
    id: "meetings",
    title: "Meetings, notices and fines",
    body: (
      <>
        <p>
          Meetings are normally held every Thursday from 5 pm to 6 pm. You agree to
          receive notices through the portal, app, email, text message or the group's
          official WhatsApp group. You can turn off some notifications, but you are still
          responsible for checking for notices.
        </p>
        <LegalTable
          caption="Meeting fines in the May 2026 constitution"
          headings={["Reason", "Fine"]}
          rows={[
            ["Arriving late or leaving before the end", "KES 100"],
            ["Absent with an apology", "KES 150"],
            ["Absent without an apology", "KES 200"],
          ]}
        />
      </>
    ),
  },
  {
    id: "records",
    title: "Statements, share-outs and mistakes",
    body: (
      <>
        <p>
          Check your statements and tell the Treasurer promptly if something looks wrong.
          We will correct proven mistakes, including any made in your favour.
        </p>
        <p>
          A share-out figure is an estimate until the Annual General Meeting approves it.
          New transactions, corrections and the audit can change it. Savings with the
          group are not a bank deposit, and we do not promise any level of return.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Using the service properly",
    body: (
      <>
        <p>You must not:</p>
        <LegalList
          items={[
            "use another person's account or look for records you are not allowed to see;",
            "give false information or upload forged, unlawful or harmful files;",
            "try to break, overload or get around the security of the service;",
            "copy records in bulk or use them for business or advertising; or",
            "use the service to harass, threaten or defraud anyone.",
          ]}
        />
      </>
    ),
  },
  {
    id: "confidentiality",
    title: "Confidentiality and privacy",
    body: (
      <>
        <p>
          Minutes and other group records can contain personal and financial details about
          members. Keep them confidential and do not share them outside the group. The
          constitution treats unauthorised sharing as gross misconduct.
        </p>
        <p>
          Our <Link to="/privacy">Privacy Policy</Link> explains how we use personal
          information and what rights you have. If you give us another person's details,
          you must be entitled to do so.
        </p>
      </>
    ),
  },
  {
    id: "documents",
    title: "Documents you send and our content",
    body: (
      <p>
        You keep your rights in the documents and photos you upload. You allow the group to
        store and use them to run your membership. The Clin-Grow name, logo, portal and app
        belong to the group or to those who license them to it. You may use them only for
        your membership.
      </p>
    ),
  },
  {
    id: "availability",
    title: "Availability",
    body: (
      <p>
        We try to keep the portal and app working and accurate, but they may sometimes be
        unavailable or out of date. A fault does not remove a payment or notice deadline. If
        a fault stops you from meeting one, tell an official as soon as you can so that it
        can be considered fairly. We may change or withdraw features.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Responsibility for loss",
    body: (
      <>
        <p>
          As far as the law allows, the group is not responsible for loss caused by events
          outside its reasonable control, by a phone, network or outside service, or by your
          failure to protect your sign-in details.
        </p>
        <p>
          Nothing in these terms removes responsibility for fraud, for misuse of members'
          money, or for anything else the law does not allow us to exclude. It does not
          reduce your rights under the constitution, consumer law or data protection law.
        </p>
      </>
    ),
  },
  {
    id: "ending",
    title: "Suspension and leaving the group",
    body: (
      <>
        <p>
          We may limit an account to protect members' money or information, or during an
          investigation. Disciplinary action follows the constitution. You will be told the
          allegations in writing and given a chance to respond. You can appeal to the General
          Meeting within 14 days.
        </p>
        <LegalList
          items={[
            "To leave the group, give 3 months' written notice so that your contributions and dues can be settled.",
            "Membership may also end through expulsion or for other reasons in the constitution, including missing meetings or contributions for four consecutive sittings without a valid reason.",
            "If you die, your savings, shares and interest go to the beneficiary you named, after anything you owe the group is deducted. Keep your beneficiary up to date.",
            "What you owe stays payable after you leave.",
          ]}
        />
        <p>
          To delete only your online account, see{" "}
          <Link to="/privacy#delete-account">Deleting your account</Link>.
        </p>
      </>
    ),
  },
  {
    id: "disputes",
    title: "Disputes and governing law",
    body: (
      <p>
        Raise a dispute with the Management Committee first. If it is not settled, it goes to
        a General or Ordinary Meeting for a decision, as the constitution provides. The laws of
        Kenya apply to these terms. Nothing here stops you from going to a court or regulator
        where the law gives you that right.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms when the service, the constitution or the law changes. We will
        show the date the new version takes effect and tell members about important changes before
        they apply. Changes to the constitution itself need the vote it sets out.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: <LegalContact />,
  },
];

export function TermsPage() {
  return (
    <LegalPage
      title="Terms and Conditions"
      intro={
        <p>
          These are the rules for using the Clin-Grow Welfare Group web portal and mobile app,
          with a summary of the main rules of membership. Please read them with our{" "}
          <Link to="/privacy">Privacy Policy</Link>.
        </p>
      }
      sections={sections}
      other={{ to: "/privacy", label: "Privacy Policy" }}
    />
  );
}
