import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Cloud, CreditCard, Download, Eye, Mail, Plus, RefreshCw, Send, Settings, ShieldCheck } from "lucide-react";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import SettingsPage from "./SettingsPage";
import AccountSecurityPanel from "../components/AccountSecurityPanel";
import { Badge, Button, EmptyState, Modal, Panel, StatCard, Tabs } from "../components/ui/Primitives";
import { FloatingInput, FloatingPassword, FloatingSelect, SwitchField } from "../components/ui/Field";
import { toast } from "../components/ui/toastStore";

export default function AdminPage() {
  const [searchParams] = useSearchParams();
  const [tabOverride, setActiveTab] = useState<string | null>(null);
  const activeTab = tabOverride ?? (searchParams.get("tab") === "account" ? "account" : "clinics");
  const [clinics, setClinics] = useState<any[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [clinicName, setClinicName] = useState("");
  const [branchName, setBranchName] = useState("");
  const [userFullName, setUserFullName] = useState("");
  const [userRole, setUserRole] = useState("doctor");
  const [userEmail, setUserEmail] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [grantDays, setGrantDays] = useState("14");
  const [isActiveSubscription, setIsActiveSubscription] = useState(false);
  const [createErrs, setCreateErrs] = useState<Record<string, string>>({});

  const [managingClinicId, setManagingClinicId] = useState<number | null>(null);
  const [previewEmail, setPreviewEmail] = useState<any | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [downloadingDb, setDownloadingDb] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Record<number, File | null>>({});
  const [sendingInvoiceId, setSendingInvoiceId] = useState<number | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [c, logs, pays] = await Promise.all([
        apiFetch<any[]>("/api/admin/clinics"),
        apiFetch<any[]>("/api/admin/email-logs"),
        apiFetch<any[]>("/api/admin/payments"),
      ]);
      setClinics(c);
      setEmailLogs(logs);
      setPayments(pays);
    } catch (err: any) {
      toast.error(err.message || "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<any[]>("/api/admin/clinics"),
      apiFetch<any[]>("/api/admin/email-logs"),
      apiFetch<any[]>("/api/admin/payments"),
    ])
      .then(([c, logs, pays]) => {
        if (!active) return;
        setClinics(c);
        setEmailLogs(logs);
        setPayments(pays);
      })
      .catch((err: any) => {
        if (active) toast.error(err.message || "Failed to load admin data.");
      });
    return () => {
      active = false;
    };
  }, []);

  const handleBackupNow = async () => {
    setBackingUp(true);
    try {
      const res = await apiFetch<{ fileName: string; sizeBytes: number; r2Uploaded?: boolean }>("/api/admin/backup", {
        method: "POST",
      });
      const kb = Math.round((res.sizeBytes || 0) / 1024);
      toast.success(
        `Backup saved: ${res.fileName} (${kb} KB)${res.r2Uploaded ? " & uploaded to Cloudflare R2" : ""}`
      );
    } catch (err: any) {
      toast.error(err.message || "Backup failed.");
    } finally {
      setBackingUp(false);
    }
  };

  const handleDownloadDb = async () => {
    setDownloadingDb(true);
    try {
      const token = localStorage.getItem("opdhub_token");
      const base = import.meta.env.VITE_API_URL || "http://localhost:5000";
      const res = await fetch(`${base}/api/admin/backup/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `opdhub-backup-${dayjs().format("YYYY-MM-DD-HHmm")}.db`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Database backup downloaded.");
    } catch (err: any) {
      toast.error(err.message || "Could not download backup.");
    } finally {
      setDownloadingDb(false);
    }
  };

  const handleDownloadInvoice = async (paymentId: number) => {
    try {
      const token = localStorage.getItem("opdhub_token");
      const base = import.meta.env.VITE_API_URL || "http://localhost:5000";
      const res = await fetch(`${base}/api/billing/payments/${paymentId}/invoice`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `OPDHub-Invoice-${paymentId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err.message || "Could not download invoice.");
    }
  };

  const handleSendInvoice = async (paymentId: number) => {
    const file = selectedFiles[paymentId];
    if (!file) {
      toast.error("Please select a PDF invoice file first.");
      return;
    }

    setSendingInvoiceId(paymentId);
    try {
      const token = localStorage.getItem("opdhub_token");
      const base = import.meta.env.VITE_API_URL || "http://localhost:5000";
      const formData = new FormData();
      formData.append("invoiceFile", file);

      const res = await fetch(`${base}/api/admin/payments/${paymentId}/send-invoice`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || `Upload failed (${res.status})`);
      }

      toast.success(data?.message || "GST invoice uploaded and emailed!");
      setSelectedFiles((prev) => ({ ...prev, [paymentId]: null }));
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Could not send invoice.");
    } finally {
      setSendingInvoiceId(null);
    }
  };

  const resetCreateForm = () => {
    setClinicName("");
    setBranchName("");
    setUserFullName("");
    setUserRole("doctor");
    setUserEmail("");
    setUserPassword("");
    setGrantDays("14");
    setIsActiveSubscription(false);
    setCreateErrs({});
  };

  const handleCreateClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!clinicName.trim()) errs.clinicName = "Clinic Name is required.";
    if (!userFullName.trim()) errs.userFullName = "Full Name is required.";
    if (!userEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail.trim())) {
      errs.userEmail = "Valid Email is required.";
    }
    if (!userPassword || userPassword.length < 6) errs.userPassword = "Password must be at least 6 characters.";
    const daysNum = Number(grantDays);
    if (!Number.isFinite(daysNum) || daysNum < 0) errs.grantDays = "Days Granted must be 0 or more.";
    setCreateErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setCreating(true);
    try {
      await apiFetch("/api/admin/clinics", {
        method: "POST",
        body: JSON.stringify({
          clinicName: clinicName.trim(),
          branchName: branchName.trim(),
          userFullName: userFullName.trim(),
          userEmail: userEmail.trim().toLowerCase(),
          userPassword,
          userRole,
          grantDays: daysNum,
          isActiveSubscription,
        }),
      });
      toast.success("Clinic & user created successfully!");
      setCreateOpen(false);
      resetCreateForm();
      loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to create clinic.");
    } finally {
      setCreating(false);
    }
  };

  const totalClinics = clinics.length;
  const activePaid = clinics.filter((c) => c.status === "active").length;
  const onTrial = clinics.filter((c) => c.status === "trial" || c.status === "trialing").length;
  const suspendedOrExpired = clinics.filter((c) => c.status === "suspended" || c.status === "expired").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: "clinics", label: "Clinics & Users", icon: <ShieldCheck size={15} /> },
          { key: "payments", label: `Subscription Payments (${payments.length})`, icon: <CreditCard size={15} /> },
          { key: "emails", label: `Email Logs (${emailLogs.length})`, icon: <Mail size={15} /> },
          { key: "account", label: "My Account", icon: <Settings size={15} /> },
        ]}
      />

      {activeTab === "clinics" && (
        <>
          <div className="ui-grid-4">
            <StatCard label="Total Clinics" value={totalClinics} />
            <StatCard label="Paid Active" value={activePaid} accent="var(--success)" />
            <StatCard label="Active Trial" value={onTrial} accent="var(--accent)" />
            <StatCard label="Expired / Suspended" value={suspendedOrExpired} accent="var(--danger)" />
          </div>

          <Panel
            title="Superadmin — Clinics & Manual Provisioning"
            extra={
              <>
                <Button variant="secondary" icon={<RefreshCw size={14} />} loading={loading} onClick={loadData}>
                  Refresh
                </Button>
                <Button variant="secondary" icon={<Cloud size={14} />} loading={backingUp} onClick={handleBackupNow}>
                  Backup to R2
                </Button>
                <Button variant="secondary" icon={<Download size={14} />} loading={downloadingDb} onClick={handleDownloadDb}>
                  Download .db
                </Button>
                <Button
                  icon={<Plus size={14} />}
                  onClick={() => {
                    resetCreateForm();
                    setCreateOpen(true);
                  }}
                >
                  Add Clinic & User
                </Button>
              </>
            }
            bodyStyle={{ padding: 0 }}
          >
            {clinics.length === 0 ? (
              <EmptyState title="No clinics found" description="Create a clinic manually or wait for signups." />
            ) : (
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Clinic</th>
                      <th>Status</th>
                      <th>Expires</th>
                      <th>Users</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clinics.map((c) => (
                      <tr key={c.id}>
                        <td style={{ fontVariantNumeric: "tabular-nums", color: "var(--muted)" }}>#{c.id}</td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{c.name}</div>
                          {c.branchName && <div style={{ fontSize: 12, color: "var(--muted)" }}>{c.branchName}</div>}
                        </td>
                        <td>
                          {c.status === "suspended" ? (
                            <Badge tone="red">Suspended</Badge>
                          ) : c.status === "expired" ||
                            ((c.subscriptionEndsAt || c.trialEndsAt) &&
                              new Date(c.subscriptionEndsAt || c.trialEndsAt) <= new Date()) ? (
                            <Badge tone="red">Expired</Badge>
                          ) : c.status === "active" ? (
                            <Badge tone="green">Paid Active</Badge>
                          ) : (
                            <Badge tone="blue">Free Trial</Badge>
                          )}
                        </td>
                        <td style={{ whiteSpace: "nowrap", fontSize: 13 }}>
                          {c.subscriptionEndsAt || c.trialEndsAt
                            ? dayjs(c.subscriptionEndsAt || c.trialEndsAt).format("DD MMM YYYY")
                            : "—"}
                        </td>
                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            {(c.users || []).map((u: any) => (
                              <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <span style={{ fontWeight: 500 }}>{u.fullName}</span>
                                <Badge tone={u.role === "doctor" ? "blue" : "neutral"}>{u.role}</Badge>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td>
                          <Button size="sm" variant="secondary" icon={<Settings size={13} />} onClick={() => setManagingClinicId(c.id)}>
                            Manage
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}

      {activeTab === "payments" && (
        <Panel title="Subscription Payments & GST Breakdown" bodyStyle={{ padding: 0 }}>
          {payments.length === 0 ? (
            <EmptyState title="No paid subscriptions yet" />
          ) : (
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Paid Date</th>
                    <th>Clinic & Owner</th>
                    <th>Order / Payment ID</th>
                    <th>GST Billing Details</th>
                    <th>Tax Breakdown</th>
                    <th>Invoice Delivery</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const isIntraState = (p.billingState || "").trim().toLowerCase() === "gujarat";
                    const pickedFile = selectedFiles[p.id];
                    return (
                      <tr key={p.id}>
                        <td style={{ whiteSpace: "nowrap", fontSize: 12.5, color: "var(--muted)" }}>
                          {dayjs(p.paidAt || p.createdAt).format("DD MMM YYYY, HH:mm")}
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{p.clinicName}</div>
                          <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.ownerEmail || "—"}</div>
                        </td>
                        <td style={{ fontFamily: "monospace", fontSize: 12 }}>
                          <div>{p.razorpayOrderId || "—"}</div>
                          <div style={{ color: "var(--muted)" }}>{p.razorpayPaymentId || "—"}</div>
                        </td>
                        <td style={{ fontSize: 12.5 }}>
                          <div style={{ fontWeight: 600 }}>{p.billingName || p.clinicName}</div>
                          <div style={{ color: "var(--muted)" }}>
                            {p.billingState || "—"} · {p.customerGstin || "B2C"} ·{" "}
                            <span style={{ fontWeight: 600 }}>
                              {p.billingState ? (isIntraState ? "CGST+SGST" : "IGST") : "—"}
                            </span>
                          </div>
                          {p.billingAddress && (
                            <div style={{ fontSize: 11.5, color: "var(--subtle)" }}>{p.billingAddress}</div>
                          )}
                        </td>
                        <td style={{ fontVariantNumeric: "tabular-nums", fontSize: 12.5 }}>
                          <div>Sub: ₹{Number(p.subtotalAmount || p.finalAmount || 0).toFixed(2)}</div>
                          <div style={{ color: "var(--muted)" }}>GST: ₹{Number(p.gstAmount || 0).toFixed(2)}</div>
                          <div style={{ fontWeight: 700 }}>Total: ₹{Number(p.finalAmount || 0).toFixed(2)}</div>
                        </td>
                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 210 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              {p.invoiceSentAt ? (
                                <Badge tone="green">
                                  Sent on {dayjs(p.invoiceSentAt).format("DD MMM YYYY, HH:mm")}
                                </Badge>
                              ) : (
                                <Badge tone="amber">Awaiting Invoice</Badge>
                              )}
                              {p.invoiceUrl && (
                                <button
                                  type="button"
                                  className="btn-link"
                                  onClick={() => handleDownloadInvoice(p.id)}
                                  style={{
                                    fontSize: 12,
                                    fontWeight: 600,
                                    background: "none",
                                    border: "none",
                                    padding: 0,
                                    color: "var(--accent)",
                                    cursor: "pointer",
                                    textDecoration: "underline",
                                  }}
                                >
                                  Download PDF
                                </button>
                              )}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <input
                                type="file"
                                accept="application/pdf"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  setSelectedFiles((prev) => ({ ...prev, [p.id]: f }));
                                }}
                                style={{ fontSize: 11.5, maxWidth: 165 }}
                              />
                              <Button
                                size="sm"
                                variant={p.invoiceSentAt ? "secondary" : "primary"}
                                icon={<Send size={12} />}
                                loading={sendingInvoiceId === p.id}
                                disabled={!pickedFile}
                                onClick={() => handleSendInvoice(p.id)}
                              >
                                {p.invoiceSentAt ? "Resend Invoice" : "Send Invoice"}
                              </Button>
                            </div>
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
      )}

      {activeTab === "emails" && (
        <Panel title="Transactional & Reminder Email Logs" bodyStyle={{ padding: 0 }}>
          {emailLogs.length === 0 ? (
            <EmptyState title="No emails logged yet" />
          ) : (
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Sent At</th>
                    <th>Recipient</th>
                    <th>Subject</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {emailLogs.map((log) => (
                    <tr key={log.id}>
                      <td style={{ whiteSpace: "nowrap", fontSize: 12.5, color: "var(--muted)" }}>
                        {dayjs(log.sentAt || log.createdAt).format("DD MMM YYYY, HH:mm")}
                      </td>
                      <td style={{ fontWeight: 500 }}>{log.toEmail || log.recipient}</td>
                      <td>{log.subject}</td>
                      <td>
                        <Badge tone={(log.status || "").toLowerCase() === "sent" || log.isSuccess ? "green" : "red"}>
                          {log.status || (log.isSuccess ? "Sent" : "Failed")}
                        </Badge>
                      </td>
                      <td>
                        <Button size="sm" variant="secondary" icon={<Eye size={13} />} onClick={() => setPreviewEmail(log)}>
                          Preview
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {activeTab === "account" && <AccountSecurityPanel />}

      {/* Create Clinic & User Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Clinic & User" width={600}>
        <form onSubmit={handleCreateClinic} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="ui-grid-2">
            <FloatingInput
              label="Clinic Name"
              required
              placeholder="Shanti X-Ray & Sonography Clinic"
              value={clinicName}
              onValueChange={(v) => {
                setClinicName(v);
                setCreateErrs((p) => ({ ...p, clinicName: "" }));
              }}
              error={createErrs.clinicName}
            />
            <FloatingInput
              label="Branch Name"
              placeholder="Main Branch"
              value={branchName}
              onValueChange={setBranchName}
            />
          </div>

          <div className="ui-grid-2">
            <FloatingInput
              label="Full Name"
              required
              placeholder="Dr. Aarav Mehta"
              value={userFullName}
              onValueChange={(v) => {
                setUserFullName(v);
                setCreateErrs((p) => ({ ...p, userFullName: "" }));
              }}
              error={createErrs.userFullName}
            />
            <FloatingSelect
              label="Role"
              required
              value={userRole}
              onValueChange={setUserRole}
              options={[
                { value: "doctor", label: "Doctor" },
                { value: "receptionist", label: "Receptionist" },
              ]}
            />
          </div>

          <div className="ui-grid-2">
            <FloatingInput
              label="Email"
              type="email"
              required
              placeholder="doctor@clinic.in"
              value={userEmail}
              onValueChange={(v) => {
                setUserEmail(v);
                setCreateErrs((p) => ({ ...p, userEmail: "" }));
              }}
              error={createErrs.userEmail}
            />
            <FloatingPassword
              label="Password"
              required
              placeholder="Min 6 characters"
              value={userPassword}
              onValueChange={(v) => {
                setUserPassword(v);
                setCreateErrs((p) => ({ ...p, userPassword: "" }));
              }}
              error={createErrs.userPassword}
            />
          </div>

          <div className="ui-grid-2">
            <FloatingInput
              label="Days Granted"
              type="number"
              min={0}
              value={grantDays}
              onValueChange={(v) => {
                setGrantDays(v);
                setCreateErrs((p) => ({ ...p, grantDays: "" }));
              }}
              error={createErrs.grantDays}
            />
            <SwitchField
              label="Mark as Paid Active"
              checked={isActiveSubscription}
              onChange={setIsActiveSubscription}
            />
          </div>

          <Button type="submit" size="lg" block loading={creating}>
            Create Clinic
          </Button>
        </form>
      </Modal>

      {/* Manage Clinic Modal */}
      <Modal
        open={managingClinicId !== null}
        onClose={() => {
          setManagingClinicId(null);
          loadData();
        }}
        title={`Manage Clinic #${managingClinicId ?? ""}`}
        width={960}
      >
        {managingClinicId !== null && (
          <SettingsPage
            manageClinicId={managingClinicId}
            onBack={() => {
              setManagingClinicId(null);
              loadData();
            }}
          />
        )}
      </Modal>

      {/* Email Preview Modal */}
      <Modal
        open={previewEmail !== null}
        onClose={() => setPreviewEmail(null)}
        title={previewEmail?.subject || "Email Preview"}
        width={720}
      >
        {previewEmail && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, color: "var(--muted)" }}>
              <span>
                <strong>To:</strong> {previewEmail.toEmail || previewEmail.recipient}
              </span>
              <span>
                <strong>Status:</strong> {previewEmail.status || (previewEmail.isSuccess ? "Sent" : "Failed")}
              </span>
              <span>
                <strong>Date:</strong> {dayjs(previewEmail.sentAt || previewEmail.createdAt).format("DD MMM YYYY, HH:mm")}
              </span>
            </div>
            <iframe
              title="Email HTML Preview"
              sandbox=""
              srcDoc={previewEmail.htmlBody || previewEmail.bodyHtml || previewEmail.body || "<p>No HTML content stored.</p>"}
              style={{
                width: "100%",
                height: 440,
                border: "1px solid var(--border)",
                borderRadius: 6,
                background: "#ffffff",
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
