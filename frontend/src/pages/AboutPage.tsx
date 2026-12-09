import { useNavigate } from "react-router-dom";
import { ShieldCheck, Zap, CheckCircle2, Cloud } from "lucide-react";
import { PublicLayout } from "../components/PublicLayout";
import { ArrowRightIcon } from "../components/ArrowIcons";
import { Badge, Button, Panel } from "../components/ui/Primitives";

export default function AboutPage() {
  const navigate = useNavigate();

  const pillars = [
    {
      icon: <Zap size={18} color="var(--accent)" />,
      title: "Built for Real OPD Speed",
      desc: "Receptionists register patients and issue tokens in under 15 seconds. Doctors see their live cabin queue, add clinical notes, and generate bills in two clicks.",
    },
    {
      icon: <ShieldCheck size={18} color="var(--success)" />,
      title: "Strict Multi-Tenant Isolation",
      desc: "Every clinic workspace is strictly isolated with role-based permissions, JWT authentication, passkey support, and Google reCAPTCHA v3 protection.",
    },
    {
      icon: <Cloud size={18} color="var(--accent)" />,
      title: "Automated Off-Site Backups",
      desc: "Daily automated SQLite backups are stored on Azure and replicated to Cloudflare R2 with encryption at rest so clinic records and billing ledgers are protected.",
    },
  ];

  return (
    <PublicLayout>
      <section style={{ padding: "56px 0" }}>
        <div className="ui-container" style={{ maxWidth: 960 }}>
          <Badge tone="blue" style={{ marginBottom: 14 }}>
            ABOUT OPDHUB
          </Badge>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", fontWeight: 800, margin: "0 0 14px", letterSpacing: "-0.6px", lineHeight: 1.15 }}>
            Clinical clarity without bloated hospital ERP complexity.
          </h1>
          <p style={{ fontSize: 16, color: "var(--muted)", margin: "0 0 36px", maxWidth: 720, lineHeight: 1.65 }}>
            OPDHub is built and operated by <strong>Proficed</strong> to give independent clinics, polyclinics, and diagnostic centers an effortless daily OPD desk, dues ledger, and billing workflow.
          </p>

          <div className="ui-grid-3" style={{ marginBottom: 36 }}>
            {pillars.map((p) => (
              <Panel key={p.title}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  {p.icon}
                  <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700 }}>{p.title}</h2>
                </div>
                <p style={{ margin: 0, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6 }}>{p.desc}</p>
              </Panel>
            ))}
          </div>

          <Panel
            title="Everything included in one transparent plan"
            extra={
              <Button onClick={() => navigate("/login?mode=signup")}>
                <span>Start 14-Day Free Trial</span>
                <ArrowRightIcon size={13} />
              </Button>
            }
          >
            <div className="ui-grid-2">
              {[
                "Live Receptionist-to-Doctor token queue",
                "Patient case history & pending dues ledger",
                "Clinic-branded A4 receipts",
                "Today's & monthly collection summary",
                "Excel (.xlsx) bill & patient exports",
                "Passkeys, Google Sign-In & role-based staff access",
              ].map((item) => (
                <div key={item} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
                  <CheckCircle2 size={16} color="var(--success)" style={{ flexShrink: 0 }} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </section>
    </PublicLayout>
  );
}
