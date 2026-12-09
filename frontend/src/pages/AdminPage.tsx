import { useEffect, useState } from "react";
import { Cloud, Download, Eye, Mail, Plus, RefreshCw, Settings, ShieldCheck } from "lucide-react";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import SettingsPage from "./SettingsPage";
import AccountSecurityPanel from "../components/AccountSecurityPanel";
import { Badge, Button, EmptyState, Modal, Panel, StatCard, Tabs } from "../components/ui/Primitives";
import { FloatingInput, FloatingPassword, FloatingSelect, SwitchField } from "../components/ui/Field";
import { toast } from "../components/ui/Toast";

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState("clinics");
  const [clinics, setClinics] = useState<any[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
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

  const loadData = async () => {
    setLoading(true);
    try {
      const [c, logs] = await Promise.all([
        apiFetch<any[]>("/api/admin/clinics"),
        apiFetch<any[]>("/api/admin/email-logs"),
      ]);
      setClinics(c);
      setEmailLogs(logs);
    } catch (err: any) {
      toast.error(err.message || "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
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
    if (!clinicName.trim()) errs.clinicName = "Enter clinic name.";
    if (!userFullName.trim()) errs.userFullName = "Enter full name.";
    if (!userEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail.trim())) {
      errs.userEmail = "Enter a valid email address.";
    }
    if (!userPassword || userPassword.length < 6) errs.userPassword = "Minimum 6 characters required.";
    const daysNum = Number(grantDays);
    if (!Number.isFinite(daysNum) || daysNum < 0) errs.grantDays = "Enter valid days.";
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
  const activePaid = clinics.filter((c) => !c.isSuspended && c.isActiveSubscription).length;
  const onTrial = clinics.filter((c) => !c.isSuspended && !c.isActiveSubscription && !c.isExpired).length;
  const suspendedOrExpired = clinics.filter((c) => c.isSuspended || c.isExpired).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: "clinics", label: "Clinics & Users", icon: <ShieldCheck size={15} /> },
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
                <Button size="sm" variant="secondary" icon={<RefreshCw size={14} />} loading={loading} onClick={loadData}>
                  Refresh
                </Button>
                <Button size="sm" variant="secondary" icon={<Cloud size={14} />} loading={backingUp} onClick={handleBackupNow}>
                  Backup to R2
                </Button>
                <Button size="sm" variant="secondary" icon={<Download size={14} />} loading={downloadingDb} onClick={handleDownloadDb}>
                  Download .db
                </Button>
                <Button
                  size="sm"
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
                          {c.isSuspended ? (
                            <Badge tone="red">Suspended</Badge>
                          ) : c.isExpired ? (
                            <Badge tone="amber">Expired</Badge>
                          ) : c.isActiveSubscription ? (
                            <Badge tone="green">Paid Active</Badge>
                          ) : (
                            <Badge tone="blue">Free Trial</Badge>
                          )}
                        </td>
                        <td style={{ whiteSpace: "nowrap", fontSize: 13 }}>
                          {c.subscriptionExpiresAt ? dayjs(c.subscriptionExpiresAt).format("DD MMM YYYY") : "—"}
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
                        <Badge tone={log.status === "Sent" || log.isSuccess ? "green" : "red"}>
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
              srcDoc={previewEmail.bodyHtml || previewEmail.body || "<p>No HTML content stored.</p>"}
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
