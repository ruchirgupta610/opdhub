import { useEffect, useState } from "react";
import { Download, Edit3, History, RefreshCw, Search, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge, Button, ConfirmModal, Drawer, EmptyState, Modal, Panel } from "../components/ui/Primitives";
import { FloatingInput, FloatingSelect } from "../components/ui/Field";
import { toast } from "../components/ui/Toast";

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
    loadPatients("");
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
      setPayErr("Enter a valid payment amount.");
      return;
    }
    setPaying(true);
    try {
      await apiFetch(`/api/opd/patients/${history.patient.id}/payments`, {
        method: "POST",
        body: JSON.stringify({ amount: amt, paymentMode: payMode, notes: payNotes.trim() }),
      });
      toast.success("Account payment recorded!");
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
      setEditErr("Patient name is required.");
      return;
    }
    setSavingEdit(true);
    try {
      await apiFetch(`/api/opd/patients/${editingPatient.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: editName.trim(),
          phone: editPhone.trim(),
          age: editAge ? Number(editAge) : null,
          gender: editGender,
        }),
      });
      toast.success("Patient details updated!");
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

  const handleExportCsv = () => {
    const rows = patients.map((p) => ({
      ID: p.id,
      Name: p.fullName,
      Phone: p.phone || "",
      Age: p.age ?? "",
      Gender: p.gender || "",
      TotalBilled: p.totalBilled ?? 0,
      TotalPaid: p.totalPaid ?? 0,
      PendingBalance: p.pendingBalance ?? 0,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Patients");
    XLSX.writeFile(wb, `opdhub-patients-${dayjs().format("YYYY-MM-DD")}.xlsx`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Panel
        title="Patients & Account Dues Ledger"
        extra={
          <>
            <div style={{ width: 260 }}>
              <FloatingInput
                label="Search name or phone"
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
          <EmptyState title="No patients found" description="Try another search query or register a visit from the OPD Desk." />
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Age / Gender</th>
                  <th>Total Billed</th>
                  <th>Paid</th>
                  <th>Pending Balance</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => {
                  const balance = Number(p.pendingBalance ?? 0);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{p.fullName}</div>
                        <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{p.phone || "No phone"}</div>
                      </td>
                      <td>
                        {p.age ?? "—"} {p.gender ? `· ${p.gender}` : ""}
                      </td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>₹{Number(p.totalBilled ?? 0).toFixed(2)}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums", color: "var(--success)" }}>
                        ₹{Number(p.totalPaid ?? 0).toFixed(2)}
                      </td>
                      <td>
                        <Badge tone={balance > 0 ? "amber" : "green"}>
                          {balance > 0 ? `Due ₹${balance.toFixed(2)}` : "Settled"}
                        </Badge>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <Button size="sm" variant="secondary" icon={<History size={13} />} onClick={() => openHistory(p.id)}>
                            History
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Edit3 size={13} />}
                            onClick={() => {
                              setEditingPatient(p);
                              setEditName(p.fullName || "");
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
        <form onSubmit={handleSaveEdit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <FloatingInput
            label="Full Name"
            required
            value={editName}
            onValueChange={(v) => {
              setEditName(v);
              setEditErr("");
            }}
            error={editErr}
          />
          <FloatingInput label="Phone Number" value={editPhone} onValueChange={setEditPhone} />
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

      {/* Delete Patient Confirm */}
      <ConfirmModal
        open={deletingPatient !== null}
        title="Delete Patient?"
        description={`Delete ${deletingPatient?.fullName}? This removes the patient only if they have no locked records.`}
        confirmText="Delete Patient"
        loading={deleting}
        onConfirm={handleDeletePatient}
        onCancel={() => setDeletingPatient(null)}
      />

      {/* History & Dues Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={history ? `${history.patient.fullName} — Case & Dues History` : "Patient History"}
        width={640}
      >
        {history && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div className="ui-grid-3">
              <div style={{ padding: 12, borderRadius: 6, background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>TOTAL BILLED</div>
                <div style={{ fontSize: 18, fontWeight: 800 }}>₹{Number(history.totalBilled ?? 0).toFixed(2)}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 6, background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>TOTAL PAID</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "var(--success)" }}>
                  ₹{Number(history.totalPaid ?? 0).toFixed(2)}
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 6, background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>PENDING DUES</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "var(--warning)" }}>
                  ₹{Number(history.pendingBalance ?? 0).toFixed(2)}
                </div>
              </div>
            </div>

            <Panel title="Record Account Payment">
              <form onSubmit={handleRecordPayment} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="ui-grid-2">
                  <FloatingInput
                    label="Amount (₹)"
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
                <FloatingInput label="Notes (optional)" value={payNotes} onValueChange={setPayNotes} />
                <Button type="submit" loading={paying}>
                  Record Payment
                </Button>
              </form>
            </Panel>

            <Panel title="Clinical Cases">
              {(history.cases || []).length === 0 ? (
                <EmptyState title="No clinical cases recorded" />
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {history.cases.map((c: any) => (
                    <div
                      key={c.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: 12,
                        border: "1px solid var(--border)",
                        borderRadius: 6,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700 }}>{c.title || `Case #${c.id}`}</div>
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>
                          Opened {dayjs(c.createdAt).format("DD MMM YYYY")}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <Badge tone={c.status === "closed" ? "neutral" : "green"}>{c.status}</Badge>
                        <Button size="sm" variant="secondary" onClick={() => handleToggleCase(c.id, c.status)}>
                          {c.status === "closed" ? "Reopen" : "Close"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        )}
      </Drawer>
    </div>
  );
}
