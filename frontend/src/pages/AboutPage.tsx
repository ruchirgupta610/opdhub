import { useNavigate } from "react-router-dom";
import { BriefcaseMedical, Building2, LifeBuoy, Mail } from "lucide-react";
import { PublicLayout } from "../components/PublicLayout";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { ArrowRightIcon, BoxArrowUpRightIcon } from "../components/ArrowIcons";
import { Button, Panel } from "../components/ui/Primitives";

export default function AboutPage() {
  const navigate = useNavigate();
  const { user, clinic } = useAuth();
  const { isDark } = useTheme();
  const workspacePath = user
    ? user.role === "superadmin"
      ? "/admin"
      : clinic?.isExpired
      ? "/billing"
      : "/opd"
    : null;

  const credibilityItems = [
    {
      title: "Since 2011",
      desc: "15+ years of continuous software engineering and product delivery.",
    },
    {
      title: "Privately Held",
      desc: "Bootstrapped and independent—built for long-term clinic stewardship.",
    },
    {
      title: "India & US",
      desc: "Engineering hub in Gandhinagar, Gujarat alongside Proficed LLC (USA).",
    },
  ];

  const milestones = [
    {
      year: "2026",
      title: "Launch of OPDHub",
      desc: "Released OPDHub as a focused cloud OPD, patient ledger, and billing platform for clinics and diagnostic centers.",
    },
    {
      year: "2025",
      title: "US Expansion",
      desc: "Incorporated Proficed LLC in the United States alongside the Gandhinagar, India engineering hub.",
    },
    {
      year: "2021",
      title: "Rebrand to Proficed",
      desc: "Consolidated expanding software engineering and product operations under the Proficed parent identity.",
    },
    {
      year: "2013",
      title: "Corporate Incorporation",
      desc: "Formalized operations as Shakunsoft IT Solutions Pvt. Ltd. to govern long-term commercial and healthcare software delivery.",
    },
    {
      year: "2011",
      title: "Engineering Foundation",
      desc: "Began software engineering operations, building custom web platforms and core business systems.",
    },
  ];

  return (
    <PublicLayout>
      {/* Section 1: Hero */}
      <section style={{ background: "var(--bg)", borderBottom: "1px solid var(--border)", padding: "64px 0 48px" }}>
        <div className="ui-container" style={{ maxWidth: 960 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginBottom: 22,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 7,
                  background: "var(--accent)",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <BriefcaseMedical size={15} />
              </span>
              <span style={{ fontWeight: 800, fontSize: 16, letterSpacing: "-0.3px", color: "var(--ink)" }}>
                OPDHub
              </span>
            </span>

            <span style={{ color: "var(--subtle)", fontSize: 13, fontWeight: 500 }}>by</span>

            <img
              src={isDark ? "/proficed-logo-white.svg" : "/proficed-logo.svg"}
              alt="Proficed"
              style={{ height: 20, width: "auto", display: "block" }}
            />
          </div>

          <h1
            style={{
              fontSize: "clamp(28px, 4.4vw, 44px)",
              fontWeight: 800,
              margin: "0 0 16px",
              letterSpacing: "-0.8px",
              lineHeight: 1.15,
              maxWidth: 820,
              color: "var(--ink)",
            }}
          >
            Built for daily clinic clarity. Backed by 15 years of software engineering.
          </h1>

          <p
            style={{
              fontSize: 16.5,
              color: "var(--muted)",
              margin: "0 0 28px",
              maxWidth: 740,
              lineHeight: 1.65,
            }}
          >
            OPDHub is built and operated by Proficed—an independent technology group founded in 2011—giving
            independent clinics, polyclinics, and diagnostic centers a fast, dependable OPD workspace without bloated
            hospital ERP complexity.
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 44 }}>
            <Button size="lg" onClick={() => navigate(workspacePath || "/login?mode=signup")}>
              <span>{workspacePath ? "Back to Workspace" : "Start 14-Day Free Trial"}</span>
              <ArrowRightIcon size={14} />
            </Button>
            <Button size="lg" variant="secondary" onClick={() => navigate("/support")}>
              Visit Support
            </Button>
          </div>

          <div
            className="opd-about-credibility"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              borderTop: "1px solid var(--border)",
              paddingTop: 24,
              gap: 24,
            }}
          >
            {credibilityItems.map((item, idx) => (
              <div
                key={item.title}
                className="opd-about-cred-item"
                style={{
                  borderLeft: idx > 0 ? "1px solid var(--border)" : "none",
                  paddingLeft: idx > 0 ? 24 : 0,
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 800, color: "var(--ink)", marginBottom: 4 }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.55 }}>{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Product Intro, Company Intro & Milestones */}
      <section style={{ background: "var(--bg-subtle)", borderBottom: "1px solid var(--border)", padding: "64px 0" }}>
        <div className="ui-container" style={{ maxWidth: 1040 }}>
          <div
            className="opd-about-split"
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 0.85fr)",
              gap: 48,
              alignItems: "start",
            }}
          >
            {/* Left Column: Editorial Prose */}
            <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "var(--accent)",
                    letterSpacing: "0.8px",
                    marginBottom: 8,
                  }}
                >
                  THE PRODUCT
                </div>
                <h2 style={{ fontSize: "clamp(22px, 3vw, 28px)", fontWeight: 800, margin: "0 0 12px", letterSpacing: "-0.4px" }}>
                  Why we built OPDHub
                </h2>
                <p style={{ margin: 0, color: "var(--muted)", fontSize: 15, lineHeight: 1.7 }}>
                  Everyday clinics shouldn't have to choose between paper registers and heavy hospital ERPs. OPDHub
                  focuses purely on what runs a busy OPD smoothly—live reception-to-doctor token queues, organized
                  patient case histories, pending dues tracking, and clinic-branded receipts.
                </p>
              </div>

              <div style={{ height: 1, background: "var(--border)" }} />

              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "var(--accent)",
                    letterSpacing: "0.8px",
                    marginBottom: 8,
                  }}
                >
                  THE COMPANY
                </div>
                <h2 style={{ fontSize: "clamp(22px, 3vw, 28px)", fontWeight: 800, margin: "0 0 12px", letterSpacing: "-0.4px" }}>
                  About Proficed
                </h2>
                <p style={{ margin: "0 0 18px", color: "var(--muted)", fontSize: 15, lineHeight: 1.7 }}>
                  Founded in 2011 and privately held since inception, <strong>Proficed</strong> is a parent technology
                  and product group operating from Gandhinagar, Gujarat (India) alongside <strong>Proficed LLC</strong>{" "}
                  (USA). Led by Founder &amp; Managing Principal <strong>Ruchir Gupta</strong>, the engineering team
                  behind Proficed has architected 500+ software systems for 200+ global clients across healthcare,
                  fintech, and enterprise SaaS.
                </p>

                <a
                  href="https://proficed.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ui-btn ui-btn-secondary"
                  style={{ display: "inline-flex", alignItems: "center", gap: 7, textDecoration: "none" }}
                >
                  <span>Visit proficed.com</span>
                  <BoxArrowUpRightIcon size={13} />
                </a>
              </div>
            </div>

            {/* Right Column: Vertical Timeline */}
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "var(--accent)",
                  letterSpacing: "0.8px",
                  marginBottom: 8,
                }}
              >
                MILESTONES
              </div>
              <h3 style={{ fontSize: 20, fontWeight: 800, margin: "0 0 22px", letterSpacing: "-0.3px" }}>
                From Engineering Roots to OPDHub
              </h3>

              <div
                style={{
                  borderLeft: "2px solid var(--border-strong)",
                  marginLeft: 7,
                  paddingLeft: 22,
                  display: "flex",
                  flexDirection: "column",
                  gap: 22,
                }}
              >
                {milestones.map((m, idx) => (
                  <div key={m.year} style={{ position: "relative" }}>
                    <span
                      style={{
                        position: "absolute",
                        left: -29,
                        top: 4,
                        width: 12,
                        height: 12,
                        borderRadius: "50%",
                        background: idx === 0 ? "var(--accent)" : "var(--surface)",
                        border: `2px solid ${idx === 0 ? "var(--accent)" : "var(--border-strong)"}`,
                      }}
                    />
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: "var(--ink)", marginBottom: 4 }}>
                      <span style={{ color: "var(--accent)", fontFamily: "monospace" }}>{m.year}</span> · {m.title}
                    </div>
                    <div style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.55 }}>{m.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Support & Registered Details */}
      <section style={{ background: "var(--bg)", borderBottom: "1px solid var(--border)", padding: "64px 0" }}>
        <div className="ui-container" style={{ maxWidth: 1040 }}>
          <div style={{ marginBottom: 32 }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "var(--accent)",
                letterSpacing: "0.8px",
                marginBottom: 8,
              }}
            >
              SUPPORT &amp; ENTITY
            </div>
            <h2 style={{ fontSize: "clamp(22px, 3vw, 30px)", fontWeight: 800, margin: 0, letterSpacing: "-0.4px" }}>
              Direct, Accountable Support
            </h2>
          </div>

          <div className="ui-grid-3">
            <Panel>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 7,
                    background: "var(--bg-subtle)",
                    border: "1px solid var(--border)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Mail size={16} color="var(--accent)" />
                </span>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Support Desk</h3>
              </div>
              <p style={{ margin: "0 0 12px", color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6 }}>
                Email{" "}
                <a href="mailto:hello@opdhub.in" style={{ fontWeight: 600 }}>
                  hello@opdhub.in
                </a>{" "}
                for product or billing help. Typical response within 1 business day.
              </p>
              <Button size="sm" variant="secondary" onClick={() => navigate("/support")}>
                Open Support Page →
              </Button>
            </Panel>

            <Panel>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 7,
                    background: "var(--bg-subtle)",
                    border: "1px solid var(--border)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <LifeBuoy size={16} color="var(--accent)" />
                </span>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Clinic Onboarding</h3>
              </div>
              <p style={{ margin: 0, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6 }}>
                Guided help for clinic profile branding, receipt layout customization, staff accounts, and GST Tax
                Invoices.
              </p>
            </Panel>

            <Panel>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 7,
                    background: "var(--bg-subtle)",
                    border: "1px solid var(--border)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Building2 size={16} color="var(--accent)" />
                </span>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Registered Office (India)</h3>
              </div>
              <div style={{ color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6 }}>
                <strong style={{ color: "var(--ink)" }}>Proficed</strong>
                <br />
                Pramukh Lotus, C-204, PSY Rd, Sargasan, Gandhinagar, Gujarat 382419
                <div style={{ marginTop: 8, fontFamily: "monospace", fontSize: 12.5, color: "var(--ink)" }}>
                  GSTIN: 24AQYPG5679D1ZD
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </section>

      {/* Section 4: Closing Call-to-Action Band */}
      <section style={{ background: "var(--bg-subtle)", padding: "64px 0" }}>
        <div className="ui-container" style={{ maxWidth: 960 }}>
          <Panel
            style={{
              borderColor: "var(--accent)",
              background: "var(--surface)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 24,
                flexWrap: "wrap",
              }}
            >
              <div style={{ maxWidth: 540 }}>
                <h2 style={{ fontSize: "clamp(22px, 3vw, 28px)", fontWeight: 800, margin: "0 0 8px", letterSpacing: "-0.4px" }}>
                  Ready to streamline your clinic's daily OPD?
                </h2>
                <p style={{ margin: 0, color: "var(--muted)", fontSize: 14.5, lineHeight: 1.6 }}>
                  Start your 14-day free trial in 60 seconds. All features unlocked, multi-staff ready, and no credit
                  card required.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <Button size="lg" onClick={() => navigate(workspacePath || "/login?mode=signup")}>
                  <span>{workspacePath ? "Back to Workspace" : "Start 14-Day Free Trial"}</span>
                  <ArrowRightIcon size={14} />
                </Button>
                <Button size="lg" variant="secondary" onClick={() => navigate("/support")}>
                  Have a Question? Visit Support
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      </section>

      <style>{`
        @media (max-width: 860px) {
          .opd-about-split {
            grid-template-columns: minmax(0, 1fr) !important;
            gap: 36px !important;
          }
        }
        @media (max-width: 767px) {
          .opd-about-credibility {
            grid-template-columns: minmax(0, 1fr) !important;
            gap: 16px !important;
          }
          .opd-about-cred-item {
            border-left: none !important;
            padding-left: 0 !important;
            border-top: 1px solid var(--border);
            padding-top: 14px;
          }
          .opd-about-cred-item:first-child {
            border-top: none;
            padding-top: 0;
          }
        }
      `}</style>
    </PublicLayout>
  );
}
