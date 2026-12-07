import { useState } from "react";
import { Card, Tabs, Form, Input, Button, Typography, message } from "antd";
import {
  LockOutlined,
  MailOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  BranchesOutlined,
  PhoneOutlined,
  SunOutlined,
  MoonOutlined,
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

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: isDark
          ? "radial-gradient(circle at top, #172554 0%, #090d16 55%)"
          : "radial-gradient(circle at top, #eff6ff 0%, #f8fafc 55%)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px 28px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: "var(--color-accent)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 14,
            }}
          >
            O
          </div>
          <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em", color: "var(--color-ink)" }}>
            OPDHub
          </span>
        </div>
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
          padding: "16px 24px 40px",
        }}
      >
        <Card
          style={{
            width: 460,
            borderRadius: 16,
            boxShadow: isDark
              ? "0 20px 40px rgba(0,0,0,0.45)"
              : "0 16px 40px rgba(15, 23, 42, 0.08)",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <Title level={3} style={{ margin: "0 0 4px", letterSpacing: "-0.02em" }}>
              Welcome to OPDHub
            </Title>
            <Text type="secondary">Modern OPD Queue, Patient Accounts &amp; Billing</Text>
          </div>

          <Tabs
            centered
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
                      <Input prefix={<MailOutlined />} placeholder="name@clinic.example" />
                    </Form.Item>
                    <Form.Item
                      name="password"
                      label="Password"
                      rules={[{ required: true, message: "Please enter your password." }]}
                    >
                      <Input.Password prefix={<LockOutlined />} placeholder="Password" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 40, fontWeight: 600 }}>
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
                      <Input prefix={<MedicineBoxOutlined />} placeholder="e.g. Horizon Health Clinic" />
                    </Form.Item>
                    <Form.Item name="branchName" label="Branch Name">
                      <Input prefix={<BranchesOutlined />} placeholder="e.g. Main Branch" />
                    </Form.Item>
                    <Form.Item
                      name="fullName"
                      label="Doctor / Owner Name"
                      rules={[{ required: true, message: "Please enter the doctor or owner name." }]}
                    >
                      <Input prefix={<UserOutlined />} placeholder="e.g. Dr. Aarav Mehta" />
                    </Form.Item>
                    <Form.Item name="contactNumbers" label="Contact Number">
                      <Input prefix={<PhoneOutlined />} placeholder="e.g. +91 90000 00000" />
                    </Form.Item>
                    <Form.Item
                      name="email"
                      label="Email"
                      rules={[
                        { required: true, message: "Please enter your email address." },
                        { type: "email", message: "Please enter a valid email address." },
                      ]}
                    >
                      <Input prefix={<MailOutlined />} placeholder="name@clinic.example" />
                    </Form.Item>
                    <Form.Item
                      name="password"
                      label="Password"
                      rules={[
                        { required: true, message: "Please create a password." },
                        { min: 6, message: "Password must be at least 6 characters." },
                      ]}
                    >
                      <Input.Password prefix={<LockOutlined />} placeholder="Min 6 characters" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 40, fontWeight: 600 }}>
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
