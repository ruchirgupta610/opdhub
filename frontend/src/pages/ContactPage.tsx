import { useState } from "react";
import { Card, Form, Input, Select, Button, Typography, message, Result, Row, Col, Space, Divider } from "antd";
import {
  MailOutlined, UserOutlined, PhoneOutlined, MedicineBoxOutlined,
  SendOutlined, EnvironmentOutlined, SafetyCertificateOutlined
} from "@ant-design/icons";
import PublicLayout from "../components/PublicLayout";
import FloatFormItem from "../components/FloatFormItem";
import { apiFetch } from "../api/client";
import { getRecaptchaToken } from "../utils/recaptcha";

const { Title, Paragraph, Text } = Typography;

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
      <div style={{ maxWidth: 1140, margin: "0 auto", padding: "48px 20px 64px" }}>
        <div style={{ marginBottom: 32 }}>
          <Text style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#2563eb" }}>
            Contact &amp; Support
          </Text>
          <Title level={1} style={{ marginTop: 6, marginBottom: 8, fontWeight: 800 }}>
            Get in Touch with OPDHub
          </Title>
          <Paragraph style={{ fontSize: 16, color: "var(--color-muted)", margin: 0, maxWidth: 640 }}>
            Product walkthroughs, clinic onboarding, billing support, or custom requirements — our team responds promptly.
          </Paragraph>
        </div>

        <Row gutter={[24, 24]} align="top">
          <Col xs={24} lg={15}>
            <Card title="Drop a Note">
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
                  <Row gutter={12}>
                    <Col xs={24} sm={12}>
                      <FloatFormItem name="name" label="Full Name" hasPrefix rules={[{ required: true, message: "Full name is required." }]}>
                        <Input prefix={<UserOutlined />} placeholder="e.g. Dr. Aarav Mehta" />
                      </FloatFormItem>
                    </Col>
                    <Col xs={24} sm={12}>
                      <FloatFormItem name="email" label="Email Address" hasPrefix rules={[{ required: true, type: "email", message: "Valid email is required." }]}>
                        <Input prefix={<MailOutlined />} placeholder="name@clinic.com" />
                      </FloatFormItem>
                    </Col>
                  </Row>

                  <Row gutter={12}>
                    <Col xs={24} sm={12}>
                      <FloatFormItem name="phone" label="Direct Contact Number" hasPrefix>
                        <Input prefix={<PhoneOutlined />} placeholder="+91 98765 43210" />
                      </FloatFormItem>
                    </Col>
                    <Col xs={24} sm={12}>
                      <FloatFormItem name="organization" label="Clinic / Organization" hasPrefix>
                        <Input prefix={<MedicineBoxOutlined />} placeholder="e.g. Horizon Health Clinic" />
                      </FloatFormItem>
                    </Col>
                  </Row>

                  <FloatFormItem name="subject" label="Inquiry Topic" rules={[{ required: true, message: "Please select a topic." }]}>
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
                  </FloatFormItem>

                  <FloatFormItem name="message" label="Message & Context" isTextarea rules={[{ required: true, message: "Please enter your message." }]}>
                    <Input.TextArea rows={4} placeholder="Tell us about your clinic, number of doctors/counters, or how we can help..." />
                  </FloatFormItem>

                  <Button type="primary" htmlType="submit" size="large" block icon={<SendOutlined />} loading={submitting}>
                    Submit Inquiry
                  </Button>
                </Form>
              )}
            </Card>
          </Col>

          <Col xs={24} lg={9}>
            <Card title="Registered Business Details">
              <Space direction="vertical" size={16} style={{ width: "100%" }}>
                <div>
                  <Text strong style={{ fontSize: 15 }}>Proficed</Text>
                  <div style={{ fontSize: 13, color: "var(--color-muted)", marginTop: 2 }}>
                    Operator of OPDHub (opdhub.in)
                  </div>
                </div>

                <Divider style={{ margin: 0 }} />

                <Space align="start" size={10}>
                  <EnvironmentOutlined style={{ color: "#2563eb", marginTop: 3 }} />
                  <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                    Pramukh Lotus, C-204, PSY Rd,<br />
                    Sargasan, Gandhinagar,<br />
                    Gujarat 382419, India
                  </div>
                </Space>

                <Space align="start" size={10}>
                  <MailOutlined style={{ color: "#2563eb", marginTop: 3 }} />
                  <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                    <div><a href="mailto:hello@opdhub.in">hello@opdhub.in</a></div>
                    <div><a href="mailto:hello@proficed.com">hello@proficed.com</a></div>
                  </div>
                </Space>

                <Space align="start" size={10}>
                  <SafetyCertificateOutlined style={{ color: "#2563eb", marginTop: 3 }} />
                  <div style={{ fontSize: 13.5 }}>
                    <Text type="secondary">GSTIN: </Text>
                    <Text strong style={{ fontFamily: "monospace" }}>24AQYPG5679D1ZD</Text>
                  </div>
                </Space>
              </Space>
            </Card>
          </Col>
        </Row>
      </div>
    </PublicLayout>
  );
}
