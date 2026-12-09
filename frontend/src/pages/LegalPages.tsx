import React from "react";
import { Link } from "react-router-dom";
import { PublicLayout } from "../components/PublicLayout";
import { Badge, Panel } from "../components/ui/Primitives";

const LegalShell: React.FC<{ badge: string; title: string; updated: string; children: React.ReactNode }> = ({
  badge,
  title,
  updated,
  children,
}) => (
  <PublicLayout>
    <section style={{ padding: "52px 0" }}>
      <div className="ui-container" style={{ maxWidth: 880 }}>
        <Badge tone="blue" style={{ marginBottom: 12 }}>
          {badge}
        </Badge>
        <h1 style={{ fontSize: "clamp(26px, 4vw, 36px)", fontWeight: 800, margin: "0 0 8px" }}>{title}</h1>
        <p style={{ color: "var(--muted)", margin: "0 0 28px", fontSize: 13.5 }}>Last updated: {updated}</p>
        <Panel>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, lineHeight: 1.7, color: "var(--ink)", fontSize: 14.5 }}>
            {children}
          </div>
        </Panel>
      </div>
    </section>
  </PublicLayout>
);

export function TermsPage() {
  return (
    <LegalShell badge="LEGAL" title="Terms and Conditions" updated="December 2026">
      <p style={{ margin: 0 }}>
        Welcome to <strong>OPDHub</strong>, a clinic OPD management and billing software-as-a-service (SaaS) platform owned and operated by <strong>Proficed</strong> (Pramukh Lotus, C-204, PSY Rd, Sargasan, Gandhinagar, Gujarat 382419; GSTIN: 24AQYPG5679D1ZD).
      </p>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>1. Account & Clinic Eligibility</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          By registering a clinic workspace on OPDHub, you confirm that you are authorized to represent your medical practice or clinic and will provide accurate registration and contact details.
        </p>
      </div>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>2. Subscription & Billing</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          New clinics receive a 14-day free trial. Continued access after the trial requires an active paid subscription processed securely through Razorpay (₹999 per 30-day month, or 3, 6, and 12-month renewals with up to 20% early-renewal discount). All prices are final and inclusive of applicable taxes (no extra GST at checkout).
        </p>
      </div>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>3. Data Ownership & Acceptable Use</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          Your clinic retains full ownership of all patient records, clinical notes, and billing data. You agree not to misuse the platform, attempt unauthorized access across clinic tenants, or disrupt service availability.
        </p>
      </div>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>4. Governing Law</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          These terms are governed by the laws of India, with exclusive jurisdiction in the courts of Gandhinagar, Gujarat. For support, email <a href="mailto:hello@opdhub.in">hello@opdhub.in</a>.
        </p>
      </div>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell badge="PRIVACY" title="Privacy Policy" updated="December 2026">
      <p style={{ margin: 0 }}>
        Proficed (“we”, “our”) respects the privacy of every clinic, doctor, staff member, and patient whose records are managed inside OPDHub. Under India’s Digital Personal Data Protection Act, 2023 (DPDP Act), each registered clinic is the <strong>Data Fiduciary</strong> for its patient records, and Proficed acts strictly as a <strong>Data Processor</strong> storing and processing those records on the clinic’s instructions.
      </p>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>1. Information We Collect</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          We collect clinic account details (clinic name, email, phone, staff names), authentication credentials (hashed passwords, optional Google Sign-In, WebAuthn passkeys), and clinic operational data entered by your authorized staff.
        </p>
      </div>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>2. How We Protect Data & Sub-Processors</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          All traffic is transmitted over HTTPS. Workspaces are tenant-isolated on the backend, protected by JWT authentication, and backed up daily on Microsoft Azure and Cloudflare R2 with encryption at rest. Payment card/UPI details are handled exclusively by Razorpay and never stored on our servers. We rely on the following sub-processors to operate the service: <strong>Razorpay</strong> (payments), <strong>Google Sign-In & Google reCAPTCHA v3</strong> (authentication and bot protection), <strong>Zoho ZeptoMail</strong> (transactional emails), and <strong>Microsoft Azure & Cloudflare R2</strong> (cloud hosting and backups).
        </p>
      </div>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>3. Data Retention & Deletion</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          Clinics may export their patient and billing records at any time. Clinic doctors can immediately suspend/deactivate their workspace from <strong>Settings → Clinic Profile</strong>, or request permanent deletion by emailing <a href="mailto:hello@opdhub.in">hello@opdhub.in</a>.
        </p>
      </div>
    </LegalShell>
  );
}

export function RefundPolicyPage() {
  return (
    <LegalShell badge="BILLING POLICY" title="Cancellation & Refund Policy" updated="December 2026">
      <p style={{ margin: 0 }}>
        OPDHub offers a full-featured <strong>14-day free trial</strong> with no credit card required so clinics can evaluate the software thoroughly before purchasing.
      </p>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>1. Subscription Cancellations</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          You may choose not to renew your subscription at any time. Your clinic workspace remains accessible until the end of your current paid billing period.
        </p>
      </div>
      <div>
        <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>2. Refunds & Duplicate Charges</h3>
        <p style={{ margin: 0, color: "var(--muted)" }}>
          Subscription fees once paid are generally non-refundable. However, if you experience a duplicate payment, failed activation, or billing error, please write to <a href="mailto:hello@opdhub.in">hello@opdhub.in</a> with your Razorpay Payment ID within 7 days. Approved refunds are processed back to the original payment method within 5–7 business days.
        </p>
      </div>
    </LegalShell>
  );
}

export function SitemapPage() {
  const links = [
    { to: "/", label: "Home — OPDHub Clinic Management SaaS" },
    { to: "/about", label: "About OPDHub & Features" },
    { to: "/contact", label: "Contact & Support" },
    { to: "/login", label: "Sign In to Clinic Workspace" },
    { to: "/login?mode=signup", label: "Start 14-Day Free Trial" },
    { to: "/terms", label: "Terms and Conditions" },
    { to: "/privacy", label: "Privacy Policy" },
    { to: "/refund-policy", label: "Cancellation & Refund Policy" },
  ];

  return (
    <LegalShell badge="NAVIGATION" title="Sitemap" updated="December 2026">
      <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 10 }}>
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} style={{ fontWeight: 600 }}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </LegalShell>
  );
}
