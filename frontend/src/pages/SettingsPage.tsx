import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Building2, ClipboardList, Edit3, Plus, Shield, Stethoscope, Trash2, Upload, User, Users } from "lucide-react";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/useAuth";
import AccountSecurityPanel from "../components/AccountSecurityPanel";
import { Badge, Button, ConfirmModal, EmptyState, Modal, Panel, Tabs } from "../components/ui/Primitives";
import { FloatingInput, FloatingPassword, FloatingSelect, FloatingTextarea, SwitchField } from "../components/ui/Field";
import { toast } from "../components/ui/toastStore";

export default function SettingsPage({
  manageClinicId,
  onBack,
}: {
  manageClinicId?: number;
  onBack?: () => void;
}) {
  const { user, refreshMe, logout } = useAuth();
  const isSuperadminManage = Boolean(manageClinicId);
  const isDoctor = user?.role === "doctor" || user?.role === "superadmin";

  const clinicUrl = (path: string) =>
    manageClinicId ? `${path}${path.includes("?") ? "&" : "?"}clinicId=${manageClinicId}` : path;

  const [searchParams] = useSearchParams();
  const [tabOverride, setActiveTab] = useState<string | null>(null);
  const activeTab =
    tabOverride ??
    (!isSuperadminManage && searchParams.get("tab") === "account"
      ? "account"
      : isDoctor || isSuperadminManage
      ? "profile"
      : "account");
  const [clinicData, setClinicData] = useState<any | null>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  // Profile form state
  const [name, setName] = useState("");
  const [branchName, setBranchName] = useState("");
  const [addressLines, setAddressLines] = useState("");
  const [contactNumbers, setContactNumbers] = useState("");
  const [doctorDisplayName, setDoctorDisplayName] = useState("");
  const [doctorQualifications, setDoctorQualifications] = useState("");
  const [doctorDesignation, setDoctorDesignation] = useState("");

  // Catalog & permissions
  const [catalogHeading, setCatalogHeading] = useState("Investigations");
  const [defaultConsultationFee, setDefaultConsultationFee] = useState("300");
  const [allowEditBill, setAllowEditBill] = useState(false);
  const [allowDeleteBill, setAllowDeleteBill] = useState(false);

  // Visit reasons
  const [visitReasons, setVisitReasons] = useState<any[]>([]);
  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [editingReason, setEditingReason] = useState<any | null>(null);
  const [reasonName, setReasonName] = useState("");
  const [reasonInvIds, setReasonInvIds] = useState<number[]>([]);
  const [reasonErr, setReasonErr] = useState("");
  const [deleteReasonId, setDeleteReasonId] = useState<number | null>(null);

  // Staff modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const [stName, setStName] = useState("");
  const [stEmail, setStEmail] = useState("");
  const [stRole, setStRole] = useState("receptionist");
  const [stPassword, setStPassword] = useState("");
  const [stErr, setStErr] = useState("");
  const [deleteStaffId, setDeleteStaffId] = useState<number | null>(null);

  // Investigation modal
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [editingInv, setEditingInv] = useState<any | null>(null);
  const [invName, setInvName] = useState("");
  const [invPrice, setInvPrice] = useState("");
  const [invErr, setInvErr] = useState("");
  const [deleteInvId, setDeleteInvId] = useState<number | null>(null);

  // Superadmin subscription controls
  const [adminDays, setAdminDays] = useState("30");
  const [adminPaid, setAdminPaid] = useState(true);
  const [deleteClinicOpen, setDeleteClinicOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivatePwd, setDeactivatePwd] = useState("");
  const [deactivateErr, setDeactivateErr] = useState("");

  const loadAll = async () => {
    if (!isDoctor && !isSuperadminManage) return;
    try {
      const [c, u, inv, reasons] = await Promise.all([
        apiFetch<any>(clinicUrl("/api/clinic/settings")),
        apiFetch<any[]>(clinicUrl("/api/clinic/users")),
        apiFetch<any[]>(clinicUrl("/api/clinic/investigations")),
        apiFetch<any[]>(clinicUrl("/api/clinic/visit-reasons")),
      ]);
      setClinicData(c);
      setName(c.name || "");
      setBranchName(c.branchName || "");
      setAddressLines(c.addressLines || "");
      setContactNumbers(c.contactNumbers || "");
      setDoctorDisplayName(c.doctorDisplayName || "");
      setDoctorQualifications(c.doctorQualifications || "");
      setDoctorDesignation(c.doctorDesignation || "");
      setCatalogHeading(c.catalogHeading || "Investigations");
      setDefaultConsultationFee(String(c.defaultConsultationFee ?? 300));
      setAllowEditBill(Boolean(c.receptionistCanEditBills));
      setAllowDeleteBill(Boolean(c.receptionistCanDeleteBills));
      setAdminPaid(c.status === "active");
      setStaff(u);
      setInvestigations(inv);
      setVisitReasons(reasons);
    } catch (err: any) {
      toast.error(err.message || "Failed to load clinic settings.");
    }
  };

  useEffect(() => {
    let active = true;
    const url = (path: string) =>
      manageClinicId ? `${path}${path.includes("?") ? "&" : "?"}clinicId=${manageClinicId}` : path;
    Promise.all([
      apiFetch<any>(url("/api/clinic/settings")),
      apiFetch<any[]>(url("/api/clinic/users")),
      apiFetch<any[]>(url("/api/clinic/investigations")),
      apiFetch<any[]>(url("/api/clinic/visit-reasons")),
    ])
      .then(([c, u, inv, reasons]) => {
        if (!active) return;
        setClinicData(c);
        setName(c.name || "");
        setBranchName(c.branchName || "");
        setAddressLines(c.addressLines || "");
        setContactNumbers(c.contactNumbers || "");
        setDoctorDisplayName(c.doctorDisplayName || "");
        setDoctorQualifications(c.doctorQualifications || "");
        setDoctorDesignation(c.doctorDesignation || "");
        setCatalogHeading(c.catalogHeading || "Investigations");
        setDefaultConsultationFee(String(c.defaultConsultationFee ?? 300));
        setAllowEditBill(Boolean(c.receptionistCanEditBills));
        setAllowDeleteBill(Boolean(c.receptionistCanDeleteBills));
        setAdminPaid(c.status === "active");
        setStaff(u);
        setInvestigations(inv);
        setVisitReasons(reasons);
      })
      .catch((err: any) => {
        if (active) toast.error(err.message || "Failed to load clinic settings.");
      });
    return () => {
      active = false;
    };
  }, [manageClinicId]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(clinicUrl("/api/clinic/settings"), {
        method: "PUT",
        body: JSON.stringify({
          name: name.trim(),
          branchName: branchName.trim(),
          addressLines: addressLines.trim(),
          contactNumbers: contactNumbers.trim(),
          doctorDisplayName: doctorDisplayName.trim(),
          doctorQualifications: doctorQualifications.trim(),
          doctorDesignation: doctorDesignation.trim(),
        }),
      });
      toast.success("Clinic profile saved!");
      if (!isSuperadminManage) await refreshMe();
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      e.target.value = "";
      return;
    }
    if (file.size > 500 * 1024) {
      toast.error("Logo must be smaller than 500 KB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiFetch(clinicUrl("/api/clinic/logo"), {
          method: "PATCH",
          body: JSON.stringify({ logoDataUrl: reader.result }),
        });
        toast.success("Clinic logo updated!");
        if (!isSuperadminManage) await refreshMe();
        loadAll();
      } catch (err: any) {
        toast.error(err.message || "Logo upload failed.");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = async () => {
    try {
      await apiFetch(clinicUrl("/api/clinic/logo"), {
        method: "PATCH",
        body: JSON.stringify({ logoDataUrl: "" }),
      });
      toast.success("Logo removed.");
      if (!isSuperadminManage) await refreshMe();
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to remove logo.");
    }
  };

  const handleSavePermissions = async (editVal: boolean, deleteVal: boolean) => {
    setAllowEditBill(editVal);
    setAllowDeleteBill(deleteVal);
    try {
      await apiFetch(clinicUrl("/api/clinic/bill-permissions"), {
        method: "PATCH",
        body: JSON.stringify({ receptionistCanEditBills: editVal, receptionistCanDeleteBills: deleteVal }),
      });
      toast.success("Permissions updated!");
    } catch (err: any) {
      toast.error(err.message || "Failed to update permissions.");
    }
  };

  const handleSaveCatalogHeading = async () => {
    try {
      await apiFetch(clinicUrl("/api/clinic/catalog-heading"), {
        method: "PATCH",
        body: JSON.stringify({ catalogHeading: catalogHeading.trim() || "Investigations" }),
      });
      toast.success("Catalog heading saved!");
    } catch (err: any) {
      toast.error(err.message || "Failed to save heading.");
    }
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stName.trim() || !stEmail.trim()) {
      setStErr("Name and email are required.");
      return;
    }
    if ((!editingStaff || stPassword.length > 0) && stPassword.length < 6) {
      setStErr("Password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    try {
      if (editingStaff) {
        await apiFetch(clinicUrl(`/api/clinic/users/${editingStaff.id}`), {
          method: "PUT",
          body: JSON.stringify({
            fullName: stName.trim(),
            email: stEmail.trim(),
            role: stRole,
            isActive: editingStaff.isActive ?? true,
            newPassword: stPassword || undefined,
          }),
        });
        toast.success("Staff member updated!");
      } else {
        await apiFetch(clinicUrl("/api/clinic/users"), {
          method: "POST",
          body: JSON.stringify({
            fullName: stName.trim(),
            email: stEmail.trim(),
            role: stRole,
            password: stPassword,
          }),
        });
        toast.success("Staff member created!");
      }
      setStaffModalOpen(false);
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to save staff.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async () => {
    if (deleteStaffId === null) return;
    try {
      await apiFetch(clinicUrl(`/api/clinic/users/${deleteStaffId}`), { method: "DELETE" });
      toast.success("Staff member deleted.");
      setDeleteStaffId(null);
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Could not delete staff member.");
    }
  };

  const handleSaveInv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName.trim()) {
      setInvErr("Item name is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = { name: invName.trim(), defaultAmount: Number(invPrice || 0) };
      if (editingInv) {
        await apiFetch(clinicUrl(`/api/clinic/investigations/${editingInv.id}`), {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch(clinicUrl("/api/clinic/investigations"), {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      toast.success("Catalog item saved!");
      setInvModalOpen(false);
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to save item.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInv = async () => {
    if (deleteInvId === null) return;
    try {
      await apiFetch(clinicUrl(`/api/clinic/investigations/${deleteInvId}`), { method: "DELETE" });
      toast.success("Item deleted.");
      setDeleteInvId(null);
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Could not delete item.");
    }
  };

  const handleSaveConsultationFee = async () => {
    const fee = Number(defaultConsultationFee);
    if (Number.isNaN(fee) || fee < 0) {
      toast.error("Default consultation fee cannot be negative.");
      return;
    }
    try {
      await apiFetch(clinicUrl("/api/clinic/consultation-fee"), {
        method: "PATCH",
        body: JSON.stringify({ defaultConsultationFee: fee }),
      });
      toast.success("Default consultation fee updated.");
      if (!isSuperadminManage) await refreshMe();
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to update consultation fee.");
    }
  };

  const handleSaveReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonName.trim()) {
      setReasonErr("Reason name is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = { name: reasonName.trim(), investigationIds: reasonInvIds };
      if (editingReason) {
        await apiFetch(clinicUrl(`/api/clinic/visit-reasons/${editingReason.id}`), {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch(clinicUrl("/api/clinic/visit-reasons"), {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      toast.success("Reason for visit saved!");
      setReasonModalOpen(false);
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to save reason for visit.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReason = async () => {
    if (deleteReasonId === null) return;
    try {
      await apiFetch(clinicUrl(`/api/clinic/visit-reasons/${deleteReasonId}`), { method: "DELETE" });
      toast.success("Reason for visit deleted.");
      setDeleteReasonId(null);
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Could not delete reason for visit.");
    }
  };

  const handleAdminSubUpdate = async () => {
    if (!manageClinicId) return;
    try {
      await apiFetch(`/api/admin/clinics/${manageClinicId}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: adminPaid ? "active" : "trialing",
          extendDays: Number(adminDays || 0),
        }),
      });
      toast.success("Subscription updated!");
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to update subscription.");
    }
  };

  const handleAdminSuspendToggle = async () => {
    if (!manageClinicId || !clinicData) return;
    const isSuspended = clinicData.status === "suspended";
    const isActiveTrial =
      !clinicData.subscriptionEndsAt &&
      !!clinicData.trialEndsAt &&
      new Date(clinicData.trialEndsAt) > new Date();
    const nextStatus = isSuspended ? (isActiveTrial ? "trialing" : "active") : "suspended";
    try {
      await apiFetch(`/api/admin/clinics/${manageClinicId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus, extendDays: 0 }),
      });
      toast.success(isSuspended ? "Clinic reactivated." : "Clinic suspended.");
      loadAll();
    } catch (err: any) {
      toast.error(err.message || "Action failed.");
    }
  };

  const handleAdminDeleteClinic = async () => {
    if (!manageClinicId) return;
    try {
      await apiFetch(`/api/admin/clinics/${manageClinicId}`, { method: "DELETE" });
      toast.success("Clinic deleted.");
      setDeleteClinicOpen(false);
      onBack?.();
    } catch (err: any) {
      toast.error(err.message || "Delete failed.");
    }
  };

  const handleDeactivateClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    const requiresPassword = user?.hasPassword !== false;
    if (!deactivatePwd.trim()) {
      setDeactivateErr(requiresPassword ? "Current Password is required." : "Please type your clinic name to confirm.");
      return;
    }
    try {
      await apiFetch("/api/clinic/deactivate", {
        method: "POST",
        body: JSON.stringify(
          requiresPassword
            ? { currentPassword: deactivatePwd }
            : { confirmClinicName: deactivatePwd.trim() }
        ),
      });
      toast.success("Clinic workspace deactivated.");
      logout();
    } catch (err: any) {
      toast.error(err.message || "Deactivation failed.");
    }
  };

  const tabs =
    isDoctor || isSuperadminManage
      ? [
          { key: "profile", label: "Clinic Profile", icon: <Building2 size={15} /> },
          { key: "staff", label: "Staff & Permissions", icon: <Users size={15} /> },
          { key: "catalog", label: "Billing Catalog", icon: <Stethoscope size={15} /> },
          { key: "visit-reasons", label: "Reasons for Visit", icon: <ClipboardList size={15} /> },
          ...(!isSuperadminManage ? [{ key: "account", label: "My Account", icon: <User size={15} /> }] : []),
          ...(isSuperadminManage ? [{ key: "admin", label: "Subscription & Status", icon: <Shield size={15} /> }] : []),
        ]
      : [{ key: "account", label: "My Account", icon: <User size={15} /> }];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabs} />

      {activeTab === "profile" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Panel title="Clinic Logo">
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              {clinicData?.logoDataUrl && (
                <img
                  src={clinicData.logoDataUrl}
                  alt="Clinic logo"
                  style={{ height: 56, maxWidth: 180, objectFit: "contain", border: "1px solid var(--border)", borderRadius: 6, padding: 4 }}
                />
              )}
              <label className="ui-btn ui-btn-secondary" style={{ cursor: "pointer" }}>
                <Upload size={14} />
                <span>Upload Logo</span>
                <input type="file" accept="image/*" hidden onChange={handleLogoUpload} />
              </label>
              {clinicData?.logoDataUrl && (
                <Button variant="danger-outline" onClick={handleRemoveLogo}>
                  Remove Logo
                </Button>
              )}
            </div>
          </Panel>

          <Panel title="Clinic Details & Receipt Branding">
            <form onSubmit={handleSaveProfile} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="ui-grid-2">
                <FloatingInput label="Clinic Name" required value={name} onValueChange={setName} />
                <FloatingInput label="Branch Name" value={branchName} onValueChange={setBranchName} />
              </div>
              <FloatingInput label="Contact Numbers" value={contactNumbers} onValueChange={setContactNumbers} />
              <FloatingTextarea label="Clinic Address" value={addressLines} onValueChange={setAddressLines} />
              <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: -8 }}>
                Printed in the top-right header of every patient receipt.
              </div>
              <div className="ui-grid-3">
                <FloatingInput label="Doctor Name" value={doctorDisplayName} onValueChange={setDoctorDisplayName} />
                <FloatingInput label="Qualifications" value={doctorQualifications} onValueChange={setDoctorQualifications} />
                <FloatingInput label="Designation" value={doctorDesignation} onValueChange={setDoctorDesignation} />
              </div>
              <Button type="submit" loading={saving} style={{ alignSelf: "flex-start" }}>
                Save Clinic Profile
              </Button>
            </form>
          </Panel>

          {!isSuperadminManage && isDoctor && (
            <Panel title="Danger Zone">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 700 }}>Deactivate Clinic Workspace</div>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>
                    Immediately locks out all staff in this clinic. To reactivate later or request permanent deletion, email hello@opdhub.in.
                  </div>
                </div>
                <Button variant="danger-outline" onClick={() => setDeactivateOpen(true)}>
                  Deactivate Clinic
                </Button>
              </div>
            </Panel>
          )}
        </div>
      )}

      {activeTab === "staff" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Panel title="Receptionist Bill Permissions">
            <div className="ui-grid-2">
              <SwitchField
                label="Allow receptionists to edit bills"
                checked={allowEditBill}
                onChange={(v) => handleSavePermissions(v, allowDeleteBill)}
              />
              <SwitchField
                label="Allow receptionists to delete bills"
                checked={allowDeleteBill}
                onChange={(v) => handleSavePermissions(allowEditBill, v)}
              />
            </div>
          </Panel>

          <Panel
            title="Clinic Staff Accounts"
            extra={
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <Badge tone={staff.filter((u) => u.isActive !== false).length >= 2 ? "amber" : "blue"}>
                  {staff.filter((u) => u.isActive !== false).length} / 2 seats used
                </Badge>
                {!isSuperadminManage && staff.filter((u) => u.isActive !== false).length >= 2 && (
                  <Link
                    to="/support?category=Additional%20Staff%20Seats"
                    style={{ fontSize: 12.5, fontWeight: 600 }}
                  >
                    Need more seats? Contact Support
                  </Link>
                )}
                <Button
                  icon={<Plus size={14} />}
                  disabled={!isSuperadminManage && staff.filter((u) => u.isActive !== false).length >= 2}
                  title={
                    !isSuperadminManage && staff.filter((u) => u.isActive !== false).length >= 2
                      ? "Maximum 2 active staff seats reached"
                      : undefined
                  }
                  onClick={() => {
                    setEditingStaff(null);
                    setStName("");
                    setStEmail("");
                    setStRole("receptionist");
                    setStPassword("");
                    setStErr("");
                    setStaffModalOpen(true);
                  }}
                >
                  Add Staff
                </Button>
              </div>
            }
            bodyStyle={{ padding: 0 }}
          >
            {staff.length === 0 ? (
              <EmptyState title="No staff accounts" />
            ) : (
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.map((u) => (
                      <tr key={u.id}>
                        <td style={{ fontWeight: 700 }}>{u.fullName}</td>
                        <td>{u.email}</td>
                        <td>
                          <Badge tone={u.role === "doctor" ? "blue" : "neutral"}>
                            {u.role === "doctor" ? "Doctor" : u.role === "receptionist" ? "Receptionist" : u.role}
                          </Badge>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<Edit3 size={13} />}
                              onClick={() => {
                                setEditingStaff(u);
                                setStName(u.fullName);
                                setStEmail(u.email);
                                setStRole(u.role);
                                setStPassword("");
                                setStErr("");
                                setStaffModalOpen(true);
                              }}
                            >
                              Edit
                            </Button>
                            {u.id !== user?.id && (
                              <Button size="sm" variant="danger-outline" icon={<Trash2 size={13} />} onClick={() => setDeleteStaffId(u.id)}>
                                Delete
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
        </div>
      )}

      {activeTab === "catalog" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Panel title="Default Consultation Fee">
            <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 240 }}>
                <FloatingInput
                  label="Default Consultation Fee (₹)"
                  type="number"
                  min={0}
                  hint="Pre-filled in the Doctor Consultation screen (set to 0 if not charged by default)."
                  value={defaultConsultationFee}
                  onValueChange={setDefaultConsultationFee}
                />
              </div>
              <Button size="lg" onClick={handleSaveConsultationFee}>Save Fee</Button>
            </div>
          </Panel>

          <Panel title="Catalog Section Heading">
            <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 240 }}>
                <FloatingInput
                  label="Catalog Heading"
                  hint="Printed above line items on patient receipts (e.g., Investigation Details, Procedures)."
                  value={catalogHeading}
                  onValueChange={setCatalogHeading}
                />
              </div>
              <Button size="lg" onClick={handleSaveCatalogHeading}>Save Heading</Button>
            </div>
          </Panel>

          <Panel
            title={catalogHeading || "Investigations"}
            extra={
              <Button
                icon={<Plus size={14} />}
                onClick={() => {
                  setEditingInv(null);
                  setInvName("");
                  setInvPrice("");
                  setInvErr("");
                  setInvModalOpen(true);
                }}
              >
                Add Item
              </Button>
            }
            bodyStyle={{ padding: 0 }}
          >
            {investigations.length === 0 ? (
              <EmptyState title="No items yet" description="Add common lab tests or procedures for quick one-click billing." />
            ) : (
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Item Name</th>
                      <th>Default Price</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {investigations.map((item) => (
                      <tr key={item.id}>
                        <td style={{ fontWeight: 600 }}>{item.name}</td>
                        <td style={{ fontVariantNumeric: "tabular-nums" }}>₹{item.defaultAmount}</td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<Edit3 size={13} />}
                              onClick={() => {
                                setEditingInv(item);
                                setInvName(item.name);
                                setInvPrice(String(item.defaultAmount));
                                setInvErr("");
                                setInvModalOpen(true);
                              }}
                            >
                              Edit
                            </Button>
                            <Button size="sm" variant="danger-outline" icon={<Trash2 size={13} />} onClick={() => setDeleteInvId(item.id)}>
                              Delete
                            </Button>
                          </div>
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

      {activeTab === "visit-reasons" && (
        <Panel
          title="Reasons for Visit & Auto-Populated Catalog Items"
          extra={
            <Button
              icon={<Plus size={14} />}
              onClick={() => {
                setEditingReason(null);
                setReasonName("");
                setReasonInvIds([]);
                setReasonErr("");
                setReasonModalOpen(true);
              }}
            >
              Add Reason
            </Button>
          }
          bodyStyle={{ padding: 0 }}
        >
          {visitReasons.length === 0 ? (
            <EmptyState
              title="No reasons for visit yet"
              description="Configure common visit reasons and link billing catalog items that auto-populate for the doctor."
            />
          ) : (
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Reason for Visit</th>
                    <th>Auto-Populated Catalog Items</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visitReasons.map((reason) => {
                    const linkedIds: number[] = reason.investigationIds || [];
                    const linkedItems = investigations.filter((inv) => linkedIds.includes(inv.id));
                    return (
                      <tr key={reason.id}>
                        <td style={{ fontWeight: 600 }}>{reason.name}</td>
                        <td>
                          {linkedItems.length === 0 ? (
                            <span style={{ color: "var(--muted)", fontSize: 12.5 }}>None</span>
                          ) : (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              {linkedItems.map((inv) => (
                                <Badge key={inv.id} tone="blue">
                                  {inv.name} (₹{inv.defaultAmount})
                                </Badge>
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<Edit3 size={13} />}
                              onClick={() => {
                                setEditingReason(reason);
                                setReasonName(reason.name);
                                setReasonInvIds(linkedIds);
                                setReasonErr("");
                                setReasonModalOpen(true);
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="danger-outline"
                              icon={<Trash2 size={13} />}
                              onClick={() => setDeleteReasonId(reason.id)}
                            >
                              Delete
                            </Button>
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

      {activeTab === "account" && <AccountSecurityPanel />}

      {activeTab === "admin" && isSuperadminManage && (
        <Panel title="Superadmin Subscription & Status Controls">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="ui-grid-2">
              <FloatingInput label="Extend Days" type="number" value={adminDays} onValueChange={setAdminDays} />
              <SwitchField label="Paid Active" checked={adminPaid} onChange={setAdminPaid} />
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button onClick={handleAdminSubUpdate}>Save Subscription</Button>
              <Button variant="secondary" onClick={handleAdminSuspendToggle}>
                {clinicData?.status === "suspended" ? "Unsuspend Clinic" : "Suspend Clinic"}
              </Button>
              <Button variant="danger-outline" onClick={() => setDeleteClinicOpen(true)}>
                Delete Clinic
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {/* Staff Modal */}
      <Modal open={staffModalOpen} onClose={() => setStaffModalOpen(false)} title={editingStaff ? "Edit Staff Member" : "Add Staff Member"} width={460}>
        <form onSubmit={handleSaveStaff} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <FloatingInput label="Full Name" required value={stName} onValueChange={(v) => { setStName(v); setStErr(""); }} error={stErr} />
          <FloatingInput
            label="Email"
            type="email"
            required
            value={stEmail}
            onValueChange={setStEmail}
            hint="Use a real email if this staff member will sign in with Google or reset their own password."
          />
          <FloatingSelect
            label="Role"
            value={stRole}
            onValueChange={setStRole}
            options={[
              { value: "doctor", label: "Doctor" },
              { value: "receptionist", label: "Receptionist" },
            ]}
          />
          <FloatingPassword
            label={editingStaff ? "New Password (optional)" : "Password"}
            required={!editingStaff}
            value={stPassword}
            onValueChange={setStPassword}
          />
          <Button type="submit" block loading={saving}>
            {editingStaff ? "Update Staff" : "Create Staff"}
          </Button>
        </form>
      </Modal>

      {/* Investigation Modal */}
      <Modal open={invModalOpen} onClose={() => setInvModalOpen(false)} title={editingInv ? "Edit Catalog Item" : "Add Catalog Item"} width={420}>
        <form onSubmit={handleSaveInv} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <FloatingInput label="Item Name" required value={invName} onValueChange={(v) => { setInvName(v); setInvErr(""); }} error={invErr} />
          <FloatingInput label="Default Price (₹)" type="number" min={0} value={invPrice} onValueChange={setInvPrice} />
          <Button type="submit" block loading={saving}>
            Save Item
          </Button>
        </form>
      </Modal>

      {/* Visit Reason Modal */}
      <Modal
        open={reasonModalOpen}
        onClose={() => setReasonModalOpen(false)}
        title={editingReason ? "Edit Reason for Visit" : "Add Reason for Visit"}
        width={560}
      >
        <form onSubmit={handleSaveReason} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <FloatingInput
            label="Reason for Visit"
            required
            value={reasonName}
            onValueChange={(v) => {
              setReasonName(v);
              setReasonErr("");
            }}
            error={reasonErr}
          />
          <div>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
              Auto-populate {catalogHeading || "Billing Catalog"} items (optional)
            </div>
            {investigations.length === 0 ? (
              <div style={{ fontSize: 13, color: "var(--muted)" }}>No catalog items configured yet.</div>
            ) : (
              <div className="ui-grid-2" style={{ maxHeight: 260, overflowY: "auto" }}>
                {investigations.map((inv) => {
                  const checked = reasonInvIds.includes(inv.id);
                  return (
                    <label
                      key={inv.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "8px 10px",
                        border: `1px solid ${checked ? "var(--accent)" : "var(--border)"}`,
                        borderRadius: 6,
                        background: checked ? "var(--accent-soft)" : "var(--surface)",
                        cursor: "pointer",
                        fontSize: 12.5,
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setReasonInvIds((prev) =>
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
            )}
          </div>
          <Button type="submit" block loading={saving}>
            Save Reason
          </Button>
        </form>
      </Modal>

      <ConfirmModal
        open={deleteStaffId !== null}
        title="Delete Staff Member?"
        description="This staff user will immediately lose access to the clinic workspace."
        confirmText="Delete"
        onConfirm={handleDeleteStaff}
        onCancel={() => setDeleteStaffId(null)}
      />

      <ConfirmModal
        open={deleteInvId !== null}
        title="Delete Catalog Item?"
        description="Remove this item from your clinic's quick-billing catalog?"
        confirmText="Delete"
        onConfirm={handleDeleteInv}
        onCancel={() => setDeleteInvId(null)}
      />

      <ConfirmModal
        open={deleteReasonId !== null}
        title="Delete Reason for Visit?"
        description="Remove this reason from the receptionist dropdown?"
        confirmText="Delete"
        onConfirm={handleDeleteReason}
        onCancel={() => setDeleteReasonId(null)}
      />

      <ConfirmModal
        open={deleteClinicOpen}
        title="Delete Clinic Permanently?"
        description="This will delete the clinic and all its users/records. This cannot be undone."
        confirmText="Delete Clinic"
        onConfirm={handleAdminDeleteClinic}
        onCancel={() => setDeleteClinicOpen(false)}
      />

      <Modal
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        title="Deactivate Clinic?"
        width={420}
      >
        <form onSubmit={handleDeactivateClinic} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {user?.hasPassword !== false ? (
            <>
              <div style={{ fontSize: 13.5, color: "var(--muted)" }}>
                Enter your current password to deactivate this clinic workspace.
              </div>
              <FloatingPassword
                label="Current Password"
                required
                value={deactivatePwd}
                onValueChange={(v) => {
                  setDeactivatePwd(v);
                  setDeactivateErr("");
                }}
                error={deactivateErr}
              />
            </>
          ) : (
            <>
              <div style={{ fontSize: 13.5, color: "var(--muted)" }}>
                Type your clinic name <strong>{clinicData?.name}</strong> to confirm deactivating this clinic workspace.
              </div>
              <FloatingInput
                label="Confirm Clinic Name"
                required
                value={deactivatePwd}
                onValueChange={(v) => {
                  setDeactivatePwd(v);
                  setDeactivateErr("");
                }}
                error={deactivateErr}
              />
            </>
          )}
          <Button type="submit" variant="danger" block>
            Deactivate Clinic
          </Button>
        </form>
      </Modal>
    </div>
  );
}
