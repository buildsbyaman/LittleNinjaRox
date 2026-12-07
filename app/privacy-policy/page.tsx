import type { Metadata } from "next";
import { PolicyPage } from "@/app/policy-pages";
import { publicPages } from "@/lib/site-seo";

export const metadata: Metadata = {
  title: publicPages.privacy.label,
  description: publicPages.privacy.description,
  alternates: { canonical: publicPages.privacy.path },
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage title="Privacy policy" updated="December 7, 2026">
      <p>LittleNinjaRox provides outdoor fitness and adventure programs for children. Anyone can browse the public website without an account. This policy explains how we handle Google sign-in data and registration information in the parent dashboard.</p>
      <h2>Google account data we access</h2>
      <p>The public site does not require a Google account. When you open the parent sign-in panel, your browser can connect to Google to load the sign-in service. If you choose a Google account, the app receives basic identity information for that account.</p>
      <p>When a parent or guardian chooses Sign in with Google, Google sends an identity token to LittleNinjaRox. Our server sends the token to Google to verify it. We use the Google account identifier, verified email address, display name, and profile picture URL when available. The app does not request access to Gmail, Google Drive, contacts, calendars, or photos stored in Google Photos.</p>
      <h2>How we use Google account data</h2>
      <p>We use the account identifier to recognize returning parents and the verified email address to find eligible registrations that were recorded with the same guardian email. Your name and profile picture help you recognize the account you signed in with. We use Google APIs for parent sign-in and identity verification only. The app does not use Google data for advertising, sell it, or use it to generate imagery or train AI models.</p>
      <h2>Child and guardian registration information</h2>
      <p>Linked registration records may include a child’s name, birth date, school, activity category, race details, and participation or consent information. They may also include guardian contact details, payment references and status, or health notes a guardian provided. The parent dashboard uses these records to show a signed-in parent their authorized registrations. Google sign-in does not collect these registration details or send them to Google.</p>
      <h2>Storage and sharing</h2>
      <p>After verification, the website stores your basic Google profile and session expiry in a signed cookie in your browser. The server uses the verified account identifier and email in database lookups for existing registrations. The sign-in flow does not save the Google identity token or create a new registration record. Google processes the token for verification, and our website host and database provider process information as needed to operate these features. Registration records are not public.</p>
      <h2>How we protect this information</h2>
      <p>The public site uses HTTPS. The session cookie is signed, sent only over HTTPS on the live site, and kept out of reach of page scripts. The server checks the session before showing any registration and limits results to records associated with the signed-in parent’s account or eligible older records with the same guardian email.</p>
      <h2>Google API Services User Data Policy</h2>
      <p>LittleNinjaRox’s use and transfer of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including its Limited Use requirements. We use the information to provide and secure the parent sign-in and registration features described here.</p>
      <h2>Retention and deletion</h2>
      <p>The session cookie expires after 14 days. Signing out or clearing your site cookies removes it from that browser. Existing program registrations are stored separately and are kept as needed to manage the program, respond to requests, or meet recordkeeping obligations. To request access, correction, or deletion of your or your child’s information, contact the LittleNinjaRox team using the contact details in your program or registration confirmation. Include your registration reference if available so we can find the appropriate record and verify your request.</p>
      <h2>Changes to this policy</h2>
      <p>We may update this policy as our services change. The date at the top of this page shows when it was last revised.</p>
    </PolicyPage>
  );
}
