import React, { useState } from "react";
import { Mail, MapPin, Building2, CheckCircle2, User, Phone } from "lucide-react";
import { PublicLayout } from "../components/PublicLayout";
import { apiFetch } from "../api/client";
import { getRecaptchaToken } from "../utils/recaptcha";
import { Alert, Badge, Button, Panel } from "../components/ui/Primitives";
import { FloatingInput, FloatingTextarea } from "../components/ui/Field";
import { toast } from "../components/ui/Toast";
import { ArrowRightIcon } from "../components/ArrowIcons";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [subject, setSubject] = useState("Product Demo & Onboarding");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required.";
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Valid Email is required.";
    }
    if (!subject.trim()) next.subject = "Topic is required.";
    if (!message.trim() || message.trim().length < 5) {
      next.message = "Message is required.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const recaptchaToken = await getRecaptchaToken("contact_submit");
      const res = await apiFetch<{ message: string }>("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          organization: organization.trim(),
          subject: subject.trim(),
          message: message.trim(),
          recaptchaToken,
        }),
      });
      toast.success(res.message || "Inquiry sent successfully!");
      setSubmitted(true);
      setName("");
      setEmail("");
      setPhone("");
      setOrganization("");
      setSubject("Product Demo & Onboarding");
      setMessage("");
      setErrors({});
    } catch (err: any) {
      toast.error(err.message || "Could not send message. Please email hello@opdhub.in directly.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <section style={{ padding: "56px 0" }}>
        <div className="ui-container" style={{ maxWidth: 1040 }}>
          <Badge tone="blue" style={{ marginBottom: 14 }}>
            CONTACT & SUPPORT
          </Badge>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, margin: "0 0 12px", letterSpacing: "-0.5px" }}>
            Get in touch with OPDHub
          </h1>
          <p style={{ fontSize: 15.5, color: "var(--muted)", margin: "0 0 32px", maxWidth: 640 }}>
            Questions about clinic onboarding, receipt branding, or plan renewals? Send us a note and our team will respond promptly.
          </p>

          <div className="ui-grid-2" style={{ alignItems: "start" }}>
            <Panel title="Send a Message" subtitle="We typically respond within one business day">
              {submitted && (
                <Alert tone="success" title="Message received" style={{ marginBottom: 18 }}>
                  Thank you for reaching out. Our team has received your inquiry and will reply shortly.
                </Alert>
              )}

              <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <FloatingInput
                  label="Name"
                  required
                  prefix={<User size={15} />}
                  placeholder="Dr. Aarav Mehta"
                  value={name}
                  onValueChange={(v) => {
                    setName(v);
                    if (errors.name) setErrors((p) => ({ ...p, name: "" }));
                  }}
                  error={errors.name}
                />

                <div className="ui-grid-2">
                  <FloatingInput
                    label="Email"
                    type="email"
                    required
                    prefix={<Mail size={15} />}
                    placeholder="doctor@clinic.in"
                    value={email}
                    onValueChange={(v) => {
                      setEmail(v);
                      if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                    }}
                    error={errors.email}
                  />
                  <FloatingInput
                    label="Phone"
                    prefix={<Phone size={15} />}
                    placeholder="+91 90000 00000"
                    value={phone}
                    onValueChange={setPhone}
                  />
                </div>

                <div className="ui-grid-2">
                  <FloatingInput
                    label="Clinic Name"
                    prefix={<Building2 size={15} />}
                    placeholder="Horizon Health Clinic"
                    value={organization}
                    onValueChange={setOrganization}
                  />
                  <FloatingInput
                    label="Topic"
                    required
                    value={subject}
                    onValueChange={(v) => {
                      setSubject(v);
                      if (errors.subject) setErrors((p) => ({ ...p, subject: "" }));
                    }}
                    error={errors.subject}
                  />
                </div>

                <FloatingTextarea
                  label="Message"
                  required
                  placeholder="Tell us about your clinic workflow or question..."
                  value={message}
                  onValueChange={(v) => {
                    setMessage(v);
                    if (errors.message) setErrors((p) => ({ ...p, message: "" }));
                  }}
                  error={errors.message}
                />

                <Button type="submit" size="lg" block loading={loading}>
                  <span>Send Inquiry</span>
                  <ArrowRightIcon size={14} />
                </Button>
                <p style={{ margin: 0, fontSize: 11.5, color: "var(--muted)", textAlign: "center", lineHeight: 1.5 }}>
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
              </form>
            </Panel>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <Panel title="Registered Office & Billing Details">
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <Building2 size={18} color="var(--accent)" style={{ marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: 2 }}>Proficed</div>
                      <div style={{ color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6 }}>
                        Pramukh Lotus, C-204, PSY Rd, Sargasan,
                        <br />
                        Gandhinagar, Gujarat 382419
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <Mail size={18} color="var(--accent)" style={{ marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: 2 }}>Email</div>
                      <div style={{ fontSize: 13.5 }}>
                        <a href="mailto:hello@opdhub.in">hello@opdhub.in</a>
                        <span style={{ color: "var(--muted)" }}> | </span>
                        <a href="mailto:hello@proficed.com">hello@proficed.com</a>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <MapPin size={18} color="var(--accent)" style={{ marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: 2 }}>GSTIN</div>
                      <div style={{ fontSize: 13.5, fontFamily: "monospace", color: "var(--ink)" }}>24AQYPG5679D1ZD</div>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel title="Onboarding Assistance">
                <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5, color: "var(--muted)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <CheckCircle2 size={15} color="var(--success)" />
                    <span>14-day free trial with instant setup</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <CheckCircle2 size={15} color="var(--success)" />
                    <span>Guided setup for clinic branding & investigation catalog</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <CheckCircle2 size={15} color="var(--success)" />
                    <span>Razorpay-verified subscription payments (+ 18% GST) & GST Tax Invoices delivered within 24 hours</span>
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
