import { useEffect, useState } from "react";
import { Download, Edit3, History, RefreshCw, Search, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/useAuth";
import { Badge, Button, ConfirmModal, Drawer, EmptyState, Modal, Panel } from "../components/ui/Primitives";
import { FloatingInput, FloatingSelect } from "../components/ui/Field";
import { toast } from "../components/ui/toastStore";

export default function PatientsPage() {
  const { user } = useAuth();
  const canDelete = user?.role === "doctor" || user?.role === "superadmin";

  const [patients, setPatients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  // History drawer
  const [history, setHistory] = useState<any | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState("Cash");
  const [payNotes, setPayNotes] = useState("");
  const [payErr, setPayErr] = useState("");
  const [paying, setPaying] = useState(false);

  // Edit patient modal
  const [editingPatient, setEditingPatient] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAge, setEditAge] = useState("");
  const [editGender, setEditGender] = useState("Male");
  const [editErr, setEditErr] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirm
  const [deletingPatient, setDeletingPatient] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPatients = async (q = search) => {
    setLoading(true);
    try {
      const res = await apiFetch<any[]>(`/api/opd/patients?search=${encodeURIComponent(q)}`);
      setPatients(res);
    } catch (err: any) {
      toast.error(err.message || "Failed to load patients.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiFetch<any[]>("/api/opd/patients?search=")
      .then((res) => {
        if (active) setPatients(res);
      })
      .catch((err: any) => {
        if (active) toast.error(err.message || "Failed to load patients.");
      });
    return () => {
      active = false;
    };
  }, []);

  const openHistory = async (patientId: number) => {
    try {
      const res = await apiFetch<any>(`/api/opd/patients/${patientId}/history`);
      setHistory(res);
      setPayAmount("");
      setPayMode("Cash");
      setPayNotes("");
      setPayErr("");
      setDrawerOpen(true);
    } catch (err: any) {
      toast.error(err.message || "Failed to load patient history.");
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!history) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayErr("Amount is required.");
      return;
    }
    setPaying(true);
    try {
      await apiFetch(`/api/opd/patients/${history.patient.id}/payments`, {
        method: "POST",
        body: JSON.stringify({ amount: amt, paymentMode: payMode, notes: payNotes.trim() }),
      });
      toast.success("Payment recorded.");
      setPayAmount("");
      setPayNotes("");
      setPayErr("");
      await openHistory(history.patient.id);
      loadPatients(search);
    } catch (err: any) {
      toast.error(err.message || "Failed to record payment.");
    } finally {
      setPaying(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPatient) return;
    if (!editName.trim()) {
      setEditErr("Patient Name is required.");
      return;
    }
    setSavingEdit(true);
    try {
      await apiFetch(`/api/opd/patients/${editingPatient.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: editName.trim(),
          phone: editPhone.trim(),
          age: editAge ? Number(editAge) : null,
          gender: editGender,
        }),
      });
      toast.success("Patient updated.");
      setEditingPatient(null);
      loadPatients(search);
    } catch (err: any) {
      toast.error(err.message || "Update failed.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePatient = async () => {
    if (!deletingPatient) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/opd/patients/${deletingPatient.id}`, { method: "DELETE" });
      toast.success("Patient deleted.");
      setDeletingPatient(null);
      loadPatients(search);
    } catch (err: any) {
      toast.error(err.message || "Could not delete patient.");
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleCase = async (caseId: number, currentStatus: string) => {
    const nextStatus = currentStatus === "closed" ? "open" : "closed";
    try {
      await apiFetch(`/api/opd/cases/${caseId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(`Case marked ${nextStatus}.`);
      if (history) openHistory(history.patient.id);
    } catch (err: any) {
      toast.error(err.message || "Could not update case status.");
    }
  };

  const handleExportCsv = async () => {
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const allPatients = await apiFetch<any[]>(`/api/opd/patients/export${q}`);
      const rows = (allPatients || []).map((p) => ({
        ID: p.id,
        Name: p.name,
        Phone: p.phone || "",
        Age: p.age ?? "",
        Gender: p.gender || "",
        PendingBalance: p.dueAmount ?? 0,
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Patients");
      XLSX.writeFile(wb, `opdhub-patients-${dayjs().format("YYYY-MM-DD")}.xlsx`);
    } catch (err: any) {
      toast.error(err.message || "Failed to export patients.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Panel
        title="Patients & Dues Ledger"
        extra={
          <>
            <div style={{ width: 240 }}>
              <FloatingInput
                label="Search Patients"
                compact
                prefix={<Search size={15} />}
                value={search}
                onValueChange={(v) => {
                  setSearch(v);
                  loadPatients(v);
                }}
              />
            </div>
            <Button variant="secondary" icon={<RefreshCw size={14} />} loading={loading} onClick={() => loadPatients(search)}>
              Refresh
            </Button>
            <Button variant="secondary" icon={<Download size={14} />} onClick={handleExportCsv}>
              Export Excel
            </Button>
          </>
        }
        bodyStyle={{ padding: 0 }}
      >
        {patients.length === 0 ? (
          <EmptyState title="No patients found" description="Register a visit from the OPD Desk." />
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Age / Gender</th>
                  <th>Open Cases</th>
                  <th>Pending Balance</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => {
                  const balance = Number(p.dueAmount ?? 0);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{p.name}</div>
                        <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{p.phone || "No phone"}</div>
                      </td>
                      <td>
                        {p.age ?? "—"} {p.gender ? `· ${p.gender}` : ""}
                      </td>
                      <td>{(p.openCases || []).length}</td>
                      <td>
                        <Badge tone={balance > 0 ? "amber" : "green"}>
                          {balance > 0 ? `Due ₹${balance.toFixed(2)}` : "Settled"}
                        </Badge>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "nowrap" }}>
                          <Button size="sm" variant="secondary" icon={<History size={13} />} onClick={() => openHistory(p.id)}>
                            History
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Edit3 size={13} />}
                            onClick={() => {
                              setEditingPatient(p);
                              setEditName(p.name || "");
                              setEditPhone(p.phone || "");
                              setEditAge(p.age ? String(p.age) : "");
                              setEditGender(p.gender || "Male");
                              setEditErr("");
                            }}
                          >
                            Edit
                          </Button>
                          {canDelete && (
                            <Button
                              size="sm"
                              variant="danger-outline"
                              icon={<Trash2 size={13} />}
                              onClick={() => setDeletingPatient(p)}
                            >
                              Delete
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Edit Patient Modal */}
      <Modal open={editingPatient !== null} onClose={() => setEditingPatient(null)} title="Edit Patient" width={480}>
        <form onSubmit={handleSaveEdit} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <FloatingInput
            label="Patient Name"
            required
            value={editName}
            onValueChange={(v) => {
              setEditName(v);
              setEditErr("");
            }}
            error={editErr}
          />
          <FloatingInput label="Phone" value={editPhone} onValueChange={setEditPhone} />
          <div className="ui-grid-2">
            <FloatingInput label="Age" type="number" min={0} max={125} value={editAge} onValueChange={setEditAge} />
            <FloatingSelect
              label="Gender"
              value={editGender}
              onValueChange={setEditGender}
              options={[
                { value: "Male", label: "Male" },
                { value: "Female", label: "Female" },
                { value: "Other", label: "Other" },
              ]}
            />
          </div>
          <Button type="submit" block loading={savingEdit}>
            Save Changes
          </Button>
        </form>
      </Modal>

      <ConfirmModal
        open={deletingPatient !== null}
        title="Delete Patient?"
        description={`Permanently delete ${deletingPatient?.name}? Only patients with no visits or bills can be deleted.`}
        confirmText="Delete Patient"
        loading={deleting}
        onConfirm={handleDeletePatient}
        onCancel={() => setDeletingPatient(null)}
      />

      {/* History & Dues Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={history ? `${history.patient.name} — History` : "Patient History"}
        width={620}
      >
        {history && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ padding: 14, borderRadius: 6, background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>PENDING DUES</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: Number(history.patient.dueAmount) > 0 ? "var(--warning)" : "var(--success)" }}>
                ₹{Number(history.patient.dueAmount ?? 0).toFixed(2)}
              </div>
            </div>

            <Panel title="Record Payment">
              <form onSubmit={handleRecordPayment} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="ui-grid-2">
                  <FloatingInput
                    label="Amount"
                    type="number"
                    min={1}
                    required
                    value={payAmount}
                    onValueChange={(v) => {
                      setPayAmount(v);
                      setPayErr("");
                    }}
                    error={payErr}
                  />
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
                </div>
                <FloatingInput label="Notes" value={payNotes} onValueChange={setPayNotes} />
                <Button type="submit" loading={paying}>
                  Record Payment
                </Button>
              </form>
            </Panel>

            <Panel title="Cases">
              {(history.cases || []).length === 0 ? (
                <EmptyState title="No cases recorded" />
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {history.cases.map((c: any) => (
                    <div
                      key={c.id}
                      style={{
                        padding: 12,
                        border: "1px solid var(--border)",
                        borderRadius: 6,
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                        <div>
                          <div style={{ fontWeight: 700 }}>{c.title || `Case #${c.caseNumber || c.id}`}</div>
                          <div style={{ fontSize: 12, color: "var(--muted)" }}>
                            {c.caseNumber ? `${c.caseNumber} · ` : ""}{dayjs(c.createdAt).format("DD MMM YYYY")}
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <Badge tone={c.status === "closed" ? "neutral" : "green"}>
                            {c.status === "closed" ? "Closed" : "Open"}
                          </Badge>
                          <Button size="sm" variant="secondary" onClick={() => handleToggleCase(c.id, c.status)}>
                            {c.status === "closed" ? "Reopen" : "Close"}
                          </Button>
                        </div>
                      </div>
                      {(c.visits || []).length > 0 && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 8, borderTop: "1px solid var(--border)" }}>
                          {c.visits.map((v: any) => (
                            <div key={v.id} style={{ fontSize: 12.5, padding: "6px 8px", background: "var(--bg-subtle)", borderRadius: 6 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                <strong>
                                  {dayjs(v.visitDate).format("DD MMM YYYY")} · Token #{v.tokenNumber}
                                </strong>
                                {v.bill && (
                                  <Badge tone={v.bill.paymentStatus === "paid" ? "green" : v.bill.paymentStatus === "partial" ? "amber" : "red"}>
                                    Bill #{v.bill.billNumber}: ₹{Number(v.bill.totalAmount ?? 0).toFixed(0)} (
                                    {v.bill.paymentStatus ? v.bill.paymentStatus.charAt(0).toUpperCase() + v.bill.paymentStatus.slice(1) : "—"})
                                  </Badge>
                                )}
                              </div>
                              {v.diagnosis && <div style={{ color: "var(--ink)", marginTop: 2 }}>Dx: {v.diagnosis}</div>}
                              {v.prescriptionText && <div style={{ color: "var(--muted)", marginTop: 2 }}>Rx: {v.prescriptionText}</div>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Account Ledger" bodyStyle={{ padding: 0 }}>
              {(history.ledger || []).length === 0 ? (
                <EmptyState title="No ledger entries" />
              ) : (
                <div className="ui-table-wrap">
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Mode</th>
                        <th>Notes</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.ledger.map((l: any) => (
                        <tr key={l.id}>
                          <td style={{ whiteSpace: "nowrap", fontSize: 12.5 }}>
                            {dayjs(l.createdAt).format("DD MMM YYYY")}
                          </td>
                          <td>
                            <Badge tone={l.entryType === "charge" ? "amber" : "green"}>
                              {l.entryType === "charge" ? "Charge" : "Payment"}
                            </Badge>
                          </td>
                          <td style={{ fontSize: 12.5 }}>{l.paymentMode || "—"}</td>
                          <td style={{ fontSize: 12.5, color: "var(--muted)" }}>{l.notes || "—"}</td>
                          <td style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                            {l.entryType === "charge" ? "+" : "-"}₹{Number(l.amount ?? 0).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        )}
      </Drawer>
    </div>
  );
}
