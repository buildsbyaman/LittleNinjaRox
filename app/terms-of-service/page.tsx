import type { Metadata } from "next";
import { PolicyPage } from "@/app/policy-pages";
import { publicPages } from "@/lib/site-seo";

export const metadata: Metadata = {
  title: publicPages.terms.label,
  description: publicPages.terms.description,
  alternates: { canonical: publicPages.terms.path },
};

export default function TermsOfServicePage() {
  return (
    <PolicyPage title="Terms of service" updated="December 12, 2026">
      <p>These terms apply when you use the LittleNinjaRox website, contact our team, or take part in a LittleNinjaRox program. By using these services, you agree to these terms on behalf of yourself and any child you are authorized to represent.</p>
      <h2>Parent and guardian responsibilities</h2>
      <p>You must be a parent or legal guardian, or have permission from one, to submit a child’s information. Please provide accurate details and keep your sign-in information secure.</p>
      <h2>Programs and safety</h2>
      <p>Parents and guardians are responsible for sharing relevant health, accessibility, and participation information with the program team. Follow the instructions provided by staff and coaches. Program activities may involve physical exercise and ordinary activity-related risks.</p>
      <h2>Registrations and communications</h2>
      <p>Submitting information through the website does not guarantee a place in a program. A registration is subject to availability and any program-specific instructions shared by LittleNinjaRox. We may use the contact details you provide to communicate about registrations and activities.</p>
      <h2>Payments, cancellations and refunds</h2>
      <p>Once a registration payment is successfully completed, the fee is non-refundable if you cancel or do not attend, except where a refund is required by applicable law or LittleNinjaRox agrees to issue one. Closing checkout without completing a payment does not create a paid registration.</p>
      <p>If you believe a payment was duplicated, charged in error, or not reflected in your registration, contact the LittleNinjaRox team with your payment reference. Payment disputes may also be raised through your bank or payment provider and will be handled under their rules and applicable law.</p>
      <h2>Acceptable use</h2>
      <p>Use the website lawfully and do not attempt to disrupt, damage, or gain unauthorized access to the website, accounts, or registration records.</p>
      <h2>Website content</h2>
      <p>Website content is provided to describe LittleNinjaRox and its programs. Schedules, activities, and other details may change. Contact the team for current program information.</p>
      <h2>Liability</h2>
      <p>To the extent permitted by applicable law, LittleNinjaRox is not responsible for indirect or consequential loss arising from use of the website. Nothing in these terms limits rights or responsibilities that cannot legally be limited.</p>
      <h2>Changes and contact</h2>
      <p>We may revise these terms as our services change. The date at the top of this page shows when they were last revised. For questions, contact the LittleNinjaRox team through the contact details shared with your program.</p>
    </PolicyPage>
  );
}
