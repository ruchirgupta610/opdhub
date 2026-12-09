import { useEffect, useState } from "react";
import {
  Card, Form, Input, Button, Table, Modal, Select, InputNumber,
  Tag, message, Row, Col, Space, Switch, Popconfirm, Typography, Alert, Upload, Divider, Grid, DatePicker
} from "antd";
import {
  PlusOutlined, DeleteOutlined, EditOutlined, CheckOutlined,
  CloseOutlined, LockOutlined, MailOutlined, UploadOutlined,
  MedicineBoxOutlined, TeamOutlined, UnorderedListOutlined, SafetyOutlined, CrownOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getTextColumnFilter } from "../utils/tableFilters";

const { Text, Title } = Typography;
const { useBreakpoint } = Grid;

interface ClinicProfileFormValues {
  name: string;
  branchName: string;
  addressLines: string;
  contactNumbers: string;
  doctorDisplayName: string;
  doctorQualifications: string;
  doctorDesignation: string;
}

const normalizeProfile = (v: Partial<ClinicProfileFormValues>): ClinicProfileFormValues => ({
  name: (v.name ?? "").trim(),
  branchName: (v.branchName ?? "").trim(),
  addressLines: (v.addressLines ?? "").trim(),
  contactNumbers: (v.contactNumbers ?? "").trim(),
  doctorDisplayName: (v.doctorDisplayName ?? "").trim(),
  doctorQualifications: (v.doctorQualifications ?? "").trim(),
  doctorDesignation: (v.doctorDesignation ?? "").trim(),
});

type SettingsSection = "profile" | "staff" | "catalog" | "security" | "subscription";

export interface SettingsPageProps {
  clinicId?: number;
  onClinicUpdated?: () => void;
  onClinicDeleted?: () => void;
}

