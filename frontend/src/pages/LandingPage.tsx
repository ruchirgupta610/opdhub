import { Button, Card, Col, Row, Space, Tag, Typography } from "antd";
import {
  CheckCircleOutlined,
  MedicineBoxOutlined,
  PrinterOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  ArrowRightOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";

const { Title, Paragraph, Text } = Typography;

export default function LandingPage() {
  const navigate = useNavigate();

  const features = [
    {
      icon: <MedicineBoxOutlined style={{ fontSize: 22, color: "var(--color-accent)" }} />,
      title: "Live OPD Queue Desk",
      desc: "Seamless handoff from Receptionist foyer registration to Doctor cabin consultation and final billing counter.",
    },
    {
      icon: <TeamOutlined style={{ fontSize: 22, color: "var(--color-accent)" }} />,
      title: "Patient Cases & Dues Ledger",
      desc: "Track repeat visits under organized clinical cases, full prescription history, and pending/settled dues.",
    },
    {
      icon: <PrinterOutlined style={{ fontSize: 22, color: "var(--color-accent)" }} />,
      title: "Instant Branded Receipts",
      desc: "Print clean, clinic-branded OPD receipts with your logo, doctor qualifications, and custom investigation catalog.",
    },
    {
      icon: <SafetyCertificateOutlined style={{ fontSize: 22, color: "var(--color-accent)" }} />,
      title: "Role-Based Clinic Control",
      desc: "Dedicated Doctor and Receptionist seats with granular controls for bill editing and deletion permissions.",
    },
    {
      icon: <ThunderboltOutlined style={{ fontSize: 22, color: "var(--color-accent)" }} />,
      title: "Revenue & Payment Analytics",
      desc: "Daily and monthly revenue summaries, Cash/UPI/Card collection breakdowns, and one-click CSV exports.",
    },
    {
      icon: <CheckCircleOutlined style={{ fontSize: 22, color: "var(--color-accent)" }} />,
      title: "Zero Hardware Lock-In",
      desc: "Works on any clinic desktop, laptop, or tablet browser with dark/light mode and automated daily backups.",
    },
  ];

  return (
    <PublicLayout>
      <div style={{ maxWidth: 1140, margin: "0 auto", padding: "56px 20px 64px" }}>
        {/* Hero */}
        <div style={{ textAlign: "center", maxWidth: 780, margin: "0 auto 64px" }}>
          <Tag color="blue" style={{ marginBottom: 16, padding: "4px 12px", fontSize: 12, fontWeight: 600 }}>
            BUILT FOR MODERN CLINICS &amp; DIAGNOSTIC CENTERS
          </Tag>
          <Title level={1} style={{ fontSize: "clamp(32px, 5vw, 52px)", fontWeight: 800, lineHeight: 1.12, marginBottom: 18 }}>
            Run Your Clinic OPD, Billing &amp; Patient Ledger in One Place
          </Title>
          <Paragraph style={{ fontSize: 17, color: "var(--color-muted)", marginBottom: 28, lineHeight: 1.65 }}>
            Replace paper registers and scattered spreadsheets with a fast, role-based OPD workspace.
            Manage live token queues, clinical notes, printed receipts, and patient dues effortlessly.
          </Paragraph>
          <Space size={12} wrap style={{ justifyContent: "center" }}>
            <Button
              type="primary"
              size="large"
              icon={<ArrowRightOutlined />}
              iconPosition="end"
              onClick={() => navigate("/login?mode=signup")}
            >
              Start 14-Day Free Trial
            </Button>
            <Button size="large" onClick={() => navigate("/contact")}>
              Request a Demo
            </Button>
          </Space>
          <div style={{ marginTop: 14, fontSize: 13, color: "var(--color-muted)" }}>
            No credit card required · Setup in 60 seconds · 2 seats included
          </div>
        </div>

        {/* Features */}
        <Row gutter={[20, 20]} style={{ marginBottom: 64 }}>
          {features.map((f) => (
            <Col xs={24} sm={12} lg={8} key={f.title}>
              <Card style={{ height: "100%" }}>
                <div style={{ marginBottom: 12 }}>{f.icon}</div>
                <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>{f.title}</Title>
                <Paragraph style={{ margin: 0, color: "var(--color-muted)", lineHeight: 1.6 }}>
                  {f.desc}
                </Paragraph>
              </Card>
            </Col>
          ))}
        </Row>

        {/* Pricing */}
        <div style={{ maxWidth: 520, margin: "0 auto 56px" }}>
          <Card
            style={{ textAlign: "center", borderColor: "var(--color-accent)" }}
            styles={{ body: { padding: "36px 28px" } }}
          >
            <Tag color="green" style={{ marginBottom: 10 }}>SIMPLE TRANSPARENT PRICING</Tag>
            <Title level={2} style={{ margin: "4px 0" }}>
              ₹999 <Text type="secondary" style={{ fontSize: 16, fontWeight: 500 }}>/ month</Text>
            </Title>
            <Paragraph style={{ color: "var(--color-muted)", marginBottom: 20 }}>
              Everything your clinic needs — plus up to <strong>20% off</strong> on early renewals.
            </Paragraph>
            <Space direction="vertical" size={8} style={{ textAlign: "left", width: "100%", marginBottom: 24 }}>
              {[
                "2 Active Users (1 Doctor + 1 Receptionist)",
                "Unlimited Patients, Visits, Cases & Bills",
                "Custom Clinic Logo & Investigation Catalog",
                "Revenue Analytics & CSV Export",
                "Automated Daily Database Backups",
              ].map((item) => (
                <div key={item} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CheckCircleOutlined style={{ color: "#22c55e" }} />
                  <span>{item}</span>
                </div>
              ))}
            </Space>
            <Button
              type="primary"
              size="large"
              block
              onClick={() => navigate("/login?mode=signup")}
            >
              Start Your 14-Day Free Trial
            </Button>
          </Card>
        </div>
      </div>
    </PublicLayout>
  );
}
