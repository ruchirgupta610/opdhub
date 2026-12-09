import { Card, Col, Grid, Row, Typography, Button, Space } from "antd";
import { MedicineBoxOutlined, SafetyCertificateOutlined, RocketOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";
import { useTheme } from "../context/ThemeContext";
import { ArrowRightIcon, BoxArrowUpRightIcon } from "../components/ArrowIcons";

const { Title, Paragraph } = Typography;
const { useBreakpoint } = Grid;

export default function AboutPage() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  return (
    <PublicLayout>
      <div style={{ maxWidth: 1140, margin: "0 auto", padding: "48px 20px 64px" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <Title level={1} style={{ marginBottom: 12, fontWeight: 800 }}>About OPDHub</Title>
          <Paragraph style={{ fontSize: 16, color: "var(--color-muted)", maxWidth: 680, margin: "0 auto" }}>
            OPDHub is a clinic operations and OPD billing platform engineered by{" "}
            <a
              href="https://proficed.com/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <span>Proficed</span>
              <BoxArrowUpRightIcon size={11} />
            </a>{" "}
            to help independent doctors, clinics, and diagnostic centers run paperless front-desk and cabin workflows.
          </Paragraph>
        </div>

        <Row gutter={[20, 20]} style={{ marginBottom: 32 }}>
          <Col xs={24} md={8}>
            <Card style={{ height: "100%" }}>
              <MedicineBoxOutlined style={{ fontSize: 22, color: "var(--color-accent)", marginBottom: 12 }} />
              <Title level={5}>Built for Real Clinics</Title>
              <Paragraph style={{ color: "var(--color-muted)", margin: 0 }}>
                Designed around the real-world foyer-to-cabin flow: quick patient lookup, token numbering,
                customizable investigation catalogs, and instant receipt printing.
              </Paragraph>
            </Card>
          </Col>
          <Col xs={24} md={8}>
            <Card style={{ height: "100%" }}>
              <SafetyCertificateOutlined style={{ fontSize: 22, color: "var(--color-accent)", marginBottom: 12 }} />
              <Title level={5}>Reliable &amp; Secure</Title>
              <Paragraph style={{ color: "var(--color-muted)", margin: 0 }}>
                Tenant-isolated clinic data, encrypted JWT sessions, Google reCAPTCHA protection, Razorpay
                verified billing, and automated daily database backups.
              </Paragraph>
            </Card>
          </Col>
          <Col xs={24} md={8}>
            <Card style={{ height: "100%" }}>
              <RocketOutlined style={{ fontSize: 22, color: "var(--color-accent)", marginBottom: 12 }} />
              <Title level={5}>Fast Onboarding</Title>
              <Paragraph style={{ color: "var(--color-muted)", margin: 0 }}>
                Start a 14-day free trial in under a minute, upload your clinic logo, invite your receptionist,
                and begin issuing numbered bills right away.
              </Paragraph>
            </Card>
          </Col>
        </Row>

        {/* Company Summary Card (Proficed) */}
        <Card style={{ marginBottom: 32 }}>
          <Row gutter={[24, 20]} align="middle" justify="space-between">
            <Col xs={24} md={16}>
              <a
                href="https://proficed.com/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", marginBottom: 12 }}
                aria-label="Proficed"
              >
                <img
                  src={isDark ? "/proficed-logo-white.svg" : "/proficed-logo.svg"}
                  alt="Proficed Logo"
                  style={{ height: 24, width: "auto", display: "block" }}
                />
              </a>
              <Paragraph style={{ color: "var(--color-muted)", margin: 0, fontSize: 15, lineHeight: 1.65 }}>
                OPDHub is built and operated by <strong>Proficed</strong>, a multi-venture software systems and digital
                products company creating reliable platforms, tools, and brands. Explore our broader work, engineering
                services, and product ecosystem on{" "}
                <a href="https://proficed.com/" target="_blank" rel="noopener noreferrer">
                  proficed.com
                </a>.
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

        <Card style={{ textAlign: "center" }}>
          <Title level={4} style={{ marginTop: 0 }}>Have questions or need a walkthrough?</Title>
          <Paragraph style={{ color: "var(--color-muted)" }}>
            Reach out to our team for onboarding assistance, custom setups, or billing support.
          </Paragraph>
          <Space>
            <Button type="primary" className="btn-arrow" onClick={() => navigate("/contact")}>
              <span>Contact Us</span>
              <ArrowRightIcon />
            </Button>
            <Button className="btn-arrow" onClick={() => navigate("/login?mode=signup")}>
              <span>Start Free Trial</span>
              <ArrowRightIcon />
            </Button>
          </Space>
        </Card>
      </div>
    </PublicLayout>
  );
}