export default function SettingsPage({ clinicId, onClinicUpdated, onClinicDeleted }: SettingsPageProps = {}) {
  const { user, clinic, refreshMe, setSession, logout } = useAuth();
  const isAdminMode = clinicId !== undefined;
  const clinicUrl = (path: string) =>
    isAdminMode ? `${path}${path.includes("?") ? "&" : "?"}clinicId=${clinicId}` : path;
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [activeSection, setActiveSection] = useState<SettingsSection>("profile");
  const [clinicData, setClinicData] = useState<any | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [initialProfile, setInitialProfile] = useState<ClinicProfileFormValues | null>(null);

  // Inline editable catalog heading
  const [editingHeading, setEditingHeading] = useState(false);
  const [headingDraft, setHeadingDraft] = useState("Investigation Details");
  const [savingHeading, setSavingHeading] = useState(false);

  // Staff modals
  const [staffOpen, setStaffOpen] = useState(false);
  const [addingStaff, setAddingStaff] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const [savingStaff, setSavingStaff] = useState(false);

  // Investigation modals
  const [invOpen, setInvOpen] = useState(false);
  const [addingInv, setAddingInv] = useState(false);
  const [editingInv, setEditingInv] = useState<any | null>(null);
  const [savingInvEdit, setSavingInvEdit] = useState(false);

  // Account security modals
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailStep, setEmailStep] = useState<"request" | "confirm">("request");
  const [pendingNewEmail, setPendingNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [savingLogo, setSavingLogo] = useState(false);
  const [savingSub, setSavingSub] = useState(false);

  const [clinicForm] = Form.useForm<ClinicProfileFormValues>();
  const [subForm] = Form.useForm();
  const [staffForm] = Form.useForm();
  const [editStaffForm] = Form.useForm();
  const [invForm] = Form.useForm();
  const [editInvForm] = Form.useForm();
  const [emailForm] = Form.useForm();
  const [pwdForm] = Form.useForm();
  const [deactivateForm] = Form.useForm();

  const loadAll = async () => {
    try {
      const [settings, staff, inv] = await Promise.all([
        apiFetch<any>(clinicUrl("/api/clinic/settings")),
        apiFetch<any[]>(clinicUrl("/api/clinic/users")),
        apiFetch<any[]>(clinicUrl("/api/clinic/investigations")),
      ]);
      setClinicData(settings);
      const normalized = normalizeProfile(settings);
      setInitialProfile(normalized);
      clinicForm.setFieldsValue(normalized);
      subForm.setFieldsValue({
        status: settings.status,
        subscriptionEndsAt: settings.subscriptionEndsAt ? dayjs(settings.subscriptionEndsAt) : null,
        trialEndsAt: settings.trialEndsAt ? dayjs(settings.trialEndsAt) : null,
      });
      setHeadingDraft(settings.catalogHeading || "Investigation Details");
      setUsers(staff);
      setInvestigations(inv);
    } catch (err: any) {
      message.error(err.message || "Failed to load clinic settings.");
    }
  };

  useEffect(() => {
    setActiveSection("profile");
    setIsEditingProfile(false);
    loadAll();
  }, [clinicId]);

  const syncAfterChange = async () => {
    await loadAll();
    if (isAdminMode) {
      onClinicUpdated?.();
    } else {
      await refreshMe();
    }
  };

  const handleSaveSettings = async (values: ClinicProfileFormValues) => {
    const normalized = normalizeProfile(values);
    if (initialProfile && JSON.stringify(normalized) === JSON.stringify(initialProfile)) {
      message.info("No changes to save.");
      setIsEditingProfile(false);
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await apiFetch<any>(clinicUrl("/api/clinic/settings"), {
        method: "PUT",
        body: JSON.stringify(normalized),
      });
      const updatedNormalized = normalizeProfile(updated);
      setInitialProfile(updatedNormalized);
      clinicForm.setFieldsValue(updatedNormalized);
      setIsEditingProfile(false);
      message.success("Clinic settings updated!");
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to update clinic settings.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveHeading = async () => {
    const trimmed = headingDraft.trim();
    const current = (activeClinic?.catalogHeading || "Investigation Details").trim();
    if (!trimmed) {
      message.warning("Heading cannot be empty.");
      return;
    }
    if (trimmed === current) {
      message.info("No changes to save.");
      setEditingHeading(false);
      return;
    }

    setSavingHeading(true);
    try {
      await apiFetch(clinicUrl("/api/clinic/catalog-heading"), {
        method: "PATCH",
        body: JSON.stringify({ catalogHeading: trimmed }),
      });
      message.success("Heading updated!");
      setEditingHeading(false);
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to update heading.");
    } finally {
      setSavingHeading(false);
    }
  };

  const handleTogglePermission = async (field: "receptionistCanEditBills" | "receptionistCanDeleteBills", checked: boolean) => {
    if (!activeClinic) return;
    try {
      await apiFetch(clinicUrl("/api/clinic/bill-permissions"), {
        method: "PATCH",
        body: JSON.stringify({
          receptionistCanEditBills: field === "receptionistCanEditBills" ? checked : activeClinic.receptionistCanEditBills,
          receptionistCanDeleteBills: field === "receptionistCanDeleteBills" ? checked : activeClinic.receptionistCanDeleteBills,
        }),
      });
      message.success("Permissions updated.");
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to update permissions.");
    }
  };

  const handleAddStaff = async (values: any) => {
    setAddingStaff(true);
    try {
      await apiFetch(clinicUrl("/api/clinic/users"), { method: "POST", body: JSON.stringify(values) });
      message.success("Staff user created!");
      setStaffOpen(false);
      staffForm.resetFields();
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to create staff user.");
    } finally {
      setAddingStaff(false);
    }
  };

  const openEditStaff = (u: any) => {
    setEditingStaff(u);
    editStaffForm.setFieldsValue({
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      newPassword: "",
    });
  };

  const handleEditStaff = async (values: any) => {
    if (!editingStaff) return;
    const unchanged =
      (values.fullName ?? "").trim() === (editingStaff.fullName ?? "").trim() &&
      (values.email ?? "").trim().toLowerCase() === (editingStaff.email ?? "").trim().toLowerCase() &&
      values.role === editingStaff.role &&
      values.isActive === editingStaff.isActive &&
      !(values.newPassword ?? "").trim();
    if (unchanged) {
      message.info("No changes to save.");
      setEditingStaff(null);
      return;
    }

    setSavingStaff(true);
    try {
      await apiFetch(clinicUrl(`/api/clinic/users/${editingStaff.id}`), {
        method: "PUT",
        body: JSON.stringify(values),
      });
      message.success("User updated!");
      setEditingStaff(null);
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to update user.");
    } finally {
      setSavingStaff(false);
    }
  };

  const handleDeleteStaff = async (id: number) => {
    try {
      await apiFetch(clinicUrl(`/api/clinic/users/${id}`), { method: "DELETE" });
      message.success("User removed.");
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to remove user.");
    }
  };

  const handleAddInvestigation = async (values: any) => {
    setAddingInv(true);
    try {
      await apiFetch(clinicUrl("/api/clinic/investigations"), { method: "POST", body: JSON.stringify(values) });
      message.success("Item added!");
      setInvOpen(false);
      invForm.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message || "Failed to add item.");
    } finally {
      setAddingInv(false);
    }
  };

  const openEditInvestigation = (item: any) => {
    setEditingInv(item);
    editInvForm.setFieldsValue({ name: item.name, defaultAmount: item.defaultAmount });
  };

  const handleEditInvestigation = async (values: any) => {
    if (!editingInv) return;
    const normalizedName = (values.name ?? "").trim().toUpperCase();
    const normalizedAmount = Number(values.defaultAmount ?? 0);
    if (
      normalizedName === (editingInv.name ?? "").trim().toUpperCase() &&
      normalizedAmount === Number(editingInv.defaultAmount ?? 0)
    ) {
      message.info("No changes to save.");
      setEditingInv(null);
      return;
    }

    setSavingInvEdit(true);
    try {
      await apiFetch(clinicUrl(`/api/clinic/investigations/${editingInv.id}`), {
        method: "PUT",
        body: JSON.stringify({ name: normalizedName, defaultAmount: normalizedAmount }),
      });
      message.success("Item updated!");
      setEditingInv(null);
      loadAll();
    } catch (err: any) {
      message.error(err.message || "Failed to update item.");
    } finally {
      setSavingInvEdit(false);
    }
  };

  const handleRequestEmailChange = async (values: { newEmail: string; currentPassword: string }) => {
    setSavingEmail(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/request-email-change", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setPendingNewEmail(values.newEmail.trim().toLowerCase());
      setEmailStep("confirm");
      emailForm.setFieldValue("code", "");
      message.success(res.message);
    } catch (err: any) {
      message.error(err.message || "Failed to send verification code.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleConfirmEmailChange = async (values: { code: string }) => {
    setSavingEmail(true);
    try {
      const res = await apiFetch<any>("/api/auth/confirm-email-change", {
        method: "POST",
        body: JSON.stringify({ newEmail: pendingNewEmail, code: values.code }),
      });
      setSession(res.token, res.user, res.clinic);
      message.success("Email address updated!");
      setEmailModalOpen(false);
      setEmailStep("request");
      emailForm.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message || "Verification failed.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (values: { currentPassword: string; newPassword: string }) => {
    setSavingPwd(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify(values),
      });
      message.success(res.message);
      setPwdModalOpen(false);
      pwdForm.resetFields();
    } catch (err: any) {
      message.error(err.message || "Failed to change password.");
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeactivateClinic = async (values: { currentPassword: string; confirmText: string }) => {
    if (values.confirmText.trim().toUpperCase() !== "DEACTIVATE") {
      message.error('Please type "DEACTIVATE" to confirm.');
      return;
    }
    setDeactivating(true);
    try {
      await apiFetch("/api/clinic/deactivate", {
        method: "POST",
        body: JSON.stringify({ currentPassword: values.currentPassword }),
      });
      message.success("Clinic account deactivated.");
      setDeactivateOpen(false);
      logout();
    } catch (err: any) {
      message.error(err.message || "Failed to deactivate clinic.");
    } finally {
      setDeactivating(false);
    }
  };

  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith("image/")) {
      message.error("Please choose an image file (PNG, JPG, WebP).");
      return false;
    }
    setSavingLogo(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        try {
          const maxW = 400;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/png");
          await apiFetch(clinicUrl("/api/clinic/logo"), {
            method: "PATCH",
            body: JSON.stringify({ logoDataUrl: dataUrl }),
          });
          message.success("Clinic logo updated!");
          await syncAfterChange();
        } catch (err: any) {
          message.error(err.message || "Failed to upload logo.");
        } finally {
          setSavingLogo(false);
        }
      };
      img.onerror = () => {
        setSavingLogo(false);
        message.error("Unable to read image file.");
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    return false;
  };

  const handleRemoveLogo = async () => {
    setSavingLogo(true);
    try {
      await apiFetch(clinicUrl("/api/clinic/logo"), {
        method: "PATCH",
        body: JSON.stringify({ logoDataUrl: null }),
      });
      message.success("Clinic logo removed.");
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to remove logo.");
    } finally {
      setSavingLogo(false);
    }
  };

  const handleSaveSubscription = async (values: any) => {
    if (!isAdminMode || !activeClinic) return;
    setSavingSub(true);
    try {
      await apiFetch(`/api/admin/clinics/${clinicId}`, {
        method: "PUT",
        body: JSON.stringify({
          name: activeClinic.name,
          branchName: activeClinic.branchName,
          addressLines: activeClinic.addressLines || "",
          contactNumbers: activeClinic.contactNumbers || "",
          status: values.status,
          trialEndsAt: values.trialEndsAt ? values.trialEndsAt.endOf("day").toISOString() : null,
          subscriptionEndsAt: values.subscriptionEndsAt ? values.subscriptionEndsAt.endOf("day").toISOString() : null,
        }),
      });
      message.success("Subscription & status updated!");
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to update subscription.");
    } finally {
      setSavingSub(false);
    }
  };

  const handleQuickStatus = async (status: string, extendDays?: number) => {
    if (!isAdminMode) return;
    setSavingSub(true);
    try {
      await apiFetch(`/api/admin/clinics/${clinicId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, extendDays }),
      });
      message.success("Clinic status updated!");
      await syncAfterChange();
    } catch (err: any) {
      message.error(err.message || "Failed to update status.");
    } finally {
      setSavingSub(false);
    }
  };

  const handleDeleteClinicPermanently = async () => {
    if (!isAdminMode) return;
    setSavingSub(true);
    try {
      await apiFetch(`/api/admin/clinics/${clinicId}`, { method: "DELETE" });
      message.success("Clinic permanently deleted.");
      onClinicDeleted?.();
    } catch (err: any) {
      message.error(err.message || "Failed to delete clinic.");
    } finally {
      setSavingSub(false);
    }
  };

  const activeClinic = clinicData ?? clinic;
  const isDoctor = user?.role === "doctor" || user?.role === "superadmin";
  const catalogHeading = activeClinic?.catalogHeading || "Investigation Details";

  const sections: { key: SettingsSection; label: string; icon: React.ReactNode }[] = [
    { key: "profile", label: "Clinic Profile", icon: <MedicineBoxOutlined /> },
    { key: "staff", label: "Staff & Permissions", icon: <TeamOutlined /> },
    { key: "catalog", label: catalogHeading, icon: <UnorderedListOutlined /> },
    ...(isAdminMode
      ? [{ key: "subscription" as const, label: "Subscription & Admin", icon: <CrownOutlined /> }]
      : [{ key: "security" as const, label: "Account & Security", icon: <SafetyOutlined /> }]),
  ];

  return (
    <div style={{ maxWidth: 1120, margin: "20px auto" }}>
      <div
        style={{
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          gap: 20,
          alignItems: "flex-start",
        }}
      >
        {/* Facebook-style Left Settings Sidebar (Horizontal scroll pills on mobile) */}
        <Card
          size="small"
          style={{
            width: isMobile ? "100%" : 250,
            flexShrink: 0,
          }}
          styles={{ body: { padding: isMobile ? 8 : 12 } }}
        >
          {!isMobile && (
            <div style={{ padding: "4px 10px 12px" }}>
              <Title level={5} style={{ margin: 0 }}>Settings</Title>
              <Text type="secondary" style={{ fontSize: 12.5 }}>
                Manage your clinic &amp; account
              </Text>
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: isMobile ? "row" : "column",
              gap: 4,
              overflowX: isMobile ? "auto" : "visible",
            }}
          >
            {sections.map((s) => {
              const active = activeSection === s.key;
              return (
                <Button
                  key={s.key}
                  type={active ? "primary" : "text"}
                  icon={s.icon}
                  onClick={() => setActiveSection(s.key)}
                  style={{
                    justifyContent: isMobile ? "center" : "flex-start",
                    fontWeight: active ? 600 : 500,
                    height: 40,
                    flexShrink: 0,
                  }}
                >
                  {s.label}
                </Button>
              );
            })}
          </div>
        </Card>

        {/* Right Content Pane */}
        <div style={{ flex: 1, minWidth: 0, width: "100%" }}>
          {activeSection === "profile" && (
            <Card
              title="Clinic &amp; Receipt Profile"
              extra={
                isDoctor &&
                !isEditingProfile && (
                  <Button size="small" icon={<EditOutlined />} onClick={() => setIsEditingProfile(true)}>
                    Edit
                  </Button>
                )
              }
            >
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <Text strong>Clinic Logo (Printed on Bills &amp; Header)</Text>
                    {activeClinic?.logoDataUrl ? (
                      <div style={{ marginTop: 8, padding: 8, background: "#ffffff", display: "inline-block", border: "1px solid var(--color-border)" }}>
                        <img src={activeClinic.logoDataUrl} alt="Clinic Logo" style={{ maxHeight: 56, maxWidth: 200, objectFit: "contain", display: "block" }} />
                      </div>
                    ) : (
                      <div style={{ fontSize: 12.5, color: "var(--color-muted)" }}>No logo uploaded</div>
                    )}
                  </div>
                  {isDoctor && (
                    <Space>
                      <Upload accept="image/*" showUploadList={false} beforeUpload={handleLogoUpload} disabled={savingLogo}>
                        <Button size="small" icon={<UploadOutlined />} loading={savingLogo}>
                          {activeClinic?.logoDataUrl ? "Change Logo" : "Upload Logo"}
                        </Button>
                      </Upload>
                      {activeClinic?.logoDataUrl && (
                        <Button size="small" danger disabled={savingLogo} onClick={handleRemoveLogo}>
                          Remove
                        </Button>
                      )}
                    </Space>
                  )}
                </div>
              </div>

              <Divider style={{ margin: "12px 0 16px" }} />

              <Form
                form={clinicForm}
                layout="vertical"
                onFinish={handleSaveSettings}
                disabled={!isDoctor || !isEditingProfile || savingProfile}
              >
                <Row gutter={16}>
                  <Col xs={24} md={12}>
                    <Form.Item name="name" label="Clinic Name" rules={[{ required: true, message: "Clinic name is required." }]}>
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item name="branchName" label="Branch Name">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col xs={24}>
                    <Form.Item name="addressLines" label="Address">
                      <Input.TextArea rows={2} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item name="contactNumbers" label="Contact Numbers">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item name="doctorDisplayName" label="Doctor Name on Receipt">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item name="doctorQualifications" label="Qualifications">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item name="doctorDesignation" label="Designation">
                      <Input />
                    </Form.Item>
                  </Col>
                </Row>
                {isDoctor && isEditingProfile && (
                  <Space style={{ width: "100%", justifyContent: "flex-end" }}>
                    <Button
                      onClick={() => {
                        if (initialProfile) clinicForm.setFieldsValue(initialProfile);
                        setIsEditingProfile(false);
                      }}
                      disabled={savingProfile}
                    >
                      Cancel
                    </Button>
                    <Button type="primary" htmlType="submit" loading={savingProfile}>
                      Save Profile
                    </Button>
                  </Space>
                )}
              </Form>
            </Card>
          )}

          {activeSection === "staff" && (
            <Space direction="vertical" style={{ width: "100%" }} size={16}>
              <Card
                title="Clinic Users (Max 2: Doctor + Receptionist)"
                extra={
                  isDoctor &&
                  (isAdminMode || users.length < 2) && (
                    <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setStaffOpen(true)}>
                      {isAdminMode ? "Add User" : "Add Receptionist"}
                    </Button>
                  )
                }
              >
                <Table
                  size="small"
                  rowKey="id"
                  pagination={false}
                  scroll={{ x: "max-content" }}
                  dataSource={users}
                  columns={[
                    { title: "Name", dataIndex: "fullName", ...getTextColumnFilter("Search name...", (r: any) => r.fullName) },
                    { title: "Email", dataIndex: "email", ...getTextColumnFilter("Search email...", (r: any) => r.email) },
                    {
                      title: "Role",
                      filters: [
                        { text: "Doctor", value: "doctor" },
                        { text: "Receptionist", value: "receptionist" },
                      ],
                      onFilter: (val, r) => r.role === val,
                      render: (_, r) => (
                        <Space size={4}>
                          <Tag color="blue">{r.role}</Tag>
                          {!r.isActive && <Tag color="red">inactive</Tag>}
                        </Space>
                      ),
                    },
                    ...(isDoctor
                      ? [
                          {
                            title: "Actions",
                            width: 90,
                            render: (_: any, r: any) =>
                              r.id !== user?.id ? (
                                <Space size={4}>
                                  <Button size="small" icon={<EditOutlined />} onClick={() => openEditStaff(r)} />
                                  <Popconfirm title="Delete this user?" onConfirm={() => handleDeleteStaff(r.id)} okText="Yes" cancelText="No">
                                    <Button size="small" danger icon={<DeleteOutlined />} />
                                  </Popconfirm>
                                </Space>
                              ) : null,
                          },
                        ]
                      : []),
                  ]}
                />
              </Card>

              {isDoctor && (
                <Card title="Receptionist Bill Permissions">
                  <Space direction="vertical" style={{ width: "100%" }} size={14}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <div>
                        <Text strong>Allow Receptionist to Edit Bills</Text>
                        <div style={{ fontSize: 12.5, color: "var(--color-muted)" }}>
                          Permits the receptionist to modify line items, dates, or payment modes on existing bills.
                        </div>
                      </div>
                      <Switch
                        checked={Boolean(activeClinic?.receptionistCanEditBills)}
                        onChange={(v) => handleTogglePermission("receptionistCanEditBills", v)}
                      />
                    </div>
                    <Divider style={{ margin: 0 }} />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <div>
                        <Text strong>Allow Receptionist to Delete Bills</Text>
                        <div style={{ fontSize: 12.5, color: "var(--color-muted)" }}>
                          Permits the receptionist to permanently delete bills from All Bills.
                        </div>
                      </div>
                      <Switch
                        checked={Boolean(activeClinic?.receptionistCanDeleteBills)}
                        onChange={(v) => handleTogglePermission("receptionistCanDeleteBills", v)}
                      />
                    </div>
                  </Space>
                </Card>
              )}
            </Space>
          )}

          {activeSection === "catalog" && (
            <Card
              title={
                editingHeading ? (
                  <Space size={6}>
                    <Input
                      size="small"
                      value={headingDraft}
                      onChange={(e) => setHeadingDraft(e.target.value)}
                      disabled={savingHeading}
                      onPressEnter={handleSaveHeading}
                      style={{ width: 220 }}
                    />
                    <Button size="small" type="primary" icon={<CheckOutlined />} loading={savingHeading} onClick={handleSaveHeading} />
                    <Button
                      size="small"
                      icon={<CloseOutlined />}
                      disabled={savingHeading}
                      onClick={() => {
                        setHeadingDraft(catalogHeading);
                        setEditingHeading(false);
                      }}
                    />
                  </Space>
                ) : (
                  <Space size={6}>
                    <span>{catalogHeading}</span>
                    {isDoctor && (
                      <Button
                        size="small"
                        type="text"
                        icon={<EditOutlined />}
                        onClick={() => {
                          setHeadingDraft(catalogHeading);
                          setEditingHeading(true);
                        }}
                      />
                    )}
                  </Space>
                )
              }
              extra={
                isDoctor && (
                  <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setInvOpen(true)}>
                    Add Item
                  </Button>
                )
              }
            >
              <Table
                size="small"
                rowKey="id"
                scroll={{ x: "max-content" }}
                pagination={{ pageSize: 10, showSizeChanger: true }}
                dataSource={investigations}
                columns={[
                  {
                    title: "Name",
                    dataIndex: "name",
                    sorter: (a, b) => a.name.localeCompare(b.name),
                    ...getTextColumnFilter("Search item...", (r: any) => r.name),
                  },
                  {
                    title: "Default ₹",
                    dataIndex: "defaultAmount",
                    width: 140,
                    sorter: (a, b) => a.defaultAmount - b.defaultAmount,
                    render: (a: number) => `₹ ${a}`,
                  },
                  ...(isDoctor
                    ? [
                        {
                          title: "Actions",
                          width: 100,
                          render: (_: any, r: any) => (
                            <Space size={4}>
                              <Button size="small" icon={<EditOutlined />} onClick={() => openEditInvestigation(r)} />
                              <Popconfirm
                                title="Remove this item?"
                                onConfirm={async () => {
                                  try {
                                    await apiFetch(clinicUrl(`/api/clinic/investigations/${r.id}`), { method: "DELETE" });
                                    message.success("Item removed.");
                                    loadAll();
                                  } catch (err: any) {
                                    message.error(err.message || "Failed to remove item.");
                                  }
                                }}
                                okText="Yes"
                                cancelText="No"
                              >
                                <Button size="small" danger icon={<DeleteOutlined />} />
                              </Popconfirm>
                            </Space>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            </Card>
          )}

          {activeSection === "subscription" && isAdminMode && (
            <Space direction="vertical" style={{ width: "100%" }} size={16}>
              <Card
                title="Subscription & Status"
                extra={
                  <Space>
                    <Button size="small" onClick={() => handleQuickStatus("active", 30)} loading={savingSub}>
                      +30d Active
                    </Button>
                    {activeClinic?.status !== "suspended" ? (
                      <Button size="small" danger onClick={() => handleQuickStatus("suspended")} loading={savingSub}>
                        Suspend
                      </Button>
                    ) : (
                      <Button size="small" type="primary" onClick={() => handleQuickStatus("active")} loading={savingSub}>
                        Reactivate
                      </Button>
                    )}
                  </Space>
                }
              >
                <Form form={subForm} layout="vertical" onFinish={handleSaveSubscription} disabled={savingSub}>
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="status" label="Status">
                        <Select
                          options={[
                            { value: "trialing", label: "Trialing" },
                            { value: "active", label: "Active" },
                            { value: "expired", label: "Expired" },
                            { value: "suspended", label: "Suspended" },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="subscriptionEndsAt" label="Subscription End Date">
                        <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" allowClear />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="trialEndsAt" label="Trial End Date">
                        <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" allowClear />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Button type="primary" htmlType="submit" loading={savingSub}>
                    Save Subscription Changes
                  </Button>
                </Form>
              </Card>

              <Card title="Danger Zone">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <Text strong>Permanently Delete Clinic</Text>
                    <div style={{ fontSize: 12.5, color: "var(--color-muted)" }}>
                      Deletes this clinic and all its users, patients, visits, and bills. This cannot be undone.
                    </div>
                  </div>
                  <Popconfirm
                    title="Permanently delete this clinic and all its data?"
                    description="This cannot be undone."
                    onConfirm={handleDeleteClinicPermanently}
                    okText="Delete"
                    cancelText="Cancel"
                  >
                    <Button danger loading={savingSub} icon={<DeleteOutlined />}>
                      Delete Clinic
                    </Button>
                  </Popconfirm>
                </div>
              </Card>
            </Space>
          )}

          {activeSection === "security" && !isAdminMode && (
            <Space direction="vertical" style={{ width: "100%" }} size={16}>
              <Card title="Account Security">
                <Space direction="vertical" style={{ width: "100%" }} size={16}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                    <div>
                      <Text strong>Email Address</Text>
                      <div style={{ fontSize: 13, color: "var(--color-muted)" }}>{user?.email}</div>
                    </div>
                    <Button
                      icon={<MailOutlined />}
                      onClick={() => {
                        setEmailStep("request");
                        emailForm.resetFields();
                        setEmailModalOpen(true);
                      }}
                    >
                      Change Email
                    </Button>
                  </div>
                  <Divider style={{ margin: 0 }} />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                    <div>
                      <Text strong>Password</Text>
                      <div style={{ fontSize: 13, color: "var(--color-muted)" }}>Update your login password</div>
                    </div>
                    <Button icon={<LockOutlined />} onClick={() => { pwdForm.resetFields(); setPwdModalOpen(true); }}>
                      Change Password
                    </Button>
                  </div>
                </Space>
              </Card>

              {isDoctor && (
                <Card title="Danger Zone">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                    <div>
                      <Text strong>Deactivate Clinic Account</Text>
                      <div style={{ fontSize: 12.5, color: "var(--color-muted)" }}>
                        Immediately suspends access for all clinic users. Only Superadmin can permanently delete data.
                      </div>
                    </div>
                    <Button danger onClick={() => { deactivateForm.resetFields(); setDeactivateOpen(true); }}>
                      Deactivate
                    </Button>
                  </div>
                </Card>
              )}
            </Space>
          )}
        </div>
      </div>

      {/* Modals */}
      <Modal title="Add Clinic Staff (2nd User)" open={staffOpen} onCancel={() => !addingStaff && setStaffOpen(false)} footer={null}>
        <Form form={staffForm} layout="vertical" onFinish={handleAddStaff} initialValues={{ role: "receptionist" }} disabled={addingStaff}>
          <Form.Item name="fullName" label="Full Name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}><Input /></Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true, min: 6 }]}><Input.Password /></Form.Item>
          <Form.Item name="role" label="Role">
            <Select options={[{ value: "receptionist", label: "Receptionist" }, { value: "doctor", label: "Doctor" }]} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={addingStaff}>Create User</Button>
        </Form>
      </Modal>

      <Modal title="Edit Staff User" open={editingStaff !== null} onCancel={() => !savingStaff && setEditingStaff(null)} footer={null}>
        <Form form={editStaffForm} layout="vertical" onFinish={handleEditStaff} disabled={savingStaff}>
          <Form.Item name="fullName" label="Full Name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}><Input /></Form.Item>
          <Form.Item name="role" label="Role">
            <Select options={[{ value: "receptionist", label: "Receptionist" }, { value: "doctor", label: "Doctor" }]} />
          </Form.Item>
          <Form.Item name="isActive" label="Active" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="newPassword" label="Reset Password (optional)"><Input.Password placeholder="Leave blank to keep existing" /></Form.Item>
          <Button type="primary" htmlType="submit" block loading={savingStaff}>Save Changes</Button>
        </Form>
      </Modal>

      <Modal title={`Add ${catalogHeading} Item`} open={invOpen} onCancel={() => !addingInv && setInvOpen(false)} footer={null}>
        <Form form={invForm} layout="vertical" onFinish={handleAddInvestigation} disabled={addingInv}>
          <Form.Item name="name" label="Item Name" rules={[{ required: true }]}><Input placeholder="e.g. USG ABDOMEN" /></Form.Item>
          <Form.Item name="defaultAmount" label="Default Amount (₹)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: "100%" }} /></Form.Item>
          <Button type="primary" htmlType="submit" block loading={addingInv}>Add</Button>
        </Form>
      </Modal>

      <Modal title={`Edit ${catalogHeading} Item`} open={editingInv !== null} onCancel={() => !savingInvEdit && setEditingInv(null)} footer={null}>
        <Form form={editInvForm} layout="vertical" onFinish={handleEditInvestigation} disabled={savingInvEdit}>
          <Form.Item name="name" label="Item Name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="defaultAmount" label="Default Amount (₹)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: "100%" }} /></Form.Item>
          <Button type="primary" htmlType="submit" block loading={savingInvEdit}>Save Changes</Button>
        </Form>
      </Modal>

      <Modal title="Change Email Address" open={emailModalOpen} onCancel={() => !savingEmail && setEmailModalOpen(false)} footer={null}>
        {emailStep === "request" ? (
          <Form form={emailForm} layout="vertical" onFinish={handleRequestEmailChange} disabled={savingEmail}>
            <Form.Item name="newEmail" label="New Email Address" rules={[{ required: true, type: "email" }]}>
              <Input prefix={<MailOutlined />} placeholder="new@clinic.example" />
            </Form.Item>
            <Form.Item name="currentPassword" label="Current Password" rules={[{ required: true }]}>
              <Input.Password prefix={<LockOutlined />} />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={savingEmail}>Send 6-Digit Verification Code</Button>
          </Form>
        ) : (
          <Form form={emailForm} layout="vertical" onFinish={handleConfirmEmailChange} disabled={savingEmail}>
            <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
              Enter the 6-digit code sent to <strong>{pendingNewEmail}</strong>.
            </Text>
            <Form.Item name="code" label="6-Digit Verification Code" rules={[{ required: true }]}>
              <Input maxLength={6} placeholder="123456" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={savingEmail}>Verify &amp; Update Email</Button>
          </Form>
        )}
      </Modal>

      <Modal title="Change Password" open={pwdModalOpen} onCancel={() => !savingPwd && setPwdModalOpen(false)} footer={null}>
        <Form form={pwdForm} layout="vertical" onFinish={handleChangePassword} disabled={savingPwd}>
          <Form.Item name="currentPassword" label="Current Password" rules={[{ required: true }]}><Input.Password /></Form.Item>
          <Form.Item name="newPassword" label="New Password" rules={[{ required: true }, { min: 6 }]}><Input.Password /></Form.Item>
          <Button type="primary" htmlType="submit" block loading={savingPwd}>Update Password</Button>
        </Form>
      </Modal>

      <Modal title="Deactivate Clinic Account" open={deactivateOpen} onCancel={() => !deactivating && setDeactivateOpen(false)} footer={null}>
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="This will immediately suspend your clinic and log out all users. Only Superadmin can reactivate or permanently delete data."
        />
        <Form form={deactivateForm} layout="vertical" onFinish={handleDeactivateClinic} disabled={deactivating}>
          <Form.Item name="currentPassword" label="Current Password" rules={[{ required: true }]}><Input.Password /></Form.Item>
          <Form.Item name="confirmText" label='Type "DEACTIVATE" to confirm' rules={[{ required: true }]}><Input /></Form.Item>
          <Button danger type="primary" htmlType="submit" block loading={deactivating}>Deactivate Clinic</Button>
        </Form>
      </Modal>
    </div>
  );
}
