import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, CreditCard, Plus, Printer, RefreshCw, Search, Stethoscope, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { printBillDirectly } from "../utils/printBill";
import { Badge, Button, ConfirmModal, EmptyState, Modal, Panel, StatCard } from "../components/ui/Primitives";
import { FloatingInput, FloatingSelect, FloatingTextarea, SwitchField } from "../components/ui/Field";
import { toast } from "../components/ui/Toast";

export default function OpdDeskPage() {
  const { clinic, user } = useAuth();
  const isDoctor = user?.role === "doctor" || user?.role === "superadmin";

  const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [visits, setVisits] = useState<any[]>([]);
  const [investigations, setInvestigations] = useState<any[]>([]);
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
  const [caseTitle, setCaseTitle] = useState("");
  const [sendInsideNow, setSendInsideNow] = useState(false);
  const [regErrs, setRegErrs] = useState<Record<string, string>>({});
  const [registering, setRegistering] = useState(false);

  // Consult modal
  const [consultVisit, setConsultVisit] = useState<any | null>(null);
  const [consultHistory, setConsultHistory] = useState<any | null>(null);
  const [diagnosis, setDiagnosis] = useState("");
  const [prescriptionText, setPrescriptionText] = useState("");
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

  const loadVisits = async (d = selectedDate) => {
    setLoading(true);
    try {
      const data = await apiFetch<any[]>(`/api/opd/today?date=${d}`);
      setVisits(data);
    } catch (err: any) {
      toast.error(err.message || "Failed to load OPD queue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVisits(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    apiFetch<any[]>("/api/clinic/investigations").then(setInvestigations).catch(() => {});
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
    setCaseTitle("");
    setSendInsideNow(false);
    setRegErrs({});
  };

  const handleRegisterVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!selectedPatient && !pName.trim()) errs.pName = "Enter patient full name.";
    setRegErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setRegistering(true);
    try {
      await apiFetch("/api/opd/register-visit", {
        method: "POST",
        body: JSON.stringify({
          patientId: selectedPatient?.id,
          fullName: selectedPatient ? selectedPatient.fullName : pName.trim(),
          phone: selectedPatient ? selectedPatient.phone : pPhone.trim(),
          age: selectedPatient ? selectedPatient.age : pAge ? Number(pAge) : null,
          gender: selectedPatient ? selectedPatient.gender : pGender,
          caseTitle: caseTitle.trim() || "OPD Consultation",
          sendInsideImmediately: sendInsideNow,
        }),
      });
      toast.success("Visit registered in today's OPD queue!");
      setRegisterOpen(false);
      resetRegister();
      loadVisits(selectedDate);
    } catch (err: any) {
      toast.error(err.message || "Could not register visit.");
    } finally {
      setRegistering(false);
    }
  };

  const handleSendInside = async (visitId: number) => {
    try {
      await apiFetch(`/api/opd/visits/${visitId}/send-inside`, { method: "POST" });
      toast.success("Patient sent to doctor's cabin.");
      loadVisits(selectedDate);
    } catch (err: any) {
      toast.error(err.message || "Failed to update visit.");
    }
  };

  const handleCancelVisit = async () => {
    if (cancelVisitId === null) return;
    try {
      await apiFetch(`/api/opd/visits/${cancelVisitId}`, { method: "DELETE" });
      toast.success("Visit removed from queue.");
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
    setConsultFee("300");
    setSelectedInvIds([]);
    setConsultHistory(null);
    if (visit.patient?.id) {
      apiFetch<any>(`/api/opd/patients/${visit.patient.id}/history`)
        .then(setConsultHistory)
        .catch(() => {});
    }
  };

  const handleCompleteConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultVisit) return;
    setCompletingConsult(true);
    try {
      const items = [
        { lineItem: "Consultation Fee", amount: Number(consultFee || 0) },
        ...investigations
          .filter((inv) => selectedInvIds.includes(inv.id))
          .map((inv) => ({ lineItem: inv.name, amount: Number(inv.defaultPrice ?? 0) })),
      ].filter((i) => i.amount > 0);

      await apiFetch(`/api/opd/visits/${consultVisit.id}/complete-consult`, {
        method: "POST",
        body: JSON.stringify({
          diagnosis: diagnosis.trim(),
          prescriptionText: prescriptionText.trim(),
          items,
        }),
      });
      toast.success("Consultation completed & sent to billing!");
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
    setPayAmount(String(visit.bill?.totalAmount ?? visit.pendingAmount ?? 0));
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
        }),
      });
      toast.success("Payment collected!");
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
      case "with_doctor":
      case "inside":
        return <Badge tone="blue">With Doctor</Badge>;
      case "awaiting_payment":
      case "billing":
        return <Badge tone="red">Awaiting Payment</Badge>;
      case "completed":
        return <Badge tone="green">Completed</Badge>;
      default:
        return <Badge tone="neutral">{status}</Badge>;
    }
  };

  const waitingCount = visits.filter((v) => v.status === "waiting").length;
  const insideCount = visits.filter((v) => v.status === "with_doctor" || v.status === "inside").length;
  const billingCount = visits.filter((v) => v.status === "awaiting_payment" || v.status === "billing").length;
  const doneCount = visits.filter((v) => v.status === "completed").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="ui-grid-4">
        <StatCard label="Total Queue" value={visits.length} />
        <StatCard label="Waiting" value={waitingCount} accent="var(--warning)" />
        <StatCard label="With Doctor" value={insideCount} accent="var(--accent)" />
        <StatCard label="Completed / Billing" value={`${doneCount} / ${billingCount}`} accent="var(--success)" />
      </div>

      <Panel
        title="Today's OPD Desk & Token Queue"
        extra={
          <>
            <div style={{ width: 170 }}>
              <FloatingInput label="Queue Date" type="date" compact value={selectedDate} onValueChange={setSelectedDate} />
            </div>
            <Button variant="secondary" icon={<RefreshCw size={14} />} loading={loading} onClick={() => loadVisits(selectedDate)}>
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
          <EmptyState title="No patients in queue for this date" description="Click 'Register Visit' to add a walk-in or follow-up patient." />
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
                      <div style={{ fontWeight: 700 }}>{v.patient?.fullName}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>
                        {v.patient?.phone || "No phone"}
                        {v.patient?.age ? ` · ${v.patient.age}y` : ""}
                      </div>
                    </td>
                    <td>{statusBadge(v.status)}</td>
                    <td style={{ color: "var(--muted)", fontSize: 13 }}>
                      {v.diagnosis || v.case?.title || "OPD Consultation"}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {v.status === "waiting" && (
                          <>
                            <Button size="sm" icon={<ArrowRight size={13} />} onClick={() => handleSendInside(v.id)}>
                              Send Inside
                            </Button>
                            <Button size="sm" variant="danger-outline" icon={<Trash2 size={13} />} onClick={() => setCancelVisitId(v.id)}>
                              Cancel
                            </Button>
                          </>
                        )}
                        {(v.status === "with_doctor" || v.status === "inside") && isDoctor && (
                          <Button size="sm" icon={<Stethoscope size={13} />} onClick={() => openConsult(v)}>
                            Consult
                          </Button>
                        )}
                        {(v.status === "awaiting_payment" || v.status === "billing") && (
                          <Button size="sm" icon={<CreditCard size={13} />} onClick={() => openPayment(v)}>
                            Collect Payment
                          </Button>
                        )}
                        {v.status === "completed" && v.bill?.id && (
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
                      <strong>{p.fullName}</strong>
                      <span style={{ color: "var(--muted)", fontSize: 12.5 }}>{p.phone || "No phone"}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="ui-grid-2">
                <FloatingInput
                  label="Patient Full Name"
                  required
                  value={pName}
                  onValueChange={(v) => {
                    setPName(v);
                    setRegErrs({});
                  }}
                  error={regErrs.pName}
                />
                <FloatingInput label="Phone Number" value={pPhone} onValueChange={setPPhone} />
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
                <strong>{selectedPatient.fullName}</strong>
                <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{selectedPatient.phone || "No phone"}</div>
              </div>
              <Button size="sm" variant="secondary" type="button" onClick={() => setSelectedPatient(null)}>
                Change
              </Button>
            </div>
          )}

          <FloatingInput label="Case / Visit Reason" placeholder="OPD Consultation" value={caseTitle} onValueChange={setCaseTitle} />
          <SwitchField label="Send inside to doctor immediately" checked={sendInsideNow} onChange={setSendInsideNow} />

          <Button type="submit" size="lg" block loading={registering}>
            Register Visit
          </Button>
        </form>
      </Modal>

      {/* Doctor Consultation Modal */}
      <Modal
        open={consultVisit !== null}
        onClose={() => setConsultVisit(null)}
        title={`Consultation — ${consultVisit?.patient?.fullName ?? ""}`}
        width={620}
      >
        <form onSubmit={handleCompleteConsult} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {consultHistory && (
            <div style={{ padding: 12, borderRadius: 6, background: "var(--bg-subtle)", border: "1px solid var(--border)", fontSize: 13 }}>
              <strong>Pending Balance:</strong> ₹{Number(consultHistory.pendingBalance ?? 0).toFixed(2)} ·{" "}
              <strong>Previous Cases:</strong> {(consultHistory.cases || []).length}
            </div>
          )}

          <FloatingInput label="Diagnosis" value={diagnosis} onValueChange={setDiagnosis} />
          <FloatingTextarea label="Prescription / Clinical Notes" value={prescriptionText} onValueChange={setPrescriptionText} />
          <FloatingInput label="Consultation Fee (₹)" type="number" min={0} value={consultFee} onValueChange={setConsultFee} />

          {investigations.length > 0 && (
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                {clinic?.catalogHeading || "Investigations / Procedures"}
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
                      <strong>₹{inv.defaultPrice}</strong>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <Button type="submit" size="lg" block icon={<CheckCircle2 size={15} />} loading={completingConsult}>
            Complete Consultation & Send to Billing
          </Button>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      <Modal
        open={payVisit !== null}
        onClose={() => setPayVisit(null)}
        title={`Collect Payment — ${payVisit?.patient?.fullName ?? ""}`}
        width={440}
      >
        <form onSubmit={handleCollectPayment} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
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
        title="Cancel OPD Visit?"
        description="Remove this waiting patient from today's queue?"
        confirmText="Cancel Visit"
        onConfirm={handleCancelVisit}
        onCancel={() => setCancelVisitId(null)}
      />
    </div>
  );
}
