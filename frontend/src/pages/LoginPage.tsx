import { useState } from "react";
import { Card, Tabs, Form, Input, Button, Typography, message, Alert } from "antd";
import { MedicineBoxOutlined, LockOutlined, MailOutlined, UserOutlined } from "@ant-design/icons";
import { useAuth } from "../context/AuthContext";

const { Title, Text } = Typography;

export default function LoginPage() {
  const { login, signup } = useAuth();
  const [loading, setLoading] = useState(false);

  const handleLogin = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      await login(values.email, values.password);
      message.success("Welcome back!");
    } catch (err: any) {
      message.error(err.message || "Login failed");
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
      message.success("Clinic created! Your 14-day free trial has started.");
    } catch (err: any) {
      message.error(err.message || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #001529 0%, #003a8c 100%)",
        padding: 24,
      }}
    >
      <Card style={{ width: 460, borderRadius: 12, boxShadow: "0 12px 32px rgba(0,0,0,0.25)" }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <MedicineBoxOutlined style={{ fontSize: 36, color: "#1677ff" }} />
          <Title level={3} style={{ margin: "8px 0 2px" }}>
            OPDHub
          </Title>
          <Text type="secondary">Smart OPD Queue, Patient Accounts &amp; Billing SaaS</Text>
        </div>

        <Tabs
          centered
          items={[
            {
              key: "login",
              label: "Sign In",
              children: (
                <>
                  <Alert
                    type="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message="Superadmin Dev Login: admin@opdhub.in / Admin@123"
                  />
                  <Form layout="vertical" onFinish={handleLogin}>
                    <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
                      <Input prefix={<MailOutlined />} size="large" placeholder="doctor@clinic.com" />
                    </Form.Item>
                    <Form.Item name="password" label="Password" rules={[{ required: true }]}>
                      <Input.Password prefix={<LockOutlined />} size="large" placeholder="Password" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" size="large" block loading={loading}>
                      Sign In
                    </Button>
                  </Form>
                </>
              ),
            },
            {
              key: "signup",
              label: "Start 14-Day Free Trial",
              children: (
                <Form layout="vertical" onFinish={handleSignup}>
                  <Form.Item name="clinicName" label="Clinic Name" rules={[{ required: true }]}>
                    <Input size="large" placeholder="e.g. Shanti Clinic" />
                  </Form.Item>
                  <Form.Item name="branchName" label="Branch Name" initialValue="Main Branch">
                    <Input size="large" placeholder="Main Branch" />
                  </Form.Item>
                  <Form.Item name="fullName" label="Doctor / Owner Name" rules={[{ required: true }]}>
                    <Input prefix={<UserOutlined />} size="large" placeholder="Dr. Patel" />
                  </Form.Item>
                  <Form.Item name="contactNumbers" label="Contact Number">
                    <Input size="large" placeholder="Mo.: 9876543210" />
                  </Form.Item>
                  <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
                    <Input prefix={<MailOutlined />} size="large" placeholder="doctor@clinic.com" />
                  </Form.Item>
                  <Form.Item name="password" label="Password" rules={[{ required: true, min: 6 }]}>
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
  );
}
