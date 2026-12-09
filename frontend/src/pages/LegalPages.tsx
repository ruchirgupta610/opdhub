import { Card, Typography, List } from "antd";
import { Link } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";

const { Title, Paragraph } = Typography;

function LegalContainer({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <PublicLayout>
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "40px 20px 64px" }}>
        <Card>
          <Title level={2} style={{ marginTop: 0 }}>{title}</Title>
          <Paragraph type="secondary">Last updated: {updated}</Paragraph>
          {children}
        </Card>
      </div>
    </PublicLayout>
  );
}

export function TermsPage() {
  return (
    <LegalContainer title="Terms and Conditions" updated="December 2026">
      <Paragraph>
        Welcome to <strong>OPDHub</strong> (operated by <strong>Proficed</strong>, accessible at{" "}
        <code>https://opdhub.in</code>). By creating a clinic workspace or using our services, you agree to these Terms and Conditions.
      </Paragraph>
      <Title level={4}>1. Service Scope &amp; Subscription</Title>
      <Paragraph>
        OPDHub provides cloud-based OPD queue management, patient case history, billing, and receipt printing software for clinics.
        New clinics receive a 14-day free trial. Continued usage requires an active paid subscription (standard plan: ₹999/month for up to 2 active users).
      </Paragraph>
      <Title level={4}>2. Payments &amp; Billing</Title>
      <Paragraph>
        Online subscription payments are processed securely through <strong>Razorpay</strong> (supporting UPI, Credit/Debit Cards, NetBanking, and Wallets).
        Subscriptions are activated only upon verified payment confirmation. Early renewal discounts, if applicable, are calculated automatically at checkout.
      </Paragraph>
      <Title level={4}>3. Clinic Data &amp; Acceptable Use</Title>
      <Paragraph>
        You retain ownership of all patient and billing data entered into your clinic workspace. You are responsible for maintaining the confidentiality
        of your login credentials and complying with applicable local healthcare record regulations.
      </Paragraph>
      <Title level={4}>4. Suspension &amp; Termination</Title>
      <Paragraph>
        We reserve the right to suspend accounts for non-payment after trial/subscription expiry or for abusive/unauthorized activity.
        Expired workspaces preserve existing records in read-restricted state until renewed.
      </Paragraph>
      <Title level={4}>5. Contact</Title>
      <Paragraph>
        For legal or billing questions, contact <a href="mailto:hello@opdhub.in">hello@opdhub.in</a> or <a href="mailto:hello@proficed.com">hello@proficed.com</a>.
      </Paragraph>
    </LegalContainer>
  );
}

export function PrivacyPage() {
  return (
    <LegalContainer title="Privacy Policy" updated="December 2026">
      <Paragraph>
        <strong>OPDHub</strong> (a <strong>Proficed</strong> product) respects your privacy and is committed to protecting clinic and user information.
      </Paragraph>
      <Title level={4}>1. Information We Collect</Title>
      <Paragraph>
        We collect account details (clinic name, doctor/staff name, email address), clinic configuration (logo, contact details, investigation catalog),
        and operational records entered by your clinic. Payment transactions are processed by <strong>Razorpay</strong>; OPDHub does not store card numbers, CVV, or UPI PINs.
      </Paragraph>
      <Title level={4}>2. How We Use Information</Title>
      <Paragraph>
        Information is used strictly to operate your clinic workspace, dispatch transactional notifications (OTP codes, trial/renewal reminders, payment receipts via ZeptoMail),
        prevent abuse (via Google reCAPTCHA v3), and provide customer support.
      </Paragraph>
      <Title level={4}>3. Data Security &amp; Retention</Title>
      <Paragraph>
        All clinic records are logically isolated per clinic tenant, transmitted over HTTPS, and backed up daily. We do not sell or rent clinic or patient data to third parties.
      </Paragraph>
      <Title level={4}>4. Contact</Title>
      <Paragraph>
        For privacy inquiries or data deletion requests, email <a href="mailto:hello@opdhub.in">hello@opdhub.in</a>.
      </Paragraph>
    </LegalContainer>
  );
}

export function RefundPolicyPage() {
  return (
    <LegalContainer title="Refund & Cancellation Policy" updated="December 2026">
      <Title level={4}>1. Free Trial</Title>
      <Paragraph>
        Every new clinic receives a full-featured 14-day free trial with no payment required upfront, allowing you to evaluate OPDHub before subscribing.
      </Paragraph>
      <Title level={4}>2. Cancellation</Title>
      <Paragraph>
        OPDHub subscriptions are prepaid for the selected duration (1, 3, 6, or 12 months) with no automatic recurring charges. You may choose not to renew at any time, or deactivate your clinic from Settings.
      </Paragraph>
      <Title level={4}>3. Refund Eligibility &amp; Timeline</Title>
      <Paragraph>
        In case of duplicate payment, accidental overcharge, or verified technical inability to access the service within 7 days of purchase,
        write to <a href="mailto:hello@opdhub.in">hello@opdhub.in</a> with your Razorpay Order ID. Approved refunds are initiated within 1–2 business days
        via <strong>Razorpay</strong> to the original payment method and typically reflect within <strong>5–7 business days</strong> depending on your bank.
      </Paragraph>
    </LegalContainer>
  );
}

export function SitemapPage() {
  const routes = [
    { path: "/", label: "Home — OPDHub SaaS Overview & Pricing" },
    { path: "/about", label: "About OPDHub & Proficed" },
    { path: "/contact", label: "Contact & Inquiry Form" },
    { path: "/login", label: "Sign In / Start 14-Day Free Trial" },
    { path: "/terms", label: "Terms and Conditions" },
    { path: "/privacy", label: "Privacy Policy" },
    { path: "/refund-policy", label: "Refund & Cancellation Policy" },
  ];

  return (
    <LegalContainer title="Sitemap" updated="December 2026">
      <List
        dataSource={routes}
        renderItem={(item) => (
          <List.Item>
            <Link to={item.path}>{item.label}</Link>
          </List.Item>
        )}
      />
    </LegalContainer>
  );
}
