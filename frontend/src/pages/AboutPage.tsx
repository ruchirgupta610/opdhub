import { Card, Col, Row, Typography, Button, Space } from "antd";
import { MedicineBoxOutlined, SafetyCertificateOutlined, RocketOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";

const { Title, Paragraph } = Typography;

export default function AboutPage() {
  const navigate = useNavigate();

  return (
    <PublicLayout>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "48px 20px 64px" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <Title level={1} style={{ marginBottom: 12 }}>About OPDHub</Title>
          <Paragraph style={{ fontSize: 16, color: "var(--color-muted)", maxWidth: 680, margin: "0 auto" }}>
            OPDHub is a clinic operations and OPD billing platform engineered by{" "}
            <a href="https://proficed.com" target="_blank" rel="noopener noreferrer">Proficed</a> to help
            independent doctors, clinics, and diagnostic centers run paperless front-desk and cabin workflows.
          </Paragraph>
        </div>

        <Row gutter={[20, 20]} style={{ marginBottom: 40 }}>
          <Col xs={24} md={8}>
            <Card style={{ height: "100%" }}>
              <MedicineBoxOutlined style={{ fontSize: 24, color: "var(--color-accent)", marginBottom: 12 }} />
              <Title level={5}>Built for Real Clinics</Title>
              <Paragraph style={{ color: "var(--color-muted)", margin: 0 }}>
                Designed around the real-world foyer-to-cabin flow: quick patient lookup, token numbering,
                customizable investigation catalogs, and instant receipt printing.
              </Paragraph>
            </Card>
          </Col>
          <Col xs={24} md={8}>
            <Card style={{ height: "100%" }}>
              <SafetyCertificateOutlined style={{ fontSize: 24, color: "var(--color-accent)", marginBottom: 12 }} />
              <Title level={5}>Reliable &amp; Secure</Title>
              <Paragraph style={{ color: "var(--color-muted)", margin: 0 }}>
                Tenant-isolated clinic data, encrypted JWT sessions, Google reCAPTCHA protection, Razorpay
                verified billing, and automated daily database backups.
              </Paragraph>
            </Card>
          </Col>
          <Col xs={24} md={8}>
            <Card style={{ height: "100%" }}>
              <RocketOutlined style={{ fontSize: 24, color: "var(--color-accent)", marginBottom: 12 }} />
              <Title level={5}>Fast Onboarding</Title>
              <Paragraph style={{ color: "var(--color-muted)", margin: 0 }}>
                Start a 14-day free trial in under a minute, upload your clinic logo, invite your receptionist,
                and begin issuing numbered bills right away.
              </Paragraph>
            </Card>
          </Col>
        </Row>

        <Card style={{ textAlign: "center" }}>
          <Title level={4} style={{ marginTop: 0 }}>Have questions or need a walkthrough?</Title>
          <Paragraph style={{ color: "var(--color-muted)" }}>
            Reach out to our team for onboarding assistance, custom setups, or billing support.
          </Paragraph>
          <Space>
            <Button type="primary" onClick={() => navigate("/contact")}>Contact Us</Button>
            <Button onClick={() => navigate("/login?mode=signup")}>Start Free Trial</Button>
          </Space>
        </Card>
      </div>
    </PublicLayout>
  );
}
