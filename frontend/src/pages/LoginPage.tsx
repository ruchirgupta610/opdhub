import { useState } from "react";
import { Card, Tabs, Form, Input, Button, Typography, message } from "antd";
import { LockOutlined, MailOutlined, UserOutlined, SunOutlined, MoonOutlined } from "@ant-design/icons";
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

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--color-bg)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "14px 24px",
          borderBottom: "1px solid var(--color-border)",
          background: "var(--color-header-bg)",
        }}
      >
        <span style={{ fontSize: 17, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
          OPD<span style={{ color: "var(--color-accent)" }}>HUB</span>
        </span>
        <Button
          size="small"
          icon={isDark ? <SunOutlined /> : <MoonOutlined />}
          onClick={toggleTheme}
          aria-label="Toggle dark/light mode"
        />
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Card style={{ width: 460, border: "1px solid var(--color-border-strong)" }}>
          <div style={{ borderBottom: "1px solid var(--color-border)", paddingBottom: 16, marginBottom: 16 }}>
            <Title level={3} style={{ margin: 0, letterSpacing: "0.04em", textTransform: "uppercase" }}>
              OPD<span style={{ color: "var(--color-accent)" }}>HUB</span>
            </Title>
            <Text type="secondary">Clinic Queue, Patient Accounts &amp; Billing Platform</Text>
          </div>

          <Tabs
            items={[
              {
                key: "login",
                label: "Sign In",
                children: (
                  <Form layout="vertical" onFinish={handleLogin}>
                    <Form.Item
                      name="email"
                      label="Email"
                      rules={[
                        { required: true, message: "Please enter your email address." },
                        { type: "email", message: "Please enter a valid email address." },
                      ]}
                    >
                      <Input prefix={<MailOutlined />} size="large" placeholder="doctor@clinic.com" />
                    </Form.Item>
                    <Form.Item
                      name="password"
                      label="Password"
                      rules={[{ required: true, message: "Please enter your password." }]}
                    >
                      <Input.Password prefix={<LockOutlined />} size="large" placeholder="Password" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" size="large" block loading={loading}>
                      Sign In
                    </Button>
                  </Form>
                ),
              },
              {
                key: "signup",
                label: "Start 14-Day Free Trial",
                children: (
                  <Form layout="vertical" onFinish={handleSignup}>
                    <Form.Item
                      name="clinicName"
                      label="Clinic Name"
                      rules={[{ required: true, message: "Please enter your clinic name." }]}
                    >
                      <Input size="large" placeholder="e.g. Shanti Clinic" />
                    </Form.Item>
                    <Form.Item name="branchName" label="Branch Name" initialValue="Main Branch">
                      <Input size="large" placeholder="Main Branch" />
                    </Form.Item>
                    <Form.Item
                      name="fullName"
                      label="Doctor / Owner Name"
                      rules={[{ required: true, message: "Please enter the doctor or owner name." }]}
                    >
                      <Input prefix={<UserOutlined />} size="large" placeholder="Dr. Patel" />
                    </Form.Item>
                    <Form.Item name="contactNumbers" label="Contact Number">
                      <Input size="large" placeholder="Mo.: 9876543210" />
                    </Form.Item>
                    <Form.Item
                      name="email"
                      label="Email"
                      rules={[
                        { required: true, message: "Please enter your email address." },
                        { type: "email", message: "Please enter a valid email address." },
                      ]}
                    >
                      <Input prefix={<MailOutlined />} size="large" placeholder="doctor@clinic.com" />
                    </Form.Item>
                    <Form.Item
                      name="password"
                      label="Password"
                      rules={[
                        { required: true, message: "Please create a password." },
                        { min: 6, message: "Password must be at least 6 characters." },
                      ]}
                    >
                      <Input.Password prefix={<LockOutlined />} size="large" placeholder="Min 6 characters" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" size="large" block loading={loading}>
                      Create Clinic &amp; Start 14-Day Trial
                    </Button>
                  </Form>
                ),
              },
            ]}
          />
        </Card>
      </div>

      <AppFooter />
    </div>
  );
}
