import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import {
  BriefcaseMedical,
  Building2,
  GitBranch,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  Users,
  Zap,
} from "lucide-react";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getRecaptchaToken } from "../utils/recaptcha";
import PublicLayout from "../components/PublicLayout";
import { Alert, Button, Modal, Panel, Tabs } from "../components/ui/Primitives";
import { FloatingInput, FloatingPassword } from "../components/ui/Field";
import { toast } from "../components/ui/Toast";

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
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const googleSignupBtnRef = useRef<HTMLDivElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<"login" | "signup">(
    searchParams.get("mode") === "signup" ? "signup" : "login"
  );
  const [loading, setLoading] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginErrs, setLoginErrs] = useState<Record<string, string>>({});
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState<string | null>(null);
  const [confirmOtp, setConfirmOtp] = useState("");
  const [confirmErr, setConfirmErr] = useState("");

  // Google onboarding
  const [googleOnboarding, setGoogleOnboarding] = useState<{
    email: string;
    fullName: string;
    googleIdToken: string;
  } | null>(null);
  const [gClinicName, setGClinicName] = useState("");
  const [gBranchName, setGBranchName] = useState("");
  const [gFullName, setGFullName] = useState("");
  const [gContact, setGContact] = useState("");
  const [gErrs, setGErrs] = useState<Record<string, string>>({});

  // Signup state
  const [signupStep, setSignupStep] = useState<"details" | "verify">("details");
  const [sClinicName, setSClinicName] = useState("");
  const [sBranchName, setSBranchName] = useState("");
  const [sFullName, setSFullName] = useState("");
  const [sContact, setSContact] = useState("");
  const [sEmail, setSEmail] = useState("");
  const [sPassword, setSPassword] = useState("");
  const [sConfirmPassword, setSConfirmPassword] = useState("");
  const [sOtp, setSOtp] = useState("");
  const [sErrs, setSErrs] = useState<Record<string, string>>({});
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendingOtp, setResendingOtp] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  // Forgot password
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "reset">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCode, setForgotCode] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotErrs, setForgotErrs] = useState<Record<string, string>>({});
  const [forgotLoading, setForgotLoading] = useState(false);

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
          setGFullName(result.fullName || "");
          setGBranchName("");
          toast.info("Google email verified! Enter your clinic details to start your 14-day free trial.");
        } else {
          toast.success("Signed in with Google.");
        }
      } catch (err: any) {
        toast.error(err.message || "Google sign-in failed.");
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
          width: Math.min(380, googleBtnRef.current.clientWidth || 380),
          text: "continue_with",
          shape: "rectangular",
        });
      }
      if (activeTab === "signup" && signupStep === "details" && googleSignupBtnRef.current) {
        googleSignupBtnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleSignupBtnRef.current, {
          theme: "outline",
          size: "large",
          width: Math.min(380, googleSignupBtnRef.current.clientWidth || 380),
          text: "signup_with",
          shape: "rectangular",
        });
      }
    };

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      renderGoogleBtn();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = renderGoogleBtn;
    document.head.appendChild(script);
  }, [activeTab, signupStep, googleOnboarding]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!loginEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginEmail.trim())) {
      errs.email = "Valid Email is required.";
    }
    if (!loginPassword) errs.password = "Password is required.";
    setLoginErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const res = await login(loginEmail.trim(), loginPassword);
      if (res.requiresEmailConfirmation) {
        setPendingConfirmEmail(res.email || loginEmail.trim().toLowerCase());
        setConfirmOtp("");
        setConfirmErr("");
        toast.info("Please confirm your email address. A 6-digit verification code was sent.");
        return;
      }
      toast.success("Welcome back!");
    } catch (err: any) {
      toast.error(err.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmLoginEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingConfirmEmail) return;
    if (!/^\d{6}$/.test(confirmOtp.trim())) {
      setConfirmErr("6-digit Verification Code is required.");
      return;
    }
    setLoading(true);
    try {
      await confirmLoginEmail(pendingConfirmEmail, confirmOtp.trim());
      toast.success("Email confirmed! Welcome to OPDHub.");
      setPendingConfirmEmail(null);
    } catch (err: any) {
      toast.error(err.message || "Invalid or expired verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmationOtp = async () => {
    if (!pendingConfirmEmail) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/resend-confirmation-otp", {
        method: "POST",
        body: JSON.stringify({ email: pendingConfirmEmail }),
      });
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err.message || "Failed to resend verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeyLogin = async () => {
    setLoading(true);
    try {
      await loginWithPasskey(loginEmail.trim() || undefined);
      toast.success("Signed in with Passkey!");
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        toast.info("Passkey prompt cancelled.");
      } else {
        toast.error(err.message || "Passkey sign-in failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleOnboarding) return;
    const errs: Record<string, string> = {};
    if (!gClinicName.trim()) errs.clinicName = "Clinic Name is required.";
    if (!gFullName.trim()) errs.fullName = "Doctor Name is required.";
    setGErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      await completeGoogleSignup({
        idToken: googleOnboarding.googleIdToken,
        clinicName: gClinicName.trim(),
        branchName: gBranchName.trim(),
        fullName: gFullName.trim(),
        contactNumbers: gContact.trim(),
      });
      toast.success("Clinic workspace created! Welcome to your 14-day free trial.");
      setGoogleOnboarding(null);
    } catch (err: any) {
      toast.error(err.message || "Could not complete clinic registration.");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestSignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!sClinicName.trim()) errs.clinicName = "Clinic Name is required.";
    if (!sFullName.trim()) errs.fullName = "Doctor Name is required.";
    if (!sEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sEmail.trim())) {
      errs.email = "Valid Email is required.";
    }
    if (!sPassword || sPassword.length < 6) errs.password = "Password must be at least 6 characters.";
    if (sConfirmPassword !== sPassword) errs.confirmPassword = "Passwords do not match.";
    setSErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const recaptchaToken = await getRecaptchaToken("signup_otp");
      const res = await apiFetch<{ message: string }>("/api/auth/request-signup-otp", {
        method: "POST",
        body: JSON.stringify({
          clinicName: sClinicName.trim(),
          fullName: sFullName.trim(),
          email: sEmail.trim().toLowerCase(),
          password: sPassword,
          recaptchaToken,
        }),
      });
      setSignupStep("verify");
      setSOtp("");
      setResendCooldown(30);
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err.message || "Could not send verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendSignupOtp = async () => {
    if (resendCooldown > 0 || resendingOtp) return;
    setResendingOtp(true);
    try {
      const recaptchaToken = await getRecaptchaToken("signup_otp");
      const res = await apiFetch<{ message: string }>("/api/auth/request-signup-otp", {
        method: "POST",
        body: JSON.stringify({
          clinicName: sClinicName.trim(),
          fullName: sFullName.trim(),
          email: sEmail.trim().toLowerCase(),
          password: sPassword,
          recaptchaToken,
        }),
      });
      setResendCooldown(30);
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err.message || "Could not resend verification code.");
    } finally {
      setResendingOtp(false);
    }
  };

  const handleVerifySignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(sOtp.trim())) {
      setSErrs({ otp: "6-digit Verification Code is required." });
      return;
    }
    setLoading(true);
    try {
      await signup({
        clinicName: sClinicName.trim(),
        branchName: sBranchName.trim(),
        fullName: sFullName.trim(),
        email: sEmail.trim().toLowerCase(),
        password: sPassword,
        contactNumbers: sContact.trim(),
        otpCode: sOtp.trim(),
      });
      toast.success("Email verified & clinic registered! Welcome to your 14-day free trial.");
    } catch (err: any) {
      toast.error(err.message || "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
      setForgotErrs({ email: "Valid Email is required." });
      return;
    }
    setForgotLoading(true);
    try {
      const recaptchaToken = await getRecaptchaToken("forgot_password");
      const res = await apiFetch<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: forgotEmail.trim(), recaptchaToken }),
      });
      toast.success(res.message);
      setForgotStep("reset");
    } catch (err: any) {
      toast.error(err.message || "Failed to send reset code.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^\d{6}$/.test(forgotCode.trim())) errs.code = "6-digit Verification Code is required.";
    if (!forgotNewPassword || forgotNewPassword.length < 6) errs.password = "New Password must be at least 6 characters.";
    setForgotErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setForgotLoading(true);
    try {
      const recaptchaToken = await getRecaptchaToken("reset_password");
      const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: forgotEmail.trim(),
          code: forgotCode.trim(),
          newPassword: forgotNewPassword,
          recaptchaToken,
        }),
      });
      toast.success(res.message);
      setForgotOpen(false);
      setForgotStep("email");
      setForgotCode("");
      setForgotNewPassword("");
    } catch (err: any) {
      toast.error(err.message || "Reset failed.");
    } finally {
      setForgotLoading(false);
    }
  };

  const webAuthnSupported = browserSupportsWebAuthn();

  return (
    <PublicLayout>
      <section style={{ padding: "48px 0 64px" }}>
        <div
          className="ui-container opd-auth-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.05fr) minmax(0, 460px)",
            gap: 44,
            alignItems: "start",
          }}
        >
          {/* Left SaaS Overview */}
          <div style={{ paddingTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", letterSpacing: "0.8px", marginBottom: 10 }}>
              CLINIC WORKSPACE
            </div>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", fontWeight: 800, lineHeight: 1.12, margin: "0 0 14px", letterSpacing: "-0.7px" }}>
              Run your clinic OPD with <span style={{ color: "var(--accent)" }}>clarity & speed.</span>
            </h1>
            <p style={{ fontSize: 15.5, color: "var(--muted)", margin: "0 0 28px", lineHeight: 1.6, maxWidth: 520 }}>
              Connect your reception desk and doctor cabin in one fast, clutter-free workspace built for modern clinics.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {[
                {
                  icon: <Zap size={18} color="var(--accent)" />,
                  title: "Foyer-to-Cabin OPD Queue",
                  desc: "Receptionists register patients and assign tokens in seconds; doctors complete consults and send bills straight to collection.",
                },
                {
                  icon: <Users size={18} color="var(--success)" />,
                  title: "Cases, Dues Ledger & Branded Receipts",
                  desc: "Track repeat visits under organized clinical cases, settle pending balances, and print clinic-branded receipts.",
                },
                {
                  icon: <ShieldCheck size={18} color="var(--accent)" />,
                  title: "14-Day Free Trial + Early-Renewal Discounts",
                  desc: "Start immediately with 2 active staff seats (Doctors or Receptionists), daily automated backups, and up to 20% off early renewals.",
                },
              ].map((item) => (
                <div key={item.title} style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 8,
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {item.icon}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 2 }}>{item.title}</div>
                    <div style={{ color: "var(--muted)", fontSize: 13.5, lineHeight: 1.55 }}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Auth Panel */}
          <Panel
            title="Get Started"
            subtitle="Sign in to your clinic or launch a 14-day free trial."
          >
            <Tabs
              activeKey={activeTab}
              onChange={(k) => {
                const mode = k === "signup" ? "signup" : "login";
                setActiveTab(mode);
                setPendingConfirmEmail(null);
                setGoogleOnboarding(null);
                setSignupStep("details");
                setSearchParams(mode === "signup" ? { mode: "signup" } : {});
              }}
              items={[
                { key: "login", label: "Sign In" },
                { key: "signup", label: "Start 14-Day Free Trial" },
              ]}
            />

            {googleOnboarding ? (
              <form onSubmit={handleGoogleOnboarding} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <Alert tone="info" title="Complete Clinic Setup">
                  Signed in as <strong>{googleOnboarding.email}</strong>. Enter your clinic details to start your 14-day free trial.
                </Alert>
                <FloatingInput
                  label="Clinic Name"
                  required
                  prefix={<BriefcaseMedical size={15} />}
                  placeholder="Horizon Health Clinic"
                  value={gClinicName}
                  onValueChange={(v) => {
                    setGClinicName(v);
                    setGErrs((p) => ({ ...p, clinicName: "" }));
                  }}
                  error={gErrs.clinicName}
                />
                <FloatingInput
                  label="Branch Name"
                  prefix={<GitBranch size={15} />}
                  placeholder="Optional (e.g. Main Branch)"
                  value={gBranchName}
                  onValueChange={setGBranchName}
                />
                <FloatingInput
                  label="Doctor Name"
                  required
                  prefix={<User size={15} />}
                  value={gFullName}
                  onValueChange={(v) => {
                    setGFullName(v);
                    setGErrs((p) => ({ ...p, fullName: "" }));
                  }}
                  error={gErrs.fullName}
                />
                <FloatingInput
                  label="Phone"
                  prefix={<Phone size={15} />}
                  placeholder="+91 90000 00000"
                  value={gContact}
                  onValueChange={setGContact}
                />
                <div style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.5 }}>
                  By creating a clinic workspace, you agree to our{" "}
                  <Link to="/terms" style={{ color: "var(--accent)", textDecoration: "underline" }}>Terms</Link>,{" "}
                  <Link to="/privacy" style={{ color: "var(--accent)", textDecoration: "underline" }}>Privacy Policy</Link>, and{" "}
                  <Link to="/refund-policy" style={{ color: "var(--accent)", textDecoration: "underline" }}>Refund Policy</Link>.
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <Button variant="secondary" type="button" onClick={() => setGoogleOnboarding(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" block loading={loading}>
                    Launch Clinic Workspace
                  </Button>
                </div>
              </form>
            ) : activeTab === "login" ? (
              pendingConfirmEmail ? (
                <form onSubmit={handleConfirmLoginEmail} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <Alert tone="warning" title="Confirm Your Email">
                    Enter the 6-digit verification code sent to <strong>{pendingConfirmEmail}</strong>.
                  </Alert>
                  <FloatingInput
                    label="Verification Code"
                    required
                    maxLength={6}
                    value={confirmOtp}
                    onValueChange={(v) => {
                      setConfirmOtp(v);
                      setConfirmErr("");
                    }}
                    error={confirmErr}
                  />
                  <Button type="submit" block loading={loading}>
                    Confirm Email & Sign In
                  </Button>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                    <button
                      type="button"
                      onClick={handleResendConfirmationOtp}
                      style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", padding: 0 }}
                    >
                      Resend code
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingConfirmEmail(null)}
                      style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", padding: 0 }}
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleLogin} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <FloatingInput
                    label="Email"
                    type="email"
                    required
                    prefix={<Mail size={15} />}
                    placeholder="name@clinic.example"
                    value={loginEmail}
                    onValueChange={(v) => {
                      setLoginEmail(v);
                      setLoginErrs((p) => ({ ...p, email: "" }));
                    }}
                    error={loginErrs.email}
                  />
                  <FloatingPassword
                    label="Password"
                    required
                    prefix={<Lock size={15} />}
                    placeholder="Password"
                    value={loginPassword}
                    onValueChange={(v) => {
                      setLoginPassword(v);
                      setLoginErrs((p) => ({ ...p, password: "" }));
                    }}
                    error={loginErrs.password}
                  />
                  <Button type="submit" size="lg" block loading={loading}>
                    Sign In
                  </Button>

                  <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--subtle)", fontSize: 12 }}>
                    <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
                    <span>OR</span>
                    <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
                  </div>

                  {GOOGLE_CLIENT_ID && <div ref={googleBtnRef} style={{ display: "flex", justifyContent: "center" }} />}

                  {webAuthnSupported && (
                    <Button type="button" variant="secondary" block icon={<KeyRound size={15} />} onClick={handlePasskeyLogin}>
                      Sign in with Passkey
                    </Button>
                  )}

                  <div style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep("email");
                        setForgotEmail(loginEmail);
                        setForgotErrs({});
                        setForgotOpen(true);
                      }}
                      style={{ background: "none", border: "none", color: "var(--accent)", fontSize: 13, cursor: "pointer", padding: 0 }}
                    >
                      Forgot password?
                    </button>
                  </div>
                </form>
              )
            ) : signupStep === "details" ? (
              <form onSubmit={handleRequestSignupOtp} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {GOOGLE_CLIENT_ID && (
                  <>
                    <div ref={googleSignupBtnRef} style={{ display: "flex", justifyContent: "center" }} />
                    <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--subtle)", fontSize: 12 }}>
                      <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
                      <span>OR</span>
                      <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
                    </div>
                  </>
                )}

                <div className="ui-grid-2">
                  <FloatingInput
                    label="Clinic Name"
                    required
                    prefix={<Building2 size={15} />}
                    placeholder="Horizon Health Clinic"
                    value={sClinicName}
                    onValueChange={(v) => {
                      setSClinicName(v);
                      setSErrs((p) => ({ ...p, clinicName: "" }));
                    }}
                    error={sErrs.clinicName}
                  />
                  <FloatingInput
                    label="Branch Name"
                    prefix={<GitBranch size={15} />}
                    placeholder="Optional (e.g. Main Branch)"
                    value={sBranchName}
                    onValueChange={setSBranchName}
                  />
                </div>

                <div className="ui-grid-2">
                  <FloatingInput
                    label="Doctor Name"
                    required
                    prefix={<User size={15} />}
                    placeholder="Dr. Aarav Mehta"
                    value={sFullName}
                    onValueChange={(v) => {
                      setSFullName(v);
                      setSErrs((p) => ({ ...p, fullName: "" }));
                    }}
                    error={sErrs.fullName}
                  />
                  <FloatingInput
                    label="Phone"
                    prefix={<Phone size={15} />}
                    placeholder="+91 90000 00000"
                    value={sContact}
                    onValueChange={setSContact}
                  />
                </div>

                <FloatingInput
                  label="Email"
                  type="email"
                  required
                  prefix={<Mail size={15} />}
                  placeholder="doctor@clinic.in"
                  value={sEmail}
                  onValueChange={(v) => {
                    setSEmail(v);
                    setSErrs((p) => ({ ...p, email: "" }));
                  }}
                  error={sErrs.email}
                />

                <div className="ui-grid-2">
                  <FloatingPassword
                    label="Password"
                    required
                    prefix={<Lock size={15} />}
                    placeholder="Min 6 characters"
                    value={sPassword}
                    onValueChange={(v) => {
                      setSPassword(v);
                      setSErrs((p) => ({ ...p, password: "" }));
                    }}
                    error={sErrs.password}
                  />
                  <FloatingPassword
                    label="Confirm Password"
                    required
                    prefix={<Lock size={15} />}
                    placeholder="Repeat password"
                    value={sConfirmPassword}
                    onValueChange={(v) => {
                      setSConfirmPassword(v);
                      setSErrs((p) => ({ ...p, confirmPassword: "" }));
                    }}
                    error={sErrs.confirmPassword}
                  />
                </div>

                <div style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.5 }}>
                  By creating a clinic workspace, you agree to our{" "}
                  <Link to="/terms" style={{ color: "var(--accent)", textDecoration: "underline" }}>Terms</Link>,{" "}
                  <Link to="/privacy" style={{ color: "var(--accent)", textDecoration: "underline" }}>Privacy Policy</Link>, and{" "}
                  <Link to="/refund-policy" style={{ color: "var(--accent)", textDecoration: "underline" }}>Refund Policy</Link>.
                </div>
                <Button type="submit" size="lg" block loading={loading}>
                  Continue & Verify Email
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifySignup} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <Alert tone="info" title="Verify Your Email">
                  We sent a 6-digit verification code to <strong>{sEmail}</strong>.
                </Alert>
                <FloatingInput
                  label="Verification Code"
                  required
                  maxLength={6}
                  value={sOtp}
                  onValueChange={(v) => {
                    setSOtp(v);
                    setSErrs((p) => ({ ...p, otp: "" }));
                  }}
                  error={sErrs.otp}
                />
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    loading={resendingOtp}
                    disabled={resendCooldown > 0}
                    onClick={handleResendSignupOtp}
                  >
                    {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : "Resend code"}
                  </Button>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <Button variant="secondary" type="button" onClick={() => setSignupStep("details")}>
                    Back
                  </Button>
                  <Button type="submit" block loading={loading}>
                    Verify & Create Clinic
                  </Button>
                </div>
              </form>
            )}
            <p style={{ margin: "16px 0 0", fontSize: 11.5, color: "var(--muted)", textAlign: "center", lineHeight: 1.5 }}>
              This site is protected by reCAPTCHA and the Google{" "}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
                Privacy Policy
              </a>{" "}
              and{" "}
              <a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">
                Terms of Service
              </a>{" "}
              apply.
            </p>
          </Panel>
        </div>
      </section>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Reset Password" width={420}>
        {forgotStep === "email" ? (
          <form onSubmit={handleSendForgotOtp} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <FloatingInput
              label="Email"
              type="email"
              required
              prefix={<Mail size={15} />}
              value={forgotEmail}
              onValueChange={(v) => {
                setForgotEmail(v);
                setForgotErrs({});
              }}
              error={forgotErrs.email}
            />
            <Button type="submit" block loading={forgotLoading}>
              Send Reset Code
            </Button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <FloatingInput
              label="Verification Code"
              required
              maxLength={6}
              value={forgotCode}
              onValueChange={(v) => {
                setForgotCode(v);
                setForgotErrs((p) => ({ ...p, code: "" }));
              }}
              error={forgotErrs.code}
            />
            <FloatingPassword
              label="New Password"
              required
              prefix={<Lock size={15} />}
              value={forgotNewPassword}
              onValueChange={(v) => {
                setForgotNewPassword(v);
                setForgotErrs((p) => ({ ...p, password: "" }));
              }}
              error={forgotErrs.password}
            />
            <Button type="submit" block loading={forgotLoading}>
              Reset Password
            </Button>
          </form>
        )}
        <p style={{ margin: "14px 0 0", fontSize: 11.5, color: "var(--muted)", textAlign: "center", lineHeight: 1.5 }}>
          Protected by reCAPTCHA · Google{" "}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
            Privacy Policy
          </a>{" "}
          &amp;{" "}
          <a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">
            Terms of Service
          </a>
        </p>
      </Modal>

      <style>{`
        @media (max-width: 900px) {
          .opd-auth-grid {
            grid-template-columns: minmax(0, 1fr) !important;
            gap: 28px !important;
          }
        }
      `}</style>
    </PublicLayout>
  );
}
