import { useState } from "react";
import { Card, Tabs, Form, Input, Button, Typography, Row, Col, Space, Tag, message } from "antd";
import {
  LockOutlined,
  MailOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  BranchesOutlined,
  PhoneOutlined,
  SunOutlined,
  MoonOutlined,
  ThunderboltOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import AppFooter from "../components/AppFooter";

const { Title, Text } = Typography;

export default function LoginPage() {
  const { login, signup } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [loading, setLoading] = useState(false);

  const handleLogin = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      await login(values.email, values.password);
      message.success("Signed in successfully.");
    } catch (err: any) {
      message.error(err.message || "Unable to sign in. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (values: {
    clinicName: string;
    branchName: string;
    fullName: string;
    email: string;
    password: string;
    contactNumbers?: string;
  }) => {
    setLoading(true);
    try {
      await signup(values);
      message.success("Clinic registered. Your 14-day free trial is now active.");
    } catch (err: any) {
      message.error(err.message || "Registration failed. Please review your details and try again.");
    } finally {
      setLoading(false);
    }
  };

  const features = [
    {
      icon: <ThunderboltOutlined style={{ color: "#3b82f6", fontSize: 18 }} />,
      title: "Live Foyer-to-Cabin Queue",
      desc: "Reception registers tokens and sends patients in; doctors prescribe & bill in real time.",
    },
    {
      icon: <TeamOutlined style={{ color: "#10b981", fontSize: 18 }} />,
      title: "Cases, Visits & Patient Accounts",
      desc: "Track open cases, follow-up visits, partial payments, and carry-forward dues effortlessly.",
    },
    {
      icon: <SafetyCertificateOutlined style={{ color: "#8b5cf6", fontSize: 18 }} />,
      title: "14-Day Free Trial + Early-Renewal Discounts",
      desc: "Start immediately with 2 clinic seats (Doctor + Receptionist) and instant A4 receipt printing.",
    },
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: isDark
          ? "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(59,130,246,0.22), transparent), #070b14"
          : "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(37,99,235,0.10), transparent), #f8fafc",
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "18px 32px",
          maxWidth: 1200,
          width: "100%",
          margin: "0 auto",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              background: "linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 16,
              boxShadow: "0 4px 14px rgba(37, 99, 235, 0.35)",
            }}
          >
            O
          </div>
          <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--color-ink)" }}>
            OPDHub
          </span>
        </div>
        <Button
          icon={isDark ? <SunOutlined /> : <MoonOutlined />}
          onClick={toggleTheme}
          aria-label="Toggle dark/light mode"
        >
          {isDark ? "Light" : "Dark"}
        </Button>
      </div>

      {/* Main Split Content */}
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "center",
          padding: "44px 24px 48px",
          maxWidth: 1160,
          width: "100%",
          margin: "0 auto",
          boxSizing: "border-box",
        }}
      >
        <Row gutter={[48, 32]} align="top" style={{ width: "100%" }}>
          <Col xs={24} lg={12} style={{ paddingTop: 12 }}>
            <Tag color="blue" style={{ marginBottom: 16, fontWeight: 700, padding: "4px 10px" }}>
              BUILT FOR MODERN CLINICS
            </Tag>
            <Title
              level={1}
              style={{
                margin: "0 0 16px",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                lineHeight: 1.15,
              }}
            >
              Run your OPD queue, patient accounts &amp; billing without friction.
            </Title>
            <Text style={{ fontSize: 16, color: "var(--color-muted)", display: "block", marginBottom: 28, lineHeight: 1.6 }}>
              Connect your reception foyer and doctor cabin in one fast workspace—designed for clarity, speed, and zero clutter.
            </Text>

            <Space direction="vertical" size={18} style={{ width: "100%" }}>
              {features.map((f) => (
                <div key={f.title} style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      background: "var(--color-surface)",
                      border: "1px solid var(--color-border)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {f.icon}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: "var(--color-ink)", marginBottom: 2 }}>
                      {f.title}
                    </div>
                    <div style={{ color: "var(--color-muted)", fontSize: 13.5, lineHeight: 1.5 }}>
                      {f.desc}
                    </div>
                  </div>
                </div>
              ))}
            </Space>
          </Col>

          <Col xs={24} lg={12} style={{ display: "flex", justifyContent: "center" }}>
            <Card
              style={{
                width: "100%",
                maxWidth: 460,
                borderRadius: 16,
                padding: "4px 4px",
              }}
            >
              <div style={{ marginBottom: 16 }}>
                <Title level={3} style={{ margin: "0 0 4px", fontWeight: 800, letterSpacing: "-0.02em" }}>
                  Get Started
                </Title>
                <Text type="secondary">Sign in to your clinic or launch a 14-day free trial.</Text>
              </div>

              <Tabs
                items={[
                  {
                    key: "login",
                    label: <span style={{ fontWeight: 600 }}>Sign In</span>,
                    children: (
                      <Form layout="vertical" onFinish={handleLogin}>
                        <Form.Item
                          name="email"
                          label={<span style={{ fontWeight: 600 }}>Email</span>}
                          rules={[
                            { required: true, message: "Please enter your email address." },
                            { type: "email", message: "Please enter a valid email address." },
                          ]}
                        >
                          <Input prefix={<MailOutlined />} placeholder="name@clinic.example" />
                        </Form.Item>
                        <Form.Item
                          name="password"
                          label={<span style={{ fontWeight: 600 }}>Password</span>}
                          rules={[{ required: true, message: "Please enter your password." }]}
                        >
                          <Input.Password prefix={<LockOutlined />} placeholder="Password" />
                        </Form.Item>
                        <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 42, fontWeight: 700 }}>
                          Sign In
                        </Button>
                      </Form>
                    ),
                  },
                  {
                    key: "signup",
                    label: <span style={{ fontWeight: 600 }}>Start 14-Day Free Trial</span>,
                    children: (
                      <Form layout="vertical" onFinish={handleSignup}>
                        <Row gutter={12}>
                          <Col xs={24} sm={12}>
                            <Form.Item
                              name="clinicName"
                              label={<span style={{ fontWeight: 600 }}>Clinic Name</span>}
                              rules={[{ required: true, message: "Please enter your clinic name." }]}
                            >
                              <Input prefix={<MedicineBoxOutlined />} placeholder="e.g. Horizon Health Clinic" />
                            </Form.Item>
                          </Col>
                          <Col xs={24} sm={12}>
                            <Form.Item name="branchName" label={<span style={{ fontWeight: 600 }}>Branch Name</span>}>
                              <Input prefix={<BranchesOutlined />} placeholder="e.g. Main Branch" />
                            </Form.Item>
                          </Col>
                        </Row>
                        <Row gutter={12}>
                          <Col xs={24} sm={12}>
                            <Form.Item
                              name="fullName"
                              label={<span style={{ fontWeight: 600 }}>Doctor / Owner Name</span>}
                              rules={[{ required: true, message: "Please enter the doctor or owner name." }]}
                            >
                              <Input prefix={<UserOutlined />} placeholder="e.g. Dr. Aarav Mehta" />
                            </Form.Item>
                          </Col>
                          <Col xs={24} sm={12}>
                            <Form.Item name="contactNumbers" label={<span style={{ fontWeight: 600 }}>Contact Number</span>}>
                              <Input prefix={<PhoneOutlined />} placeholder="e.g. +91 90000 00000" />
                            </Form.Item>
                          </Col>
                        </Row>
                        <Form.Item
                          name="email"
                          label={<span style={{ fontWeight: 600 }}>Email</span>}
                          rules={[
                            { required: true, message: "Please enter your email address." },
                            { type: "email", message: "Please enter a valid email address." },
                          ]}
                        >
                          <Input prefix={<MailOutlined />} placeholder="name@clinic.example" />
                        </Form.Item>
                        <Form.Item
                          name="password"
                          label={<span style={{ fontWeight: 600 }}>Password</span>}
                          rules={[
                            { required: true, message: "Please create a password." },
                            { min: 6, message: "Password must be at least 6 characters." },
                          ]}
                        >
                          <Input.Password prefix={<LockOutlined />} placeholder="Min 6 characters" />
                        </Form.Item>
                        <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 42, fontWeight: 700 }}>
                          Create Clinic &amp; Start 14-Day Trial
                        </Button>
                      </Form>
                    ),
                  },
                ]}
              />
            </Card>
          </Col>
        </Row>
      </div>

      <AppFooter />
    </div>
  );
}
