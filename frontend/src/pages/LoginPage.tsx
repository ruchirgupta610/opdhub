import { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Card, Tabs, Form, Input, Button, Typography, Row, Col, Space, Tag, Modal, message, type InputRef } from "antd";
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
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { getRecaptchaToken } from "../utils/recaptcha";
import AppFooter from "../components/AppFooter";

const { Title, Text } = Typography;

export default function LoginPage() {
  const { login, signup } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("mode") === "signup" ? "signup" : "login";
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "reset">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotForm] = Form.useForm();
  const clinicNameRef = useRef<InputRef>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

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

  const handleSendResetOtp = async (values: { email: string }) => {
    setForgotLoading(true);
    try {
      const recaptchaToken = await getRecaptchaToken("forgot_password");
      const res = await apiFetch<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: values.email, recaptchaToken }),
      });
      setForgotEmail(values.email.trim());
      setForgotStep("reset");
      message.success(res.message);
    } catch (err: any) {
      message.error(err.message || "Failed to send reset code.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (values: { code: string; newPassword: string }) => {
    setForgotLoading(true);
    try {
      const recaptchaToken = await getRecaptchaToken("reset_password");
      const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email: forgotEmail, code: values.code, newPassword: values.newPassword, recaptchaToken }),
      });
      message.success(res.message);
      setForgotOpen(false);
      setForgotStep("email");
      forgotForm.resetFields();
    } catch (err: any) {
      message.error(err.message || "Failed to reset password.");
    } finally {
      setForgotLoading(false);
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
        />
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
                <div style={{ marginBottom: 8 }}>
                  <Link to="/" style={{ fontSize: 13 }}>← Back to OPDHub Home</Link>
                </div>
                <Title level={3} style={{ margin: "0 0 4px", fontWeight: 800, letterSpacing: "-0.02em" }}>
                  Get Started
                </Title>
                <Text type="secondary">Sign in to your clinic or launch a 14-day free trial.</Text>
              </div>

              <Tabs
                defaultActiveKey={initialTab}
                onChange={(key) => {
                  if (key === "signup") {
                    setTimeout(() => clinicNameRef.current?.focus(), 50);
                  }
                }}
                items={[
                  {
                    key: "login",
                    label: <span style={{ fontWeight: 600 }}>Sign In</span>,
                    children: (
                      <Form layout="vertical" onFinish={handleLogin} disabled={loading}>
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
                        <div style={{ textAlign: "right", marginTop: 10 }}>
                          <Button
                            type="link"
                            size="small"
                            style={{ padding: 0 }}
                            onClick={() => {
                              setForgotStep("email");
                              forgotForm.resetFields();
                              setForgotOpen(true);
                            }}
                          >
                            Forgot password?
                          </Button>
                        </div>
                      </Form>
                    ),
                  },
                  {
                    key: "signup",
                    label: <span style={{ fontWeight: 600 }}>Start 14-Day Free Trial</span>,
                    children: (
                      <Form layout="vertical" onFinish={handleSignup} disabled={loading}>
                        <Form.Item
                          name="clinicName"
                          label={<span style={{ fontWeight: 600 }}>Clinic Name</span>}
                          rules={[{ required: true, message: "Please enter your clinic name." }]}
                        >
                          <Input ref={clinicNameRef} prefix={<MedicineBoxOutlined />} placeholder="e.g. Horizon Health Clinic" />
                        </Form.Item>
                        <Form.Item name="branchName" label={<span style={{ fontWeight: 600 }}>Branch Name</span>}>
                          <Input prefix={<BranchesOutlined />} placeholder="e.g. Main Branch" />
                        </Form.Item>
                        <Form.Item
                          name="fullName"
                          label={<span style={{ fontWeight: 600 }}>Doctor / Owner Name</span>}
                          rules={[{ required: true, message: "Please enter the doctor or owner name." }]}
                        >
                          <Input prefix={<UserOutlined />} placeholder="e.g. Dr. Aarav Mehta" />
                        </Form.Item>
                        <Form.Item name="contactNumbers" label={<span style={{ fontWeight: 600 }}>Contact Number</span>}>
                          <Input prefix={<PhoneOutlined />} placeholder="e.g. +91 90000 00000" />
                        </Form.Item>
                        <Form.Item
                          name="email"
                          label={<span style={{ fontWeight: 600 }}>Email</span>}
                          rules={[
                            { required: true, message: "Please enter your email address." },
                            { type: "email", message: "Please enter a valid email address." },
                          ]}
                        >
                          <Input prefix={<MailOutlined />} autoComplete="off" placeholder="name@clinic.example" />
                        </Form.Item>
                        <Form.Item
                          name="password"
                          label={<span style={{ fontWeight: 600 }}>Password</span>}
                          rules={[
                            { required: true, message: "Please create a password." },
                            { min: 6, message: "Password must be at least 6 characters." },
                          ]}
                        >
                          <Input.Password prefix={<LockOutlined />} autoComplete="new-password" placeholder="Min 6 characters" />
                        </Form.Item>
                        <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 42, fontWeight: 700 }}>
                          Start 14-Day Free Trial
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

      <Modal
        title="Reset Password"
        open={forgotOpen}
        onCancel={() => !forgotLoading && setForgotOpen(false)}
        footer={null}
      >
        {forgotStep === "email" ? (
          <Form form={forgotForm} layout="vertical" onFinish={handleSendResetOtp} disabled={forgotLoading}>
            <Form.Item
              name="email"
              label="Registered Email"
              rules={[
                { required: true, message: "Please enter your email." },
                { type: "email", message: "Enter a valid email address." },
              ]}
            >
              <Input prefix={<MailOutlined />} placeholder="name@clinic.example" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={forgotLoading}>
              Send 6-Digit Reset Code
            </Button>
          </Form>
        ) : (
          <Form form={forgotForm} layout="vertical" onFinish={handleResetPassword} disabled={forgotLoading}>
            <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
              Enter the 6-digit code sent to <strong>{forgotEmail}</strong>.
            </Text>
            <Form.Item name="code" label="6-Digit Code" rules={[{ required: true, message: "Enter the 6-digit code." }]}>
              <Input maxLength={6} placeholder="123456" />
            </Form.Item>
            <Form.Item
              name="newPassword"
              label="New Password"
              rules={[{ required: true }, { min: 6, message: "Minimum 6 characters." }]}
            >
              <Input.Password prefix={<LockOutlined />} placeholder="New password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={forgotLoading}>
              Reset Password
            </Button>
          </Form>
        )}
      </Modal>
    </div>
  );
}
