import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, CreditCard, Plus, Printer, RefreshCw, Search, Stethoscope, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/useAuth";
import { printBillDirectly } from "../utils/printBill";
import { Badge, Button, ConfirmModal, EmptyState, Modal, Panel, StatCard } from "../components/ui/Primitives";
import { FloatingInput, FloatingSelect, FloatingTextarea, SwitchField } from "../components/ui/Field";
import { toast } from "../components/ui/toastStore";

export default function OpdDeskPage() {
  const { clinic, user } = useAuth();
  const isDoctor = user?.role === "doctor" || user?.role === "superadmin";

  const [todayIst] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [visits, setVisits] = useState<any[]>([]);
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [visitReasons, setVisitReasons] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Register visit modal
  const [registerOpen, setRegisterOpen] = useState(false);
  const [patientQuery, setPatientQuery] = useState("");
  const [patientSuggestions, setPatientSuggestions] = useState<any[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [pName, setPName] = useState("");
  const [pPhone, setPPhone] = useState("");
  const [pAge, setPAge] = useState("");
  const [pGender, setPGender] = useState("Male");
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");
  const [selectedReasonId, setSelectedReasonId] = useState<string>("");
  const [caseTitle, setCaseTitle] = useState("");
  const [sendInsideNow, setSendInsideNow] = useState(false);
  const [regErrs, setRegErrs] = useState<Record<string, string>>({});
  const [registering, setRegistering] = useState(false);

  // Consult modal
  const [consultVisit, setConsultVisit] = useState<any | null>(null);
  const [consultHistory, setConsultHistory] = useState<any | null>(null);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [diagnosis, setDiagnosis] = useState("");
  const [prescriptionText, setPrescriptionText] = useState("");
  const [includeConsultFee, setIncludeConsultFee] = useState(true);
  const [consultFee, setConsultFee] = useState("300");
  const [selectedInvIds, setSelectedInvIds] = useState<number[]>([]);
  const [completingConsult, setCompletingConsult] = useState(false);

  // Payment modal
  const [payVisit, setPayVisit] = useState<any | null>(null);
  const [payMode, setPayMode] = useState("Cash");
  const [payAmount, setPayAmount] = useState("");
  const [printAfterPay, setPrintAfterPay] = useState(true);
  const [collecting, setCollecting] = useState(false);

  // Cancel visit confirm
  const [cancelVisitId, setCancelVisitId] = useState<number | null>(null);

  const loadVisits = async (d = selectedDate, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiFetch<any[]>(`/api/opd/today?date=${d}`);
      setVisits(data);
    } catch (err: any) {
      if (!silent) toast.error(err.message || "Failed to load OPD queue.");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiFetch<any[]>(`/api/opd/today?date=${selectedDate}`)
      .then((data) => {
        if (active) setVisits(data);
      })
      .catch((err: any) => {
        if (active) toast.error(err.message || "Failed to load OPD queue.");
      });
    return () => {
      active = false;
    };
  }, [selectedDate]);

  const loadCatalogs = () => {
    apiFetch<any[]>("/api/clinic/investigations").then(setInvestigations).catch(() => {});
    apiFetch<any[]>("/api/clinic/visit-reasons").then(setVisitReasons).catch(() => {});
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadVisits(selectedDate, true);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [selectedDate, registerOpen, consultVisit, payVisit, cancelVisitId]);

  useEffect(() => {
    loadCatalogs();
  }, []);

  const searchPatients = async (q: string) => {
    setPatientQuery(q);
    if (q.trim().length < 2) {
      setPatientSuggestions([]);
      return;
    }
    try {
      const res = await apiFetch<any[]>(`/api/opd/patients?search=${encodeURIComponent(q.trim())}`);
      setPatientSuggestions(res.slice(0, 6));
    } catch {
      setPatientSuggestions([]);
    }
  };

  const resetRegister = () => {
    setSelectedPatient(null);
    setPatientQuery("");
    setPatientSuggestions([]);
    setPName("");
    setPPhone("");
    setPAge("");
    setPGender("Male");
    setSelectedCaseId("");
    setSelectedReasonId("");
    setCaseTitle("");
    setSendInsideNow(false);
    setRegErrs({});
  };

  const handleRegisterVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!selectedPatient && !pName.trim()) errs.pName = "Patient Name is required.";
    setRegErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setRegistering(true);
    try {
      const res = await apiFetch<{ id: number }>("/api/opd/register-visit", {
        method: "POST",
        body: JSON.stringify({
          patientId: selectedPatient?.id ?? null,
          patientName: selectedPatient ? selectedPatient.name : pName.trim(),
          patientPhone: selectedPatient ? selectedPatient.phone : pPhone.trim(),
          patientAge: selectedPatient ? selectedPatient.age : pAge ? Number(pAge) : null,
          patientGender: selectedPatient ? selectedPatient.gender : pGender,
          caseId: selectedPatient && selectedCaseId ? Number(selectedCaseId) : null,
          visitReasonId:
            (!selectedPatient || !selectedCaseId) && selectedReasonId && selectedReasonId !== "__other__"
              ? Number(selectedReasonId)
              : null,
          newCaseTitle:
            selectedReasonId === "__other__" || visitReasons.length === 0
              ? caseTitle.trim() || "OPD Consultation"
              : "",
          complaints: "",
        }),
      });
      if (sendInsideNow && res?.id) {
        await apiFetch(`/api/opd/visits/${res.id}/send-inside`, { method: "POST" });
      }
      toast.success("Visit registered.");
      setRegisterOpen(false);
      resetRegister();
      const todayIst = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
      if (selectedDate !== todayIst) {
        setSelectedDate(todayIst);
      } else {
        loadVisits(todayIst);
      }
    } catch (err: any) {
      toast.error(err.message || "Could not register visit.");
    } finally {
      setRegistering(false);
    }
  };

  const handleSendInside = async (visitId: number) => {
    try {
      await apiFetch(`/api/opd/visits/${visitId}/send-inside`, { method: "POST" });
      toast.success("Patient sent inside.");
      loadVisits(selectedDate);
    } catch (err: any) {
      toast.error(err.message || "Failed to update visit.");
    }
  };

  const handleCancelVisit = async () => {
    if (cancelVisitId === null) return;
    try {
      await apiFetch(`/api/opd/visits/${cancelVisitId}`, { method: "DELETE" });
      toast.success("Visit cancelled.");
      setCancelVisitId(null);
      loadVisits(selectedDate);
    } catch (err: any) {
      toast.error(err.message || "Could not cancel visit.");
    }
  };

  const openConsult = async (visit: any) => {
    setConsultVisit(visit);
    setDiagnosis(visit.diagnosis || "");
    setPrescriptionText(visit.prescriptionText || "");
    const defaultFee = Number(clinic?.defaultConsultationFee ?? 300);
    setIncludeConsultFee(defaultFee > 0);
    setConsultFee(String(defaultFee));

    const matchedReason =
      (visit.visitReasonId && visitReasons.find((r) => r.id === visit.visitReasonId)) ||
      (visit.caseTitle &&
        visitReasons.find((r) => r.name.toLowerCase() === String(visit.caseTitle).trim().toLowerCase()));
    const validInvIds = new Set(investigations.map((i) => i.id));
    const preselected = matchedReason
      ? (matchedReason.investigationIds || []).filter((id: number) => validInvIds.has(id))
      : [];
    setSelectedInvIds(preselected);

    setConsultHistory(null);
    setHistoryExpanded(false);
    if (visit.patient?.id) {
      apiFetch<any>(`/api/opd/patients/${visit.patient.id}/history`)
        .then(setConsultHistory)
        .catch(() => {});
    }
  };

  const handleCompleteConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultVisit) return;
    const feeAmount = includeConsultFee ? Math.max(0, Number(consultFee || 0)) : 0;
    const items = [
      ...(includeConsultFee && feeAmount > 0 ? [{ lineItem: "Consultation Fee", amount: feeAmount }] : []),
      ...investigations
        .filter((inv) => selectedInvIds.includes(inv.id))
        .map((inv) => ({ lineItem: inv.name, amount: Number(inv.defaultAmount ?? 0) }))
        .filter((i) => i.amount >= 0),
    ];

    setCompletingConsult(true);
    try {
      await apiFetch(`/api/opd/visits/${consultVisit.id}/complete-consult`, {
        method: "POST",
        body: JSON.stringify({
          complaints: consultVisit.complaints || "",
          diagnosis: diagnosis.trim(),
          prescriptionText: prescriptionText.trim(),
          items,
        }),
      });
      toast.success("Consultation completed.");
      setConsultVisit(null);
      loadVisits(selectedDate);
    } catch (err: any) {
      toast.error(err.message || "Could not complete consultation.");
    } finally {
      setCompletingConsult(false);
    }
  };

  const openPayment = (visit: any) => {
    setPayVisit(visit);
    setPayMode("Cash");
    setPayAmount(String(visit.bill?.totalAmount ?? 0));
    setPrintAfterPay(true);
  };

  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payVisit) return;
    setCollecting(true);
    try {
      const res = await apiFetch<any>(`/api/opd/visits/${payVisit.id}/collect-payment`, {
        method: "POST",
        body: JSON.stringify({
          paymentMode: payMode,
          paidAmount: Number(payAmount || 0),
          notes: "",
        }),
      });
      toast.success("Payment collected.");
      setPayVisit(null);
      loadVisits(selectedDate);
      if (printAfterPay && res.billId && clinic) {
        const fullBill = await apiFetch<any>(`/api/bills/${res.billId}`);
        printBillDirectly(fullBill, clinic);
      }
    } catch (err: any) {
      toast.error(err.message || "Payment collection failed.");
    } finally {
      setCollecting(false);
    }
  };

  const handlePrintExistingBill = async (billId: number) => {
    if (!clinic) return;
    try {
      const full = await apiFetch<any>(`/api/bills/${billId}`);
      printBillDirectly(full, clinic);
    } catch (err: any) {
      toast.error(err.message || "Could not load receipt.");
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "waiting":
        return <Badge tone="amber">Waiting</Badge>;
      case "inside_cabin":
        return <Badge tone="blue">Inside Cabin</Badge>;
      case "collect_payment":
        return <Badge tone="red">Collect Payment</Badge>;
      case "completed":
        return <Badge tone="green">Completed</Badge>;
      default:
        return <Badge tone="neutral">{status}</Badge>;
    }
  };

  const waitingCount = visits.filter((v) => v.queueStatus === "waiting").length;
  const insideCount = visits.filter((v) => v.queueStatus === "inside_cabin").length;
  const billingCount = visits.filter((v) => v.queueStatus === "collect_payment").length;
  const doneCount = visits.filter((v) => v.queueStatus === "completed").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="ui-grid-4">
        <StatCard label="Waiting" value={waitingCount} accent="var(--warning)" />
        <StatCard label="Inside Cabin" value={insideCount} accent="var(--accent)" />
        <StatCard label="Awaiting Payment" value={billingCount} accent="var(--danger)" />
        <StatCard label="Completed" value={doneCount} accent="var(--success)" />
      </div>

      <Panel
        title={
          selectedDate === todayIst
            ? "Today's OPD Queue"
            : `OPD Queue — ${dayjs(selectedDate).format("DD MMM YYYY")}`
        }
        extra={
          <>
            <div style={{ width: 170 }}>
              <FloatingInput label="Queue Date" type="date" compact value={selectedDate} onValueChange={setSelectedDate} />
            </div>
            <Button
              variant="secondary"
              icon={<RefreshCw size={14} />}
              loading={loading}
              onClick={() => {
                loadVisits(selectedDate);
                loadCatalogs();
              }}
            >
              Refresh
            </Button>
            <Button
              icon={<Plus size={14} />}
              onClick={() => {
                resetRegister();
                setRegisterOpen(true);
              }}
            >
              Register Visit
            </Button>
          </>
        }
        bodyStyle={{ padding: 0 }}
      >
        {visits.length === 0 ? (
          <EmptyState title="No patients in queue" description="Click 'Register Visit' to add a patient." />
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Patient</th>
                  <th>Status</th>
                  <th>Case / Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visits.map((v) => (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 800, fontSize: 15, fontVariantNumeric: "tabular-nums" }}>#{v.tokenNumber}</td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{v.patient?.name}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>
                        {v.patient?.phone || "No phone"}
                        {v.patient?.age ? ` · ${v.patient.age}y` : ""}
                      </div>
                    </td>
                    <td>{statusBadge(v.queueStatus)}</td>
                    <td style={{ color: "var(--muted)", fontSize: 13 }}>
                      {v.diagnosis || v.caseTitle || "OPD Consultation"}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {v.queueStatus === "waiting" && (
                          <>
                            <Button size="sm" icon={<ArrowRight size={13} />} onClick={() => handleSendInside(v.id)}>
                              Send Inside
                            </Button>
                            <Button size="sm" variant="danger-outline" icon={<Trash2 size={13} />} onClick={() => setCancelVisitId(v.id)}>
                              Cancel
                            </Button>
                          </>
                        )}
                        {v.queueStatus === "inside_cabin" && isDoctor && (
                          <Button size="sm" icon={<Stethoscope size={13} />} onClick={() => openConsult(v)}>
                            Consult
                          </Button>
                        )}
                        {v.queueStatus === "collect_payment" && (
                          <Button size="sm" icon={<CreditCard size={13} />} onClick={() => openPayment(v)}>
                            Collect Payment
                          </Button>
                        )}
                        {v.queueStatus === "completed" && v.bill?.id && (
                          <Button size="sm" variant="secondary" icon={<Printer size={13} />} onClick={() => handlePrintExistingBill(v.bill.id)}>
                            Print Receipt
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Register Visit Modal */}
      <Modal open={registerOpen} onClose={() => setRegisterOpen(false)} title="Register OPD Visit" width={540}>
        <form onSubmit={handleRegisterVisit} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {!selectedPatient ? (
            <>
              <FloatingInput
                label="Search Existing Patient (Name or Phone)"
                prefix={<Search size={15} />}
                value={patientQuery}
                onValueChange={searchPatients}
              />
              {patientSuggestions.length > 0 && (
                <div style={{ border: "1px solid var(--border)", borderRadius: 6, overflow: "hidden" }}>
                  {patientSuggestions.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPatient(p);
                        setSelectedCaseId(p.openCases?.length ? String(p.openCases[0].id) : "");
                        setPatientSuggestions([]);
                      }}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        background: "var(--surface)",
                        border: "none",
                        borderBottom: "1px solid var(--border)",
                        textAlign: "left",
                        color: "var(--ink)",
                        cursor: "pointer",
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      <strong>{p.name}</strong>
                      <span style={{ color: "var(--muted)", fontSize: 12.5 }}>{p.phone || "No phone"}</span>
                    </button>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--subtle)", fontSize: 11.5, fontWeight: 700, letterSpacing: "0.6px" }}>
                <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
                <span>OR REGISTER NEW PATIENT</span>
                <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
              </div>

              <div className="ui-grid-2">
                <FloatingInput
                  label="Patient Name"
                  required
                  value={pName}
                  onValueChange={(v) => {
                    setPName(v);
                    setRegErrs({});
                  }}
                  error={regErrs.pName}
                />
                <FloatingInput label="Phone" value={pPhone} onValueChange={setPPhone} />
              </div>

              <div className="ui-grid-2">
                <FloatingInput label="Age" type="number" min={0} max={125} value={pAge} onValueChange={setPAge} />
                <FloatingSelect
                  label="Gender"
                  value={pGender}
                  onValueChange={setPGender}
                  options={[
                    { value: "Male", label: "Male" },
                    { value: "Female", label: "Female" },
                    { value: "Other", label: "Other" },
                  ]}
                />
              </div>
            </>
          ) : (
            <div
              style={{
                padding: 12,
                borderRadius: 6,
                background: "var(--accent-soft)",
                border: "1px solid rgba(37, 99, 235, 0.25)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <strong>{selectedPatient.name}</strong>
                <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{selectedPatient.phone || "No phone"}</div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                type="button"
                onClick={() => {
                  setSelectedPatient(null);
                  setSelectedCaseId("");
                }}
              >
                Change
              </Button>
            </div>
          )}

          {selectedPatient && (selectedPatient.openCases || []).length > 0 && (
            <FloatingSelect
              label="Attach to Case"
              value={selectedCaseId}
              onValueChange={setSelectedCaseId}
              options={[
                ...(selectedPatient.openCases || []).map((c: any) => ({
                  value: String(c.id),
                  label: `${c.caseNumber} — ${c.title}`,
                })),
                { value: "", label: "Create New Case" },
              ]}
            />
          )}

          {(!selectedPatient || !selectedCaseId) && (
            <>
              {visitReasons.length > 0 && (
                <FloatingSelect
                  label="Reason for Visit"
                  value={selectedReasonId}
                  onValueChange={(val) => {
                    setSelectedReasonId(val);
                    if (val !== "__other__") setCaseTitle("");
                  }}
                  options={[
                    { value: "", label: "Select reason for visit..." },
                    ...visitReasons.map((r) => ({ value: String(r.id), label: r.name })),
                    { value: "__other__", label: "Other (Enter manually)" },
                  ]}
                />
              )}
              {(visitReasons.length === 0 || selectedReasonId === "__other__") && (
                <FloatingInput label="Visit Reason (Manual)" value={caseTitle} onValueChange={setCaseTitle} />
              )}
            </>
          )}
          <SwitchField label="Send directly to Doctor Cabin" checked={sendInsideNow} onChange={setSendInsideNow} />

          <Button type="submit" size="lg" block loading={registering}>
            Register Visit
          </Button>
        </form>
      </Modal>

      {/* Doctor Consultation Modal */}
      <Modal
        open={consultVisit !== null}
        onClose={() => setConsultVisit(null)}
        title={`Consultation — ${consultVisit?.patient?.name ?? ""}`}
        width={620}
      >
        <form onSubmit={handleCompleteConsult} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {consultHistory && (() => {
            const pastVisits = (consultHistory.cases || []).flatMap((c: any) =>
              (c.visits || [])
                .filter((v: any) => v.id !== consultVisit?.id)
                .map((v: any) => ({ ...v, caseNumber: c.caseNumber, caseTitle: c.title }))
            );
            const previousCasesCount = (consultHistory.cases || []).filter(
              (c: any) => c.id !== consultVisit?.caseId
            ).length;

            return (
              <div style={{ padding: 12, borderRadius: 6, background: "var(--bg-subtle)", border: "1px solid var(--border)", fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <strong>Pending Balance:</strong> ₹{Number(consultHistory.patient?.dueAmount ?? 0).toFixed(2)} ·{" "}
                    <strong>Previous Cases:</strong> {previousCasesCount}
                  </div>
                  {pastVisits.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHistoryExpanded((v) => !v)}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--accent)",
                        fontWeight: 600,
                        fontSize: 12.5,
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      {historyExpanded ? "Hide History" : `View Past Visits (${pastVisits.length})`}
                    </button>
                  )}
                </div>
                {historyExpanded && pastVisits.length > 0 && (
                  <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)", maxHeight: 180, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
                    {pastVisits.map((v: any) => (
                      <div key={v.id} style={{ fontSize: 12, lineHeight: 1.45 }}>
                        <div style={{ fontWeight: 700 }}>
                          {dayjs(v.visitDate).format("DD MMM YYYY")} · {v.caseNumber} ({v.caseTitle})
                        </div>
                        <div style={{ color: "var(--muted)" }}>
                          Dx: {v.diagnosis || "—"} {v.prescriptionText ? `· Rx: ${v.prescriptionText}` : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          <FloatingInput label="Diagnosis" value={diagnosis} onValueChange={setDiagnosis} />
          <FloatingTextarea
            label="Prescription / Clinical Notes"
            hint="Printed on the patient's receipt"
            value={prescriptionText}
            onValueChange={setPrescriptionText}
          />
          <SwitchField
            label="Include Consultation Fee on Bill & Receipt"
            checked={includeConsultFee}
            onChange={(checked) => {
              setIncludeConsultFee(checked);
              if (checked && Number(consultFee || 0) === 0) {
                setConsultFee(String(clinic?.defaultConsultationFee ?? 300));
              }
            }}
          />
          {includeConsultFee && (
            <FloatingInput label="Consultation Fee (₹)" type="number" min={0} value={consultFee} onValueChange={setConsultFee} />
          )}

          {investigations.length > 0 && (
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                {clinic?.catalogHeading || "Investigations"}
              </div>
              <div className="ui-grid-2">
                {investigations.map((inv) => {
                  const checked = selectedInvIds.includes(inv.id);
                  return (
                    <label
                      key={inv.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "9px 12px",
                        border: `1px solid ${checked ? "var(--accent)" : "var(--border)"}`,
                        borderRadius: 6,
                        background: checked ? "var(--accent-soft)" : "var(--surface)",
                        cursor: "pointer",
                        fontSize: 13,
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedInvIds((prev) =>
                              e.target.checked ? [...prev, inv.id] : prev.filter((id) => id !== inv.id)
                            )
                          }
                        />
                        {inv.name}
                      </span>
                      <strong>₹{inv.defaultAmount}</strong>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div
            style={{
              padding: "10px 14px",
              borderRadius: 6,
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 13.5,
            }}
          >
            <span style={{ color: "var(--muted)", fontWeight: 600 }}>Total Bill Preview</span>
            <strong style={{ fontSize: 16, fontVariantNumeric: "tabular-nums" }}>
              ₹{(
                (includeConsultFee ? Number(consultFee || 0) : 0) +
                investigations
                  .filter((i) => selectedInvIds.includes(i.id))
                  .reduce((sum, i) => sum + Number(i.defaultAmount || 0), 0)
              ).toFixed(2)}
            </strong>
          </div>

          <Button type="submit" size="lg" block icon={<CheckCircle2 size={15} />} loading={completingConsult}>
            Finish & Send to Billing
          </Button>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      <Modal
        open={payVisit !== null}
        onClose={() => setPayVisit(null)}
        title={`Collect Payment — ${payVisit?.patient?.name ?? ""}`}
        width={440}
      >
        <form onSubmit={handleCollectPayment} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {payVisit?.bill && (
            <div
              style={{
                padding: 12,
                borderRadius: 6,
                background: "var(--bg-subtle)",
                border: "1px solid var(--border)",
                fontSize: 13,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, marginBottom: 6 }}>
                <span>Bill #{payVisit.bill.billNumber}</span>
                <span>Total: ₹{Number(payVisit.bill.totalAmount ?? 0).toFixed(2)}</span>
              </div>
              {(payVisit.bill.items || []).map((it: any) => (
                <div key={it.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--muted)" }}>
                  <span>{it.lineItem}</span>
                  <span>₹{Number(it.amount ?? 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
          <FloatingSelect
            label="Payment Mode"
            value={payMode}
            onValueChange={setPayMode}
            options={[
              { value: "Cash", label: "Cash" },
              { value: "UPI", label: "UPI" },
              { value: "Card", label: "Card" },
            ]}
          />
          <FloatingInput label="Amount Received (₹)" type="number" min={0} value={payAmount} onValueChange={setPayAmount} />
          <SwitchField label="Print receipt immediately" checked={printAfterPay} onChange={setPrintAfterPay} />
          <Button type="submit" size="lg" block loading={collecting}>
            Confirm Payment
          </Button>
        </form>
      </Modal>

      <ConfirmModal
        open={cancelVisitId !== null}
        title="Cancel Visit?"
        description="Remove this waiting patient from today's queue?"
        confirmText="Cancel Visit"
        onConfirm={handleCancelVisit}
        onCancel={() => setCancelVisitId(null)}
      />
    </div>
  );
}
