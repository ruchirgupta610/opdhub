import { Button, Card, Col, Collapse, Grid, Row, Space, Typography } from "antd";
import {
  CheckCircleFilled,
  MedicineBoxOutlined,
  PrinterOutlined,
  SafetyCertificateFilled,
  TeamOutlined,
  ThunderboltOutlined,
  LockOutlined,
  CloudServerOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";
import { useTheme } from "../context/ThemeContext";
import { ArrowRightIcon, BoxArrowUpRightIcon } from "../components/ArrowIcons";

const { Title, Paragraph, Text } = Typography;
const { useBreakpoint } = Grid;

export default function LandingPage() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const whyCards = [
    {
      icon: <MedicineBoxOutlined style={{ fontSize: 20, color: "#2563eb" }} />,
      bg: "rgba(37, 99, 235, 0.08)",
      title: "Foyer-to-Cabin Queue Flow",
      desc: "Receptionists register patients and assign tokens in seconds. Doctors see the live cabin queue, record clinical notes, and send bills straight to collection.",
    },
    {
      icon: <LockOutlined style={{ fontSize: 20, color: "#10b981" }} />,
      bg: "rgba(16, 185, 129, 0.08)",
      title: "Tenant-Isolated & Backed Up",
      desc: "Every clinic workspace is strictly isolated with role-based permissions, encrypted JWT sessions, and automated daily SQLite + Cloudflare R2 off-site backups.",
    },
    {
      icon: <CloudServerOutlined style={{ fontSize: 20, color: "#6366f1" }} />,
      bg: "rgba(99, 102, 241, 0.08)",
      title: "Zero Hardware Lock-In",
      desc: "Runs cleanly in any clinic desktop, laptop, or tablet browser with instant light/dark mode and thermal or A4 receipt printing.",
    },
  ];

  const capabilities = [
    {
      icon: <TeamOutlined style={{ fontSize: 18, color: "#2563eb" }} />,
      title: "Patient Cases & Dues Ledger",
      desc: "Group repeat visits under clinical cases, track full prescription history, and settle pending balances.",
    },
    {
      icon: <PrinterOutlined style={{ fontSize: 18, color: "#2563eb" }} />,
      title: "Branded Print Receipts",
      desc: "Include your clinic logo, doctor qualifications, and custom investigation catalog on every numbered bill.",
    },
    {
      icon: <ThunderboltOutlined style={{ fontSize: 18, color: "#2563eb" }} />,
      title: "Revenue & Mode Analytics",
      desc: "Monitor today's and monthly collections, Cash/UPI/Card breakdowns, and export CSV/Excel reports.",
    },
  ];

  const faqs = [
    {
      key: "1",
      label: "How does the 14-day free trial work?",
      children: "Sign up in 60 seconds with your clinic name and email — no credit card required. You get full access for 14 days for 1 Doctor and 1 Receptionist.",
    },
    {
      key: "2",
      label: "What happens if I renew before my plan expires?",
      children: "Early renewals automatically stack onto your existing expiry date and unlock up to 20% off (20% for 30+ days remaining, 12% for 15+, 8% for 7+, 5% for 1+).",
    },
    {
      key: "3",
      label: "Can I control what my receptionist can edit or delete?",
      children: "Yes. From Settings → Staff & Permissions, the clinic doctor can toggle whether receptionists are allowed to edit or delete existing bills.",
    },
    {
      key: "4",
      label: "What happens to my patient data if my subscription expires?",
      children: "Your data is never deleted on expiry. Live OPD operations pause until you renew via Razorpay, after which everything resumes immediately.",
    },
  ];

  return (
    <PublicLayout>
      {/* HERO SECTION */}
      <section
        style={{
          padding: "56px 20px 64px",
          borderBottom: "1px solid var(--color-border)",
          background: "var(--color-bg)",
        }}
      >
        <div style={{ maxWidth: 1140, margin: "0 auto", textAlign: "center" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: isMobile ? "5px 12px" : "6px 14px",
              borderRadius: 2,
              background: "rgba(37, 99, 235, 0.08)",
              border: "1px solid rgba(37, 99, 235, 0.25)",
              color: "#2563eb",
              fontSize: isMobile ? 11.5 : 12.5,
              fontWeight: 600,
              marginBottom: 22,
              maxWidth: "100%",
            }}
          >
            <SafetyCertificateFilled style={{ flexShrink: 0 }} />
            <span>
              {isMobile
                ? "Clinic OPD & Billing • 14-Day Free Trial"
                : "Modern Clinic OPD & Billing • 14-Day Free Trial • Role-Based Access"}
            </span>
          </div>

          <Title
            level={1}
            style={{
              fontSize: "clamp(32px, 5vw, 54px)",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              maxWidth: 820,
              margin: "0 auto 16px",
            }}
          >
            Run Your Clinic OPD with{" "}
            <span style={{ color: "#2563eb" }}>Clarity &amp; Speed</span>.
          </Title>

          <Paragraph
            style={{
              fontSize: 16.5,
              color: "var(--color-muted)",
              maxWidth: 660,
              margin: "0 auto 28px",
              lineHeight: 1.65,
            }}
          >
            Manage live token queues, patient case histories, branded receipts, and account dues in one fast,
            clutter-free workspace built for doctors and receptionists.
          </Paragraph>

          <Space size={12} wrap style={{ justifyContent: "center", marginBottom: 14 }}>
            <Button
              type="primary"
              size="large"
              className="btn-arrow"
              onClick={() => navigate("/login?mode=signup")}
              style={{ height: 44, paddingInline: 26, fontWeight: 700 }}
            >
              <span>Start 14-Day Free Trial</span>
              <ArrowRightIcon />
            </Button>
            <Button
              size="large"
              onClick={() => navigate("/login")}
              style={{ height: 44, paddingInline: 24, fontWeight: 600 }}
            >
              Sign In
            </Button>
          </Space>

          <div style={{ fontSize: 13, color: "var(--color-muted)", marginBottom: 40 }}>
            Setup in 60 seconds &bull; No credit card required &bull; 2 seats included
          </div>

          {/* Crisp Dark Browser Mockup (SpendVault-style) */}
          <div
            style={{
              maxWidth: 880,
              margin: "0 auto",
              borderRadius: 2,
              overflow: "hidden",
              border: "1px solid var(--color-border)",
              background: "#0b0f19",
              textAlign: "left",
            }}
          >
            <div
              style={{
                height: 38,
                background: "#111827",
                padding: "0 14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                borderBottom: "1px solid #1e293b",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ef4444", display: "block" }} />
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#f59e0b", display: "block" }} />
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#10b981", display: "block" }} />
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  color: "#94a3b8",
                  fontFamily: "monospace",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  minWidth: 0,
                  textAlign: "center",
                  flex: 1,
                }}
              >
                {isMobile ? "opdhub.in/opd" : "https://opdhub.in/opd • Live Clinic Desk"}
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 11.5,
                  color: "#34d399",
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                }}
              >
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#34d399", display: "block" }} />
                <span>Active</span>
              </div>
            </div>

            <div style={{ padding: 20 }}>
              <Row gutter={[14, 14]}>
                <Col xs={24} sm={8}>
                  <div style={{ padding: 16, background: "#111827", border: "1px solid #1e293b", borderRadius: 2 }}>
                    <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, color: "#94a3b8", marginBottom: 4 }}>
                      Today&apos;s OPD Queue
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: "#f8fafc" }}>28 Patients</div>
                    <div style={{ fontSize: 12, color: "#34d399", marginTop: 4 }}>22 completed &bull; 6 waiting</div>
                  </div>
                </Col>
                <Col xs={24} sm={8}>
                  <div style={{ padding: 16, background: "#111827", border: "1px solid #1e293b", borderRadius: 2 }}>
                    <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, color: "#94a3b8", marginBottom: 4 }}>
                      Monthly Collection
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: "#f8fafc" }}>₹2,48,600.00</div>
                    <div style={{ fontSize: 12, color: "#60a5fa", marginTop: 4 }}>UPI 62% &bull; Cash 31% &bull; Card 7%</div>
                  </div>
                </Col>
                <Col xs={24} sm={8}>
                  <div style={{ padding: 16, background: "#111827", border: "1px solid #1e293b", borderRadius: 2 }}>
                    <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, color: "#94a3b8", marginBottom: 4 }}>
                      Pending Patient Dues
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: "#f8fafc" }}>₹6,450.00</div>
                    <div style={{ fontSize: 12, color: "#fbbf24", marginTop: 4 }}>4 accounts with open balance</div>
                  </div>
                </Col>
              </Row>
            </div>
          </div>
        </div>
      </section>

      {/* WHY OPDHUB */}
      <section
        style={{
          padding: "56px 20px",
          borderBottom: "1px solid var(--color-border)",
          background: "var(--color-surface-subtle)",
        }}
      >
        <div style={{ maxWidth: 1140, margin: "0 auto" }}>
          <div style={{ textAlign: "center", maxWidth: 640, margin: "0 auto 36px" }}>
            <Text style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#2563eb" }}>
              Why OPDHub
            </Text>
            <Title
              level={2}
              style={{
                marginTop: 6,
                marginBottom: 10,
                fontWeight: 800,
                fontSize: isMobile ? 22 : 32,
                lineHeight: 1.22,
              }}
            >
              Designed for Clarity, Speed, and Daily Reliability
            </Title>
            <Paragraph style={{ color: "var(--color-muted)", margin: 0 }}>
              Built for clinics that want fast patient throughput and accurate accounts without bloated hospital ERP complexity.
            </Paragraph>
          </div>

          <Row gutter={[20, 20]} style={{ marginBottom: 20 }}>
            {whyCards.map((c) => (
              <Col xs={24} md={8} key={c.title}>
                <Card style={{ height: "100%" }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 2,
                      background: c.bg,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: 14,
                    }}
                  >
                    {c.icon}
                  </div>
                  <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>{c.title}</Title>
                  <Paragraph style={{ margin: 0, color: "var(--color-muted)", lineHeight: 1.6 }}>{c.desc}</Paragraph>
                </Card>
              </Col>
            ))}
          </Row>

          <Row gutter={[20, 20]}>
            {capabilities.map((c) => (
              <Col xs={24} md={8} key={c.title}>
                <Card style={{ height: "100%" }}>
                  <Space align="start" size={12}>
                    <div style={{ marginTop: 2 }}>{c.icon}</div>
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>{c.title}</div>
                      <div style={{ fontSize: 13.5, color: "var(--color-muted)", lineHeight: 1.55 }}>{c.desc}</div>
                    </div>
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
        </div>
      </section>

      {/* PRICING & FAQ */}
      <section style={{ padding: "56px 20px", background: "var(--color-bg)" }}>
        <div style={{ maxWidth: 1140, margin: "0 auto" }}>
          <Row gutter={[32, 32]} align="top">
            <Col xs={24} lg={10}>
              <Card styles={{ body: { padding: 28 } }}>
                <Text style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, color: "#10b981" }}>
                  Transparent Pricing
                </Text>
                <Title level={2} style={{ margin: "6px 0 4px", fontWeight: 800 }}>
                  ₹999 <Text type="secondary" style={{ fontSize: 15, fontWeight: 500 }}>/ month</Text>
                </Title>
                <Paragraph style={{ color: "var(--color-muted)", marginBottom: 18 }}>
                  Includes 14-day free trial and up to <strong>20% early-renewal discount</strong>.
                </Paragraph>
                <Space direction="vertical" size={8} style={{ width: "100%", marginBottom: 22 }}>
                  {[
                    "2 Active Users (1 Doctor + 1 Receptionist)",
                    "Unlimited Patients, Cases, Visits & Bills",
                    "Custom Clinic Logo & Investigation Catalog",
                    "Revenue Analytics & CSV / Excel Export",
                    "Daily Automated Database + R2 Backups",
                  ].map((item) => (
                    <div key={item} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
                      <CheckCircleFilled style={{ color: "#10b981" }} />
                      <span>{item}</span>
                    </div>
                  ))}
                </Space>
                <Button type="primary" size="large" block onClick={() => navigate("/login?mode=signup")}>
                  Start 14-Day Free Trial
                </Button>
              </Card>
            </Col>

            <Col xs={24} lg={14}>
              <Text style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#2563eb" }}>
                Frequently Asked Questions
              </Text>
              <Title level={3} style={{ marginTop: 6, marginBottom: 18, fontWeight: 800 }}>
                Everything You Need to Know
              </Title>
              <Collapse items={faqs} defaultActiveKey={["1"]} />
            </Col>
          </Row>

          <Card style={{ marginTop: 40 }}>
            <Row gutter={[24, 20]} align="middle" justify="space-between">
              <Col xs={24} md={16}>
                <a
                  href="https://proficed.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", marginBottom: 10 }}
                  aria-label="Proficed"
                >
                  <img
                    src={isDark ? "/proficed-logo-white.svg" : "/proficed-logo.svg"}
                    alt="Proficed Logo"
                    style={{ height: 22, width: "auto", display: "block" }}
                  />
                </a>
                <Paragraph style={{ color: "var(--color-muted)", margin: 0, fontSize: 14.5, lineHeight: 1.65 }}>
                  OPDHub is built and operated by <strong>Proficed</strong>, a multi-venture company creating digital
                  products, systems, and brands. Visit{" "}
                  <a href="https://proficed.com/" target="_blank" rel="noopener noreferrer">
                    proficed.com
                  </a>{" "}
                  to explore our other products and engineering services.
                </Paragraph>
              </Col>
              <Col xs={24} md={8} style={{ display: "flex", justifyContent: isMobile ? "flex-start" : "flex-end" }}>
                <Button
                  type="primary"
                  size="large"
                  block={isMobile}
                  className="btn-arrow"
                  href="https://proficed.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>Visit proficed.com</span>
                  <BoxArrowUpRightIcon />
                </Button>
              </Col>
            </Row>
          </Card>
        </div>
      </section>
    </PublicLayout>
  );
}
