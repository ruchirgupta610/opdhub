import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, Tabs, Form, Input, Button, Typography, Row, Col, Space, Modal, message, Divider, type InputRef } from "antd";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import {
  LockOutlined,
  MailOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  BranchesOutlined,
  PhoneOutlined,
  ThunderboltOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
  KeyOutlined,
} from "@ant-design/icons";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getRecaptchaToken } from "../utils/recaptcha";
import PublicLayout from "../components/PublicLayout";
import FloatFormItem from "../components/FloatFormItem";

const { Title, Text } = Typography;

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || "183509446793-ohj5f7j0c9rpjtlrhlehv4uovvtsv17k.apps.googleusercontent.com";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: { client_id: string; callback: (resp: { credential?: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export default function LoginPage() {
  const { login, confirmLoginEmail, loginWithPasskey, loginWithGoogle, completeGoogleSignup, signup } = useAuth();
  const [loginForm] = Form.useForm();
  const [googleOnboardingForm] = Form.useForm();
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const googleSignupBtnRef = useRef<HTMLDivElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<"login" | "signup">(
    searchParams.get("mode") === "signup" ? "signup" : "login"
  );
  const [loading, setLoading] = useState(false);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState<string | null>(null);
  const [googleOnboarding, setGoogleOnboarding] = useState<{
    email: string;
    fullName: string;
    googleIdToken: string;
  } | null>(null);
  const [signupStep, setSignupStep] = useState<"details" | "verify">("details");
  const [pendingSignup, setPendingSignup] = useState<{
    clinicName: string;
    branchName: string;
    fullName: string;
    email: string;
    password: string;
    contactNumbers?: string;
  } | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "reset">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotForm] = Form.useForm();
  const clinicNameRef = useRef<InputRef>(null);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || googleOnboarding) return;

    const handleGoogleCallback = async (resp: { credential?: string }) => {
      if (!resp.credential) return;
      setLoading(true);
      try {
        const result = await loginWithGoogle(resp.credential);
        if (result.needsOnboarding && result.email && result.googleIdToken) {
          setGoogleOnboarding({
            email: result.email,
            fullName: result.fullName || "",
            googleIdToken: result.googleIdToken,
          });
          googleOnboardingForm.setFieldsValue({
            fullName: result.fullName || "",
            branchName: "Main Branch",
          });
          message.info("Google email verified! Enter your clinic details to start your 14-day free trial.");
        } else {
          message.success("Signed in with Google.");
        }
      } catch (err: any) {
        message.error(err.message || "Google sign-in failed.");
      } finally {
        setLoading(false);
      }
    };

    const renderGoogleBtn = () => {
      if (!window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCallback,
      });
      if (activeTab === "login" && googleBtnRef.current) {
        googleBtnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: "outline",
          size: "large",
          width: 380,
          text: "continue_with",
          shape: "rectangular",
        });
      }
      if (activeTab === "signup" && signupStep === "details" && googleSignupBtnRef.current) {
        googleSignupBtnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleSignupBtnRef.current, {
          theme: "outline",
          size: "large",
          width: 380,
          text: "signup_with",
          shape: "rectangular",
        });
      }
    };

    if (window.google?.accounts?.id) {
      renderGoogleBtn();
      return;
    }

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", renderGoogleBtn);
      return () => existing.removeEventListener("load", renderGoogleBtn);
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = renderGoogleBtn;
    document.head.appendChild(script);
  }, [activeTab, googleOnboarding]);

  useEffect(() => {
    setActiveTab(searchParams.get("mode") === "signup" ? "signup" : "login");
  }, [searchParams]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || googleOnboarding) return;

    const handleGoogleCallback = async (resp: { credential?: string }) => {
      if (!resp.credential) return;
      setLoading(true);
      try {
        const result = await loginWithGoogle(resp.credential);
        if (result.needsOnboarding && result.email && result.googleIdToken) {
          setGoogleOnboarding({
            email: result.email,
            fullName: result.fullName || "",
            googleIdToken: result.googleIdToken,
          });
          googleOnboardingForm.setFieldsValue({
            fullName: result.fullName || "",
            branchName: "Main Branch",
          });
          message.info("Google email verified! Enter your clinic details to start your 14-day free trial.");
        } else {
          message.success("Signed in with Google.");
        }
      } catch (err: any) {
        message.error(err.message || "Google sign-in failed.");
      } finally {
        setLoading(false);
      }
    };

    const renderGoogleBtn = () => {
      if (!window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCallback,
      });
      if (activeTab === "login" && googleBtnRef.current) {
        googleBtnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: "outline",
          size: "large",
          width: 380,
          text: "continue_with",
          shape: "rectangular",
        });
      }
      if (activeTab === "signup" && signupStep === "details" && googleSignupBtnRef.current) {
        googleSignupBtnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleSignupBtnRef.current, {
          theme: "outline",
          size: "large",
          width: 380,
          text: "signup_with",
          shape: "rectangular",
        });
      }
    };

    if (window.google?.accounts?.id) {
      renderGoogleBtn();
      return;
    }

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", renderGoogleBtn);
      return () => existing.removeEventListener("load", renderGoogleBtn);
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = renderGoogleBtn;
    document.head.appendChild(script);
  }, [activeTab, googleOnboarding]);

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
      const res = await login(values.email, values.password);
      if (res.requiresEmailConfirmation && res.email) {
        setPendingConfirmEmail(res.email);
        message.info(res.message || "Please confirm your email with the 6-digit code sent to you.");
      } else {
        message.success("Signed in successfully.");
      }
    } catch (err: any) {
      message.error(err.message || "Unable to sign in. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmLoginEmail = async (values: { code: string }) => {
    if (!pendingConfirmEmail) return;
    setLoading(true);
    try {
      await confirmLoginEmail(pendingConfirmEmail, values.code);
      setPendingConfirmEmail(null);
      message.success("Email confirmed! Signed in successfully.");
    } catch (err: any) {
      message.error(err.message || "Invalid or expired verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!pendingConfirmEmail) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/resend-confirmation-otp", {
        method: "POST",
        body: JSON.stringify({ email: pendingConfirmEmail }),
      });
      message.success(res.message);
    } catch (err: any) {
      message.error(err.message || "Failed to resend code.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeyLogin = async () => {
    setLoading(true);
    try {
      const email = loginForm.getFieldValue("email");
      await loginWithPasskey(email);
      message.success("Signed in with passkey.");
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        message.info("Passkey sign-in was cancelled.");
      } else {
        message.error(err.message || "Passkey sign-in failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestSignupOtp = async (values: {
    clinicName: string;
    branchName: string;
    fullName: string;
    email: string;
    password: string;
    contactNumbers?: string;
  }) => {
    setLoading(true);
    try {
      const recaptchaToken = await getRecaptchaToken("signup");
      const res = await apiFetch<{ message: string }>("/api/auth/request-signup-otp", {
        method: "POST",
        body: JSON.stringify({
          clinicName: values.clinicName,
          fullName: values.fullName,
          email: values.email,
          password: values.password,
          recaptchaToken,
        }),
      });
      setPendingSignup(values);
      setSignupStep("verify");
      message.success(res.message);
    } catch (err: any) {
      message.error(err.message || "Could not send verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteGoogleSignup = async (values: {
    clinicName: string;
    branchName: string;
    fullName: string;
    contactNumbers?: string;
    password?: string;
  }) => {
    if (!googleOnboarding) return;
    setLoading(true);
    try {
      await completeGoogleSignup({
        idToken: googleOnboarding.googleIdToken,
        ...values,
      });
      message.success("Clinic created! Your 14-day free trial is now active.");
    } catch (err: any) {
      message.error(err.message || "Failed to complete clinic setup.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSignup = async (values: { otpCode: string }) => {
    if (!pendingSignup) return;
    setLoading(true);
    try {
      await signup({ ...pendingSignup, otpCode: values.otpCode });
      message.success("Email verified! Your 14-day free trial is now active.");
    } catch (err: any) {
      message.error(err.message || "Verification failed. Please check the code and try again.");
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
      icon: <ThunderboltOutlined style={{ color: "#2563eb", fontSize: 18 }} />,
      bg: "rgba(37, 99, 235, 0.08)",
      title: "Foyer-to-Cabin OPD Queue",
      desc: "Receptionists register patients and assign tokens in seconds; doctors complete consults and send bills straight to collection.",
    },
    {
      icon: <TeamOutlined style={{ color: "#10b981", fontSize: 18 }} />,
      bg: "rgba(16, 185, 129, 0.08)",
      title: "Cases, Dues Ledger & Branded Receipts",
      desc: "Track repeat visits under organized clinical cases, settle pending balances, and print clinic-branded receipts.",
    },
    {
      icon: <SafetyCertificateOutlined style={{ color: "#6366f1", fontSize: 18 }} />,
      bg: "rgba(99, 102, 241, 0.08)",
      title: "14-Day Free Trial + Early-Renewal Discounts",
      desc: "Start immediately with 2 seats (1 Doctor + 1 Receptionist), daily automated backups, and up to 20% off early renewals.",
    },
  ];

  return (
    <PublicLayout>
      {/* Main Split Content */}
      <div
        style={{
          padding: "48px 20px 64px",
          maxWidth: 1140,
          width: "100%",
          margin: "0 auto",
          boxSizing: "border-box",
        }}
      >
        <Row gutter={[48, 32]} align="top" style={{ width: "100%" }}>
          <Col xs={24} lg={12} style={{ paddingTop: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#2563eb", display: "block", marginBottom: 10 }}>
              Clinic Workspace
            </Text>
            <Title
              level={1}
              style={{
                margin: "0 0 14px",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                lineHeight: 1.14,
              }}
            >
              Run your clinic OPD with{" "}
              <span style={{ color: "#2563eb" }}>clarity &amp; speed</span>.
            </Title>
            <Text style={{ fontSize: 16, color: "var(--color-muted)", display: "block", marginBottom: 28, lineHeight: 1.65 }}>
              Connect your reception desk and doctor cabin in one fast, clutter-free workspace built for modern clinics.
            </Text>

            <Space direction="vertical" size={18} style={{ width: "100%" }}>
              {features.map((f) => (
                <div key={f.title} style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 2,
                      background: f.bg,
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
                borderRadius: 2,
                padding: "4px 4px",
              }}
            >
              <div
                style={{
                  marginBottom: 16,
                  paddingBottom: 14,
                  borderBottom: "1px solid var(--color-border)",
                }}
              >
                <Title level={3} style={{ margin: "0 0 4px", fontWeight: 800, letterSpacing: "-0.02em" }}>
                  {googleOnboarding ? "Complete Your Clinic Setup" : "Get Started"}
                </Title>
                <Text type="secondary">
                  {googleOnboarding
                    ? `Signed in with Google (${googleOnboarding.email})`
                    : "Sign in to your clinic or launch a 14-day free trial."}
                </Text>
              </div>

              {googleOnboarding ? (
                <Form form={googleOnboardingForm} layout="vertical" onFinish={handleCompleteGoogleSignup} disabled={loading}>
                  <Row gutter={12}>
                    <Col xs={24} sm={12}>
                      <FloatFormItem
                        name="clinicName"
                        label="Clinic Name"
                        hasPrefix
                        rules={[{ required: true, message: "Please enter your clinic name." }]}
                      >
                        <Input prefix={<MedicineBoxOutlined />} placeholder="e.g. Horizon Health Clinic" />
                      </FloatFormItem>
                    </Col>
                    <Col xs={24} sm={12}>
                      <FloatFormItem name="branchName" label="Branch Name" hasPrefix>
                        <Input prefix={<BranchesOutlined />} placeholder="e.g. Main Branch" />
                      </FloatFormItem>
                    </Col>
                  </Row>
                  <Row gutter={12}>
                    <Col xs={24} sm={12}>
                      <FloatFormItem
                        name="fullName"
                        label="Doctor / Owner Name"
                        hasPrefix
                        rules={[{ required: true, message: "Please enter your name." }]}
                      >
                        <Input prefix={<UserOutlined />} placeholder="e.g. Dr. Aarav Mehta" />
                      </FloatFormItem>
                    </Col>
                    <Col xs={24} sm={12}>
                      <FloatFormItem name="contactNumbers" label="Contact Number" hasPrefix>
                        <Input prefix={<PhoneOutlined />} placeholder="e.g. +91 90000 00000" />
                      </FloatFormItem>
                    </Col>
                  </Row>
                  <FloatFormItem
                    name="password"
                    label="Password (optional)"
                    hasPrefix
                    rules={[{ min: 6, message: "Password must be at least 6 characters." }]}
                  >
                    <Input.Password prefix={<LockOutlined />} autoComplete="new-password" placeholder="Optional — or sign in with Google/Passkey" />
                  </FloatFormItem>
                  <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 42, fontWeight: 700, marginBottom: 10 }}>
                    Create Clinic &amp; Start Free Trial
                  </Button>
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setGoogleOnboarding(null)}>
                    ← Back to Sign In
                  </Button>
                </Form>
              ) : (
              <Tabs
                activeKey={activeTab}
                onChange={(key) => {
                  const next = key === "signup" ? "signup" : "login";
                  setActiveTab(next);
                  setSearchParams(next === "signup" ? { mode: "signup" } : {});
                  if (next === "signup") {
                    setTimeout(() => clinicNameRef.current?.focus(), 50);
                  }
                }}
                items={[
                  {
                    key: "login",
                    label: <span style={{ fontWeight: 600 }}>Sign In</span>,
                    children: pendingConfirmEmail ? (
                      <Form layout="vertical" onFinish={handleConfirmLoginEmail} disabled={loading}>
                        <Text type="secondary" style={{ display: "block", marginBottom: 14 }}>
                          Your email <strong>{pendingConfirmEmail}</strong> is not confirmed yet. Enter the 6-digit
                          verification code sent to your inbox to continue.
                        </Text>
                        <FloatFormItem
                          name="code"
                          label="6-Digit Verification Code"
                          rules={[{ required: true, message: "Please enter the 6-digit code." }]}
                        >
                          <Input maxLength={6} placeholder="123456" />
                        </FloatFormItem>
                        <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 42, fontWeight: 700, marginBottom: 10 }}>
                          Confirm Email &amp; Sign In
                        </Button>
                        <Space style={{ width: "100%", justifyContent: "space-between" }}>
                          <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setPendingConfirmEmail(null)}>
                            ← Back to Sign In
                          </Button>
                          <Button type="link" size="small" style={{ padding: 0 }} onClick={handleResendConfirmation}>
                            Resend Code
                          </Button>
                        </Space>
                      </Form>
                    ) : (
                      <Form form={loginForm} layout="vertical" onFinish={handleLogin} disabled={loading}>
                        <FloatFormItem
                          name="email"
                          label="Email"
                          hasPrefix
                          rules={[
                            { required: true, message: "Please enter your email address." },
                            { type: "email", message: "Please enter a valid email address." },
                          ]}
                        >
                          <Input prefix={<MailOutlined />} placeholder="name@clinic.example" />
                        </FloatFormItem>
                        <FloatFormItem
                          name="password"
                          label="Password"
                          hasPrefix
                          rules={[{ required: true, message: "Please enter your password." }]}
                        >
                          <Input.Password prefix={<LockOutlined />} placeholder="Password" />
                        </FloatFormItem>
                        <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 42, fontWeight: 700 }}>
                          Sign In
                        </Button>
                        {(browserSupportsWebAuthn() || GOOGLE_CLIENT_ID) && (
                          <>
                            <Divider plain style={{ margin: "14px 0", fontSize: 12, color: "var(--color-muted)" }}>
                              OR
                            </Divider>
                            <Space direction="vertical" style={{ width: "100%" }} size={10}>
                              {GOOGLE_CLIENT_ID && (
                                <div ref={googleBtnRef} style={{ display: "flex", justifyContent: "center", width: "100%" }} />
                              )}
                              {browserSupportsWebAuthn() && (
                                <Button
                                  icon={<KeyOutlined />}
                                  block
                                  loading={loading}
                                  onClick={handlePasskeyLogin}
                                  style={{ height: 40, fontWeight: 600 }}
                                >
                                  Sign in with Passkey
                                </Button>
                              )}
                            </Space>
                          </>
                        )}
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
                    children: signupStep === "details" ? (
                      <Form layout="vertical" onFinish={handleRequestSignupOtp} disabled={loading}>
                        <Row gutter={12}>
                          <Col xs={24} sm={12}>
                            <FloatFormItem
                              name="clinicName"
                              label="Clinic Name"
                              hasPrefix
                              rules={[{ required: true, message: "Please enter your clinic name." }]}
                            >
                              <Input ref={clinicNameRef} prefix={<MedicineBoxOutlined />} placeholder="e.g. Horizon Health Clinic" />
                            </FloatFormItem>
                          </Col>
                          <Col xs={24} sm={12}>
                            <FloatFormItem name="branchName" label="Branch Name" hasPrefix>
                              <Input prefix={<BranchesOutlined />} placeholder="e.g. Main Branch" />
                            </FloatFormItem>
                          </Col>
                        </Row>
                        <Row gutter={12}>
                          <Col xs={24} sm={12}>
                            <FloatFormItem
                              name="fullName"
                              label="Doctor / Owner Name"
                              hasPrefix
                              rules={[{ required: true, message: "Please enter the doctor or owner name." }]}
                            >
                              <Input prefix={<UserOutlined />} placeholder="e.g. Dr. Aarav Mehta" />
                            </FloatFormItem>
                          </Col>
                          <Col xs={24} sm={12}>
                            <FloatFormItem name="contactNumbers" label="Contact Number" hasPrefix>
                              <Input prefix={<PhoneOutlined />} placeholder="e.g. +91 90000 00000" />
                            </FloatFormItem>
                          </Col>
                        </Row>
                        <FloatFormItem
                          name="email"
                          label="Email"
                          hasPrefix
                          rules={[
                            { required: true, message: "Please enter your email address." },
                            { type: "email", message: "Please enter a valid email address." },
                          ]}
                        >
                          <Input prefix={<MailOutlined />} autoComplete="off" placeholder="name@clinic.example" />
                        </FloatFormItem>
                        <FloatFormItem
                          name="password"
                          label="Password"
                          hasPrefix
                          rules={[
                            { required: true, message: "Please create a password." },
                            { min: 6, message: "Password must be at least 6 characters." },
                          ]}
                        >
                          <Input.Password prefix={<LockOutlined />} autoComplete="new-password" placeholder="Min 6 characters" />
                        </FloatFormItem>
                        <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 42, fontWeight: 700 }}>
                          Send Verification Code &amp; Continue
                        </Button>
                        {GOOGLE_CLIENT_ID && (
                          <>
                            <Divider plain style={{ margin: "14px 0", fontSize: 12, color: "var(--color-muted)" }}>
                              OR
                            </Divider>
                            <div ref={googleSignupBtnRef} style={{ display: "flex", justifyContent: "center", width: "100%" }} />
                          </>
                        )}
                      </Form>
                    ) : (
                      <Form layout="vertical" onFinish={handleConfirmSignup} disabled={loading}>
                        <Text type="secondary" style={{ display: "block", marginBottom: 14 }}>
                          Enter the 6-digit verification code sent to{" "}
                          <strong>{pendingSignup?.email}</strong> to confirm your registration.
                        </Text>
                        <FloatFormItem
                          name="otpCode"
                          label="6-Digit Verification Code"
                          rules={[{ required: true, message: "Please enter the 6-digit code." }]}
                        >
                          <Input maxLength={6} placeholder="123456" />
                        </FloatFormItem>
                        <Button type="primary" htmlType="submit" block loading={loading} style={{ height: 42, fontWeight: 700, marginBottom: 10 }}>
                          Verify Email &amp; Start Free Trial
                        </Button>
                        <Space style={{ width: "100%", justifyContent: "space-between" }}>
                          <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setSignupStep("details")}>
                            ← Edit Details
                          </Button>
                          <Button
                            type="link"
                            size="small"
                            style={{ padding: 0 }}
                            onClick={() => pendingSignup && handleRequestSignupOtp(pendingSignup)}
                          >
                            Resend Code
                          </Button>
                        </Space>
                      </Form>
                    ),
                  },
                ]}
              />
              )}
            </Card>
          </Col>
        </Row>
      </div>

      <Modal
        title="Reset Password"
        open={forgotOpen}
        onCancel={() => !forgotLoading && setForgotOpen(false)}
        footer={null}
      >
        {forgotStep === "email" ? (
          <Form form={forgotForm} layout="vertical" onFinish={handleSendResetOtp} disabled={forgotLoading}>
            <FloatFormItem
              name="email"
              label="Registered Email"
              hasPrefix
              rules={[
                { required: true, message: "Please enter your email." },
                { type: "email", message: "Enter a valid email address." },
              ]}
            >
              <Input prefix={<MailOutlined />} placeholder="name@clinic.example" />
            </FloatFormItem>
            <Button type="primary" htmlType="submit" block loading={forgotLoading}>
              Send 6-Digit Reset Code
            </Button>
          </Form>
        ) : (
          <Form form={forgotForm} layout="vertical" onFinish={handleResetPassword} disabled={forgotLoading}>
            <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
              Enter the 6-digit code sent to <strong>{forgotEmail}</strong>.
            </Text>
            <FloatFormItem name="code" label="6-Digit Code" rules={[{ required: true, message: "Enter the 6-digit code." }]}>
              <Input maxLength={6} placeholder="123456" />
            </FloatFormItem>
            <FloatFormItem
              name="newPassword"
              label="New Password"
              hasPrefix
              rules={[{ required: true }, { min: 6, message: "Minimum 6 characters." }]}
            >
              <Input.Password prefix={<LockOutlined />} placeholder="New password" />
            </FloatFormItem>
            <Button type="primary" htmlType="submit" block loading={forgotLoading}>
              Reset Password
            </Button>
          </Form>
        )}
      </Modal>
    </PublicLayout>
  );
}
