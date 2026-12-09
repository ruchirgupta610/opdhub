import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  BriefcaseMedical,
  Printer,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Users,
  ClipboardCheck,
  SlidersHorizontal,
} from "lucide-react";
import { PublicLayout } from "../components/PublicLayout";
import { ArrowRightIcon, ArrowDownIcon } from "../components/ArrowIcons";
import { Badge, Button, Panel } from "../components/ui/Primitives";

export default function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewTab, setPreviewTab] = useState<"queue" | "receipt" | "ledger">("queue");
  const [billingCycle, setBillingCycle] = useState<"annual" | "monthly">("annual");

  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [location.hash]);

  const features = [
    {
      icon: <BriefcaseMedical size={18} color="var(--accent)" />,
      title: "Foyer-to-Cabin Queue Flow",
      desc: "Receptionists register patients and assign tokens in seconds. Doctors see the live cabin queue, record clinical notes, and send bills straight to collection.",
    },
    {
      icon: <ClipboardCheck size={18} color="var(--accent)" />,
      title: "Visit-Linked Prescription & Billing",
      desc: "Configure your clinic's visit reasons and link each to default catalog items—auto-populating the doctor's bill and prescription screen before checkout.",
    },
    {
      icon: <Printer size={18} color="var(--accent)" />,
      title: "Branded Receipts & Patient Dues",
      desc: "Print clinic-branded receipts with your logo, doctor details, and prescription notes; track repeat visits under cases and settle pending balances.",
    },
    {
      icon: <BarChart3 size={18} color="var(--warning)" />,
      title: "Collections & Excel Exports",
      desc: "Monitor today's and monthly collections across Cash, UPI, and Card, and download bill reports or patient dues to Excel (.xlsx) anytime.",
    },
    {
      icon: <Users size={18} color="var(--accent)" />,
      title: "Doctor & Receptionist Permissions",
      desc: "Multi-staff logins with separate roles and doctor-controlled toggles for editing or deleting bills.",
    },
    {
      icon: <ShieldCheck size={18} color="var(--success)" />,
      title: "Private & Automatically Backed Up",
      desc: "Every clinic workspace stays strictly private to your practice with encrypted connections and automatic daily cloud backups.",
    },
  ];

  const workflowSteps = [
    {
      step: "01",
      title: "Reception Desk",
      badge: "Quick Token",
      tone: "blue" as const,
      desc: "Register new patients or look up returning records, pick a visit reason from your clinic's configured dropdown (or type a custom one), and issue sequential daily tokens.",
    },
    {
      step: "02",
      title: "Doctor Cabin",
      badge: "Auto-Populated",
      tone: "neutral" as const,
      desc: "Open the consultation with linked bill and prescription items already pre-filled from the selected visit reason—add or remove items and record clinical notes in seconds.",
    },
    {
      step: "03",
      title: "Billing & Receipt",
      badge: "Real-Time",
      tone: "green" as const,
      desc: "Generate sequential bills automatically, record Cash, UPI, or Card payments, print clinic-branded receipts, and update the patient dues ledger in real time.",
    },
  ];

  const faqs = [
    {
      q: "How long is the free trial and what is included?",
      a: "Every new clinic gets a 14-day free trial with all features unlocked and multi-staff access (2 active staff seats included out of the box—contact us anytime if your clinic needs more). No credit card is required to start.",
    },
    {
      q: "How do pricing and early-renewal discounts work?",
      a: "Listed rates are exclusive of 18% GST: the Monthly Plan is ₹999 / month + 18% GST (with automatic early-renewal discounts on 1, 3, and 6-month renewals: 5% off for 1–6 days left, 8% off for 7–14 days left, 12% off for 15–29 days left, or 20% off for 30+ days left), and the 1-Year Plan is ₹799 / month + 18% GST (billed ₹9,588 + 18% GST for 1 full year / 365 days). An instant Payment Receipt is emailed on checkout, followed by your official GST Tax Invoice within 24 hours.",
    },
    {
      q: "Can we configure visit reasons to auto-fill bill and prescription items?",
      a: "Yes. Doctors can configure common visit reasons in Settings and link each reason to one or more items from the clinic's billing catalog. When the receptionist picks a reason from the dropdown (or types a custom reason if not listed), those linked items auto-populate on the doctor's consultation screen, where the doctor can still add or remove any item before generating the bill.",
    },
    {
      q: "What happens if I don't buy a plan after the 14-day trial or don't renew?",
      a: "OPD operations pause automatically—you are never auto-charged. We retain your clinic data for 30 days after expiry. During these 30 days, operational features remain disabled, but you can renew anytime or download your patients and bills to Excel from the Subscription page. After 30 days without renewal, inactive workspace data is permanently deleted (except statutory GST billing records required under Indian tax law).",
    },
    {
      q: "Is my clinic and patient data private and secure?",
      a: "Yes. Your clinic retains 100% ownership of all patient records, clinical notes, and billing data. Under India's DPDP Act, 2023, your clinic is the Data Fiduciary and Proficed acts strictly as a Data Processor—we never sell, share, or market to your patients. Every clinic workspace is strictly isolated from other clinics, all connections are encrypted over HTTPS, and records are backed up daily to encrypted private cloud storage.",
    },
    {
      q: "Can receptionists edit or delete bills after payment?",
      a: "By default, only Doctors can edit or delete bills. In Settings → Staff & Permissions, the clinic doctor can independently enable or disable receptionist permissions to edit or delete bills at any time.",
    },
    {
      q: "Does OPDHub print prescriptions along with the payment receipt?",
      a: "Yes. When a doctor adds clinical notes or a prescription during consultation, OPDHub includes a dedicated Prescription / Notes section directly on the clinic-branded receipt.",
    },
    {
      q: "Can we export our patient and billing records to Excel?",
      a: "Yes. Both the All Bills ledger (with date-range filters) and the Patients & Dues directory include one-click Export Excel (.xlsx) downloads.",
    },
  ];

  return (
    <PublicLayout>
      {/* Hero */}
      <section style={{ padding: "64px 0 56px", borderBottom: "1px solid var(--border)" }}>
        <div className="ui-container" style={{ textAlign: "center", maxWidth: 920 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 14px",
              borderRadius: 6,
              background: "var(--accent-soft)",
              border: "1px solid rgba(37, 99, 235, 0.22)",
              color: "var(--accent)",
              fontSize: 12.5,
              fontWeight: 600,
              marginBottom: 22,
            }}
          >
            <BriefcaseMedical size={15} style={{ flexShrink: 0 }} />
            <span>Built for Clinics, Polyclinics &amp; Diagnostic Centers</span>
          </div>

          <h1
            style={{
              fontSize: "clamp(28px, 4.8vw, 50px)",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.9px",
              margin: "0 0 18px",
              color: "var(--ink)",
            }}
          >
            Run Your Clinic OPD with{" "}
            <span style={{ color: "var(--accent)" }}>Clarity &amp; Speed.</span>
          </h1>

          <p
            style={{
              fontSize: "clamp(15px, 2vw, 17.5px)",
              color: "var(--muted)",
              maxWidth: 660,
              margin: "0 auto 28px",
              lineHeight: 1.6,
            }}
          >
            Manage live token queues, visit-linked billing templates, patient case histories, branded receipts, and account dues in one fast workspace built for doctors and receptionists.
          </p>

          <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
            <Button size="lg" onClick={() => navigate("/login?mode=signup")}>
              <span>Start 14-Day Free Trial</span>
              <ArrowRightIcon size={14} />
            </Button>
            <Button
              size="lg"
              variant="secondary"
              onClick={() => document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth" })}
            >
              <span>View Pricing</span>
              <ArrowDownIcon size={14} />
            </Button>
          </div>

          <div style={{ fontSize: 12.5, color: "var(--subtle)", marginBottom: 42 }}>
            Setup in 60 seconds · No credit card required · Multi-staff ready
          </div>

          {/* Live Clinic Desk Preview */}
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border-strong)",
              borderRadius: 10,
              overflow: "hidden",
              boxShadow: "var(--shadow-md)",
              textAlign: "left",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "10px 16px",
                background: "var(--bg-subtle)",
                borderBottom: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ef4444" }} />
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#f59e0b" }} />
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#22c55e" }} />
              </div>

              <div
                style={{
                  fontSize: 12,
                  color: "var(--muted)",
                  fontFamily: "monospace",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  minWidth: 0,
                }}
              >
                opdhub.in/opd · Live Clinic Desk
              </div>

              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--muted)",
                  flexShrink: 0,
                  whiteSpace: "nowrap",
                }}
              >
                <span>Sample Clinic</span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                borderBottom: "1px solid var(--border)",
                background: "var(--surface)",
                flexWrap: "wrap",
              }}
            >
              {(
                [
                  { id: "queue", label: "Live OPD Queue" },
                  { id: "receipt", label: "Branded Receipt" },
                  { id: "ledger", label: "Dues & Case Ledger" },
                ] as const
              ).map((t) => {
                const active = previewTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPreviewTab(t.id)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 6,
                      border: active ? "1px solid var(--accent)" : "1px solid var(--border)",
                      background: active ? "var(--accent-soft)" : "var(--bg-subtle)",
                      color: active ? "var(--accent)" : "var(--muted)",
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {previewTab === "queue" && (
              <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
                <div className="ui-grid-3">
                  <div style={{ padding: 16, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", letterSpacing: "0.5px" }}>
                      TODAY'S OPD QUEUE
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, margin: "6px 0 4px" }}>28 Patients</div>
                    <div style={{ fontSize: 12.5, color: "var(--success)", fontWeight: 600 }}>22 completed · 6 waiting</div>
                  </div>

                  <div style={{ padding: 16, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", letterSpacing: "0.5px" }}>
                      MONTHLY COLLECTION
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, margin: "6px 0 4px", fontVariantNumeric: "tabular-nums" }}>
                      ₹2,48,600.00
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--accent)", fontWeight: 600 }}>UPI 62% · Cash 31% · Card 7%</div>
                  </div>

                  <div style={{ padding: 16, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", letterSpacing: "0.5px" }}>
                      PENDING PATIENT DUES
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, margin: "6px 0 4px", fontVariantNumeric: "tabular-nums" }}>
                      ₹6,450.00
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--warning)", fontWeight: 600 }}>4 accounts with open balance</div>
                  </div>
                </div>

                <div style={{ border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
                  {[
                    { token: "#101", name: "Aarav Sharma", meta: "Case C-2612-014 · Follow-Up", status: "Inside Cabin", tone: "blue" as const },
                    { token: "#102", name: "Meera Patel", meta: "Case C-2612-015 · Consultation + ECG", status: "Collect Payment", tone: "red" as const },
                    { token: "#103", name: "Rohan Desai", meta: "Case C-2612-016 · New Visit", status: "Waiting", tone: "amber" as const },
                  ].map((row, idx) => (
                    <div
                      key={row.token}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "10px 14px",
                        borderTop: idx > 0 ? "1px solid var(--border)" : "none",
                        background: "var(--bg-subtle)",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        <span style={{ fontWeight: 700, fontFamily: "monospace", fontSize: 13 }}>{row.token}</span>
                        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{row.name}</span>
                        <span style={{ fontSize: 12, color: "var(--muted)" }}>{row.meta}</span>
                      </div>
                      <Badge tone={row.tone}>{row.status}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewTab === "receipt" && (
              <div style={{ padding: 20 }}>
                <div
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    padding: 18,
                    background: "var(--bg-subtle)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 12,
                      paddingBottom: 12,
                      borderBottom: "1px solid var(--border)",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800 }}>Horizon Health Clinic</div>
                      <div style={{ fontSize: 12.5, color: "var(--muted)" }}>Dr. Aarav Mehta, MBBS, MD · General Medicine</div>
                    </div>
                    <div style={{ textAlign: "right", fontSize: 12, color: "var(--muted)", fontFamily: "monospace" }}>
                      <div>Receipt #1042</div>
                      <div>Mode: UPI</div>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                      <span>OPD Consultation</span>
                      <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>₹300.00</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                      <span>ECG</span>
                      <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>₹250.00</span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      paddingTop: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--muted)", letterSpacing: "0.4px" }}>
                      RUPEES FIVE HUNDRED FIFTY ONLY
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>Total: ₹550.00</div>
                  </div>

                  <div
                    style={{
                      marginTop: 12,
                      padding: "10px 12px",
                      borderRadius: 6,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                      fontSize: 12.5,
                      color: "var(--muted)",
                    }}
                  >
                    <strong style={{ color: "var(--ink)" }}>Prescription / Notes:</strong> Tab Paracetamol 500mg SOS · Follow-up after 5 days with CBC report.
                  </div>
                </div>
              </div>
            )}

            {previewTab === "ledger" && (
              <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
                  {[
                    { code: "C-2612-001", title: "General OPD Consultation · Aarav Sharma", badge: "Settled", tone: "green" as const },
                    { code: "C-2612-002", title: "Follow-Up & Lab Panel · Meera Patel", badge: "Due ₹450.00", tone: "amber" as const },
                    { code: "C-2612-003", title: "Annual Health Check · Kavita Nair", badge: "Settled", tone: "green" as const },
                  ].map((row, idx) => (
                    <div
                      key={row.code}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "11px 14px",
                        borderTop: idx > 0 ? "1px solid var(--border)" : "none",
                        background: "var(--bg-subtle)",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        <span style={{ fontWeight: 700, fontFamily: "monospace", fontSize: 12.5 }}>{row.code}</span>
                        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{row.title}</span>
                      </div>
                      <Badge tone={row.tone}>{row.badge}</Badge>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    padding: "12px 14px",
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    background: "var(--bg-subtle)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                    fontSize: 13,
                  }}
                >
                  <span style={{ fontWeight: 600, color: "var(--muted)" }}>Payment Mode Breakdown (Month)</span>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontVariantNumeric: "tabular-nums" }}>
                    <Badge tone="blue">UPI ₹1,54,100</Badge>
                    <Badge tone="neutral">Cash ₹77,100</Badge>
                    <Badge tone="neutral">Card ₹17,400</Badge>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section style={{ padding: "64px 0", borderBottom: "1px solid var(--border)" }}>
        <div className="ui-container">
          <div style={{ textAlign: "center", maxWidth: 640, margin: "0 auto 40px" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", letterSpacing: "0.8px", marginBottom: 8 }}>
              HOW IT WORKS
            </div>
            <h2 style={{ fontSize: "clamp(24px, 3.6vw, 34px)", fontWeight: 800, margin: "0 0 10px", letterSpacing: "-0.5px" }}>
              From Reception Token to Printed Receipt in Three Steps
            </h2>
          </div>

          <div className="ui-grid-3">
            {workflowSteps.map((s) => (
              <Panel key={s.step}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>
                    {s.step}
                  </span>
                  <Badge tone={s.tone}>{s.badge}</Badge>
                </div>
                <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700 }}>{s.title}</h3>
                <p style={{ margin: 0, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6 }}>{s.desc}</p>
              </Panel>
            ))}
          </div>
        </div>
      </section>

      {/* Smart Visit Templates Spotlight */}
      <section style={{ padding: "64px 0", borderBottom: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
        <div className="ui-container" style={{ maxWidth: 960 }}>
          <div className="ui-grid-2" style={{ alignItems: "center", gap: 36 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", letterSpacing: "0.8px", marginBottom: 8 }}>
                SMART VISIT TEMPLATES
              </div>
              <h2 style={{ fontSize: "clamp(22px, 3.2vw, 30px)", fontWeight: 800, margin: "0 0 12px", letterSpacing: "-0.5px", lineHeight: 1.2 }}>
                Less Clicking in the Cabin. Faster Billing at the Desk.
              </h2>
              <p style={{ color: "var(--muted)", fontSize: 14.5, lineHeight: 1.65, margin: "0 0 18px" }}>
                Doctors define common visit reasons once in Settings and link each to default items from the billing catalog. Receptionists pick from the dropdown—or enter a custom reason when needed—and the doctor opens the patient's chart with the right items already loaded.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {[
                  "Doctor-configurable visit reasons & default bill items",
                  "Manual custom reason fallback right at reception",
                  "Add, adjust, or remove any pre-filled item before billing",
                ].map((point) => (
                  <div key={point} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
                    <CheckCircle2 size={15} color="var(--success)" style={{ flexShrink: 0 }} />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </div>

            <Panel
              title={
                <>
                  <SlidersHorizontal size={15} color="var(--accent)" />
                  <span>Example: Visit Reason Auto-Fill</span>
                </>
              }
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ padding: 12, borderRadius: 6, background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", letterSpacing: "0.5px", marginBottom: 4 }}>
                    1. RECEPTION SELECTS VISIT REASON
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: 13.5 }}>Abdominal Pain · Scan</strong>
                    <Badge tone="blue">Configured</Badge>
                  </div>
                </div>

                <div style={{ padding: 12, borderRadius: 6, background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", letterSpacing: "0.5px", marginBottom: 8 }}>
                    2. AUTO-POPULATED FOR DOCTOR (EDITABLE)
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>Consultation Fee</span>
                      <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>₹300</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>USG Abdomen &amp; Pelvis</span>
                      <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>₹1,100</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "var(--accent)" }}>
                      <span>+ Add or remove any catalog item</span>
                      <Badge tone="green">Ready to Bill</Badge>
                    </div>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" style={{ padding: "64px 0", borderBottom: "1px solid var(--border)", scrollMarginTop: 76 }}>
        <div className="ui-container">
          <div style={{ textAlign: "center", maxWidth: 640, margin: "0 auto 40px" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", letterSpacing: "0.8px", marginBottom: 8 }}>
              WHY OPDHUB
            </div>
            <h2 style={{ fontSize: "clamp(24px, 3.6vw, 34px)", fontWeight: 800, margin: "0 0 10px", letterSpacing: "-0.5px" }}>
              Everything Your Clinic Needs in One Workspace
            </h2>
            <p style={{ color: "var(--muted)", margin: 0, fontSize: 15 }}>
              Built for clinics that want fast patient throughput and accurate accounts without bloated hospital ERP complexity.
            </p>
          </div>

          <div className="ui-grid-3">
            {features.map((f) => (
              <Panel key={f.title}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 7,
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {f.icon}
                  </span>
                  <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 700 }}>{f.title}</h3>
                </div>
                <p style={{ margin: 0, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6 }}>{f.desc}</p>
              </Panel>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" style={{ padding: "64px 0", borderBottom: "1px solid var(--border)", scrollMarginTop: 76 }}>
        <div className="ui-container" style={{ maxWidth: 820 }}>
          <div style={{ textAlign: "center", marginBottom: 36 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", letterSpacing: "0.8px", marginBottom: 8 }}>
              PRICING
            </div>
            <h2 style={{ fontSize: "clamp(24px, 3.6vw, 34px)", fontWeight: 800, margin: "0 0 8px" }}>
              One Plan. Every Feature Included.
            </h2>
            <p style={{ color: "var(--muted)", margin: 0 }}>
              Start with a 14-day free trial. No credit card required.
            </p>
          </div>

          <Panel
            title="OPDHub Clinic Workspace"
            subtitle="14-day free trial · All features included · Multi-staff access"
            style={{ borderColor: "var(--accent)" }}
            extra={
              <div
                style={{
                  display: "inline-flex",
                  padding: 3,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--bg-subtle)",
                  gap: 4,
                }}
              >
                {(
                  [
                    { id: "annual", label: "Annual · Save 20%" },
                    { id: "monthly", label: "Monthly" },
                  ] as const
                ).map((opt) => {
                  const active = billingCycle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBillingCycle(opt.id)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 6,
                        border: "none",
                        background: active ? "var(--accent)" : "transparent",
                        color: active ? "#ffffff" : "var(--muted)",
                        fontSize: 12.5,
                        fontWeight: 600,
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            }
          >
            <div className="ui-grid-2" style={{ alignItems: "center", gap: 28 }}>
              <div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                  <div
                    style={{
                      fontSize: 38,
                      fontWeight: 800,
                      color: billingCycle === "annual" ? "var(--accent)" : "var(--ink)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {billingCycle === "annual" ? "₹799" : "₹999"}{" "}
                    <span style={{ fontSize: 14, fontWeight: 500, color: "var(--muted)" }}>/ month</span>
                  </div>
                  <Badge tone={billingCycle === "annual" ? "blue" : "neutral"}>+ 18% GST</Badge>
                </div>

                <p style={{ color: "var(--muted)", fontSize: 13.5, lineHeight: 1.6, margin: "0 0 20px" }}>
                  {billingCycle === "annual"
                    ? "Billed ₹9,588 + 18% GST for 1 full year (365 days) · Save ₹2,400/year (20% off)."
                    : "Billed ₹999 + 18% GST every 30 days · Save 5%–20% automatically on early renewals."}
                </p>

                <Button size="lg" block onClick={() => navigate("/login?mode=signup")}>
                  <span>Start 14-Day Free Trial</span>
                  <ArrowRightIcon size={14} />
                </Button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {[
                  "Unlimited patients, visits & bills",
                  "Live Receptionist-to-Doctor OPD token queue",
                  "Configurable visit reasons with auto-populated bill & prescription items",
                  "Custom clinic logo & doctor header on printed receipts",
                  "Patient case history & pending dues ledger",
                  "One-click Excel (.xlsx) exports for bills & patient dues",
                ].map((item) => (
                  <div key={item} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
                    <CheckCircle2 size={15} color="var(--success)" style={{ flexShrink: 0 }} />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </div>
      </section>

      {/* FAQs */}
      <section id="faqs" style={{ padding: "64px 0", scrollMarginTop: 76 }}>
        <div className="ui-container" style={{ maxWidth: 820 }}>
          <div style={{ textAlign: "center", marginBottom: 36 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", letterSpacing: "0.8px", marginBottom: 8 }}>
              FAQS
            </div>
            <h2 style={{ fontSize: "clamp(24px, 3.6vw, 34px)", fontWeight: 800, margin: "0 0 8px", letterSpacing: "-0.5px" }}>
              Frequently Asked Questions
            </h2>
            <p style={{ color: "var(--muted)", margin: 0 }}>
              Everything clinics ask about free trials, billing, data privacy, and daily workflows.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    background: "var(--surface)",
                    overflow: "hidden",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    style={{
                      width: "100%",
                      padding: "14px 18px",
                      background: "transparent",
                      border: "none",
                      color: "var(--ink)",
                      fontWeight: 600,
                      fontSize: 14,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <span>{item.q}</span>
                    <ChevronRight
                      size={16}
                      style={{
                        transform: isOpen ? "rotate(90deg)" : "none",
                        transition: "transform 0.16s ease",
                        flexShrink: 0,
                      }}
                    />
                  </button>
                  {isOpen && (
                    <div
                      style={{
                        padding: "0 18px 16px",
                        color: "var(--muted)",
                        fontSize: 13.5,
                        lineHeight: 1.6,
                        borderTop: "1px solid var(--border)",
                        paddingTop: 12,
                      }}
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}