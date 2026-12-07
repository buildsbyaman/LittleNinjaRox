import type { Metadata } from "next";
import { PolicyPage } from "@/app/policy-pages";

export const metadata: Metadata = {
  title: "Privacy Policy · LittleNinjaRox",
  description: "How LittleNinjaRox handles information shared by parents and families.",
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage title="Privacy policy" updated="December 7, 2026">
      <p>LittleNinjaRox respects the privacy of children and their parents or guardians. This policy explains what information may be collected when you contact us, register a child, or sign in with Google.</p>
      <h2>Information you share</h2>
      <p>Depending on how you use our services, we may receive a parent or guardian’s name, email address and phone number, a child’s name and program details, and information you choose to provide about health, accessibility, or participation needs.</p>
      <h2>Google sign-in</h2>
      <p>If you choose Google sign-in, we receive basic account information such as your name, email address, and profile picture so we can identify your parent account. We use your email to connect registrations submitted with the same guardian email address.</p>
      <h2>How information is used</h2>
      <p>We use information to manage registrations, communicate with parents, support safe and appropriate participation, provide program updates, and maintain account security.</p>
      <h2>Sharing and storage</h2>
      <p>We do not sell personal information. Information may be processed by service providers that help us operate the website, authenticate accounts, or manage program records. We limit access to people who need it to provide these services.</p>
      <h2>Children’s information</h2>
      <p>Children’s details should be submitted by a parent or legal guardian. Parents and guardians can contact the LittleNinjaRox team to ask about access, correction, or deletion of information they provided.</p>
      <h2>Cookies and security</h2>
      <p>When you sign in, we use a secure session cookie to keep you logged in. We use reasonable safeguards to protect account and registration information, though no online service can guarantee absolute security.</p>
      <h2>Changes to this policy</h2>
      <p>We may update this policy as our services change. The date at the top of this page shows when it was last revised.</p>
    </PolicyPage>
  );
}
