import { Card, Typography, List, Space } from "antd";
import { Link } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";

const { Title, Paragraph, Text } = Typography;

function LegalContainer({
  badge,
  title,
  subtitle,
  children,
}: {
  badge: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <PublicLayout>
      <div style={{ maxWidth: 1140, margin: "0 auto", padding: "48px 20px 64px" }}>
        <div style={{ marginBottom: 28 }}>
          <div
            style={{
              display: "inline-block",
              padding: "4px 10px",
              borderRadius: 2,
              background: "rgba(37, 99, 235, 0.08)",
              border: "1px solid rgba(37, 99, 235, 0.25)",
              color: "#2563eb",
              fontSize: 12,
              fontWeight: 600,
              marginBottom: 10,
            }}
          >
            {badge}
          </div>
          <Title level={1} style={{ margin: "0 0 6px", fontWeight: 800 }}>
            {title}
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>{subtitle}</Text>
        </div>

        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          {children}
        </Space>
      </div>
    </PublicLayout>
  );
}

export function TermsPage() {
  return (
    <LegalContainer
      badge="Terms & Conditions"
      title="Terms of Service"
      subtitle="Last Updated: December 2026 • Governed by the Laws of India"
    >
      <Card>
        <Title level={5} style={{ marginTop: 0 }}>1. Acceptance of Terms &amp; Legal Entity</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          By registering, accessing, or using <strong>OPDHub</strong> (<code>https://opdhub.in</code>), a cloud clinic OPD queue,
          patient ledger, and billing platform developed and operated by <strong>Proficed</strong> (GSTIN:{" "}
          <code>24AQYPG5679D1ZD</code>, registered at Pramukh Lotus, C-204, PSY Rd, Sargasan, Gandhinagar, Gujarat 382419, India),
          you (&ldquo;Clinic&rdquo;, &ldquo;User&rdquo;) agree to be bound by these Terms of Service.
        </Paragraph>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>2. Nature of Service &amp; Clinical Disclaimer</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          OPDHub is a practice-management and billing software tool. OPDHub and Proficed do not provide medical advice, diagnosis,
          or healthcare services. All clinical notes, prescriptions, and billing entries remain solely the responsibility of the
          registered medical practitioner and clinic.
        </Paragraph>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>3. Subscriptions, Pricing &amp; Payments</Title>
        <ul style={{ paddingLeft: 20, margin: 0, lineHeight: 1.8 }}>
          <li><strong>14-Day Free Trial:</strong> New clinics receive 14 days of complimentary access with no payment card required.</li>
          <li><strong>Standard Plan:</strong> ₹999/month (for up to 2 active seats: 1 Doctor + 1 Receptionist), with automatic early-renewal discounts (up to 20% off) for 1, 3, 6, or 12-month renewals.</li>
          <li><strong>Payment Gateway:</strong> Online payments are processed securely via <strong>Razorpay</strong> (UPI, Credit/Debit Cards, NetBanking, Wallets). Subscriptions are activated only upon verified payment confirmation.</li>
        </ul>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>4. Data Ownership, Suspension &amp; Governing Law</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          Your clinic retains full ownership of all patient and billing records. Accounts whose trial or paid subscription expires
          enter read-restricted mode without deleting existing data until renewed. We reserve the right to suspend workspaces for
          fraudulent or abusive usage. These Terms are governed by the laws of India, with exclusive jurisdiction in Gandhinagar, Gujarat.
          Contact: <a href="mailto:hello@opdhub.in">hello@opdhub.in</a> | <a href="mailto:hello@proficed.com">hello@proficed.com</a>.
        </Paragraph>
      </Card>
    </LegalContainer>
  );
}

export function PrivacyPage() {
  return (
    <LegalContainer
      badge="Legal & Data Protection"
      title="Privacy Policy"
      subtitle="Last Updated: December 2026 • Compliant with Indian DPDP Act 2023"
    >
      <Card>
        <Title level={5} style={{ marginTop: 0 }}>1. Our Privacy Commitment</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          <strong>OPDHub</strong>, operated by <strong>Proficed</strong> (Pramukh Lotus, C-204, PSY Rd, Sargasan, Gandhinagar, Gujarat 382419;
          GSTIN: <code>24AQYPG5679D1ZD</code>), follows a strict <strong>Zero-Ad, Zero-Data-Selling</strong> policy. We never sell, rent,
          or share clinic or patient information with third-party advertisers or brokers.
        </Paragraph>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>2. Information We Collect</Title>
        <ul style={{ paddingLeft: 20, margin: 0, lineHeight: 1.8 }}>
          <li><strong>Account &amp; Clinic Profile:</strong> Clinic name, branch, address, doctor/staff names, email addresses, and salted/hashed passwords.</li>
          <li><strong>Operational Records:</strong> Patient demographics, visit queue entries, clinical notes, investigation catalogs, and generated bills entered by your clinic.</li>
          <li><strong>Media:</strong> Clinic logos uploaded for printed receipts, stored securely in Cloudflare R2 object storage.</li>
          <li><strong>Payment References:</strong> Razorpay Order IDs, Payment IDs, and subscription status. We do <strong>not</strong> collect or store card numbers, CVV, or UPI PINs.</li>
        </ul>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>3. Security, Backups &amp; Retention</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          All traffic is encrypted over HTTPS, workspaces are strictly tenant-isolated, and automated daily backups are maintained.
          Transactional emails (OTP verification, renewal reminders, payment receipts) are dispatched via ZeptoMail from{" "}
          <code>hello@opdhub.in</code>. Forms are protected by Google reCAPTCHA v3.
        </Paragraph>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>4. Data Portability &amp; Grievance Contact</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          Clinics can export bills and patient lists anytime via CSV/Excel. To request account deletion or raise a privacy concern under
          the DPDP Act 2023, write to <a href="mailto:hello@opdhub.in">hello@opdhub.in</a> or <a href="mailto:hello@proficed.com">hello@proficed.com</a>.
        </Paragraph>
      </Card>
    </LegalContainer>
  );
}

export function RefundPolicyPage() {
  return (
    <LegalContainer
      badge="Payments & Cancellations"
      title="Refund & Cancellation Policy"
      subtitle="Last Updated: December 2026 • Razorpay Merchant Compliant"
    >
      <Card>
        <Title level={5} style={{ marginTop: 0 }}>1. 14-Day Complimentary Trial</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          Every new clinic workspace receives an automatic <strong>14-day free trial</strong> with no payment required upfront,
          allowing full evaluation of OPDHub before purchasing a subscription.
        </Paragraph>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>2. Cancellation Policy</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          OPDHub subscriptions are prepaid for the duration you choose (1, 3, 6, or 12 months) with no forced auto-debit.
          You may choose not to renew at the end of your billing period, or deactivate your clinic workspace anytime from{" "}
          <strong>Settings → Account &amp; Security → Danger Zone</strong>.
        </Paragraph>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>3. 7-Day Refund Eligibility &amp; Processing Timeline</Title>
        <Paragraph style={{ marginBottom: 0 }}>
          If you experience a duplicate charge, accidental payment, or verified technical issue within <strong>7 calendar days</strong> of
          your subscription payment, email <a href="mailto:hello@opdhub.in">hello@opdhub.in</a> or{" "}
          <a href="mailto:hello@proficed.com">hello@proficed.com</a> with your registered email and Razorpay Order/Payment ID.
          Approved refunds are initiated within <strong>1–2 business days</strong> via <strong>Razorpay</strong> back to the original
          payment method and reflect in your bank/card statement within <strong>5–7 business days</strong>.
        </Paragraph>
      </Card>
    </LegalContainer>
  );
}

export function SitemapPage() {
  const routes = [
    { path: "/", label: "Home — OPDHub SaaS Overview & Pricing" },
    { path: "/about", label: "About OPDHub & Proficed" },
    { path: "/contact", label: "Contact, Address & Inquiry Form" },
    { path: "/login", label: "Sign In / Start 14-Day Free Trial" },
    { path: "/terms", label: "Terms and Conditions" },
    { path: "/privacy", label: "Privacy Policy" },
    { path: "/refund-policy", label: "Refund & Cancellation Policy" },
  ];

  return (
    <LegalContainer badge="Navigation" title="Sitemap" subtitle="All public pages on opdhub.in">
      <Card>
        <List
          dataSource={routes}
          renderItem={(item) => (
            <List.Item>
              <Link to={item.path}>{item.label}</Link>
            </List.Item>
          )}
        />
      </Card>
    </LegalContainer>
  );
}
