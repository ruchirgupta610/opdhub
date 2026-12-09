import { useState } from "react";
import { Card, Form, Input, Select, Button, Typography, message, Result, Row, Col } from "antd";
import { MailOutlined, UserOutlined, PhoneOutlined, MedicineBoxOutlined, SendOutlined } from "@ant-design/icons";
import PublicLayout from "../components/PublicLayout";
import { apiFetch } from "../api/client";
import { getRecaptchaToken } from "../utils/recaptcha";

const { Title, Paragraph } = Typography;

export default function ContactPage() {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      const recaptchaToken = await getRecaptchaToken("contact_inquiry");
      const res = await apiFetch<{ message: string }>("/api/contact", {
        method: "POST",
        body: JSON.stringify({ ...values, recaptchaToken }),
      });
      message.success(res.message);
      setSubmitted(true);
      form.resetFields();
    } catch (err: any) {
      message.error(err.message || "Failed to send inquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "48px 20px 64px" }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <Title level={1} style={{ marginBottom: 8 }}>Drop a Note</Title>
          <Paragraph style={{ fontSize: 16, color: "var(--color-muted)", margin: 0 }}>
            Product walkthroughs, clinic onboarding, billing support, or custom requirements — we respond promptly.
          </Paragraph>
        </div>

        <Card>
          {submitted ? (
            <Result
              status="success"
              title="Inquiry Sent Successfully"
              subTitle="Thank you for reaching out. Our team has received your message and will reply shortly."
              extra={[
                <Button type="primary" key="another" onClick={() => setSubmitted(false)}>
                  Submit Another Inquiry
                </Button>,
              ]}
            />
          ) : (
            <Form form={form} layout="vertical" onFinish={handleSubmit} disabled={submitting}>
              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item name="name" label="Full Name" rules={[{ required: true, message: "Full name is required." }]}>
                    <Input prefix={<UserOutlined />} placeholder="e.g. Dr. Aarav Mehta" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="email" label="Email Address" rules={[{ required: true, type: "email", message: "Valid email is required." }]}>
                    <Input prefix={<MailOutlined />} placeholder="name@clinic.com" />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item name="phone" label="Direct Contact Number">
                    <Input prefix={<PhoneOutlined />} placeholder="+91 98765 43210" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="organization" label="Clinic / Organization">
                    <Input prefix={<MedicineBoxOutlined />} placeholder="e.g. Horizon Health Clinic" />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item name="subject" label="Inquiry Topic" rules={[{ required: true, message: "Please select a topic." }]}>
                <Select
                  placeholder="Select Inquiry Topic"
                  options={[
                    { value: "Product Demo & Walkthrough", label: "Product Demo & Walkthrough" },
                    { value: "Clinic Onboarding & Migration", label: "Clinic Onboarding & Migration" },
                    { value: "Billing & Subscription Support", label: "Billing & Subscription Support" },
                    { value: "Custom Feature / Multi-Branch Inquiry", label: "Custom Feature / Multi-Branch Inquiry" },
                    { value: "Other / General Question", label: "Other / General Question" },
                  ]}
                />
              </Form.Item>

              <Form.Item name="message" label="Message & Context" rules={[{ required: true, message: "Please enter your message." }]}>
                <Input.TextArea rows={4} placeholder="Tell us about your clinic, number of doctors/counters, or how we can help..." />
              </Form.Item>

              <Button type="primary" htmlType="submit" size="large" block icon={<SendOutlined />} loading={submitting}>
                Submit Inquiry
              </Button>
            </Form>
          )}
        </Card>
      </div>
    </PublicLayout>
  );
}
