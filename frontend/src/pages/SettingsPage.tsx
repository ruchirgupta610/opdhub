import { useEffect, useState } from "react";
import { Card, Form, Input, Button, Table, Modal, Select, InputNumber, Tag, message, Row, Col, Space } from "antd";
import { PlusOutlined, DeleteOutlined, EditOutlined } from "@ant-design/icons";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";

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

export default function SettingsPage() {
  const { user, refreshMe } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [initialProfile, setInitialProfile] = useState<ClinicProfileFormValues | null>(null);

  const [staffOpen, setStaffOpen] = useState(false);
  const [addingStaff, setAddingStaff] = useState(false);
  const [invOpen, setInvOpen] = useState(false);
  const [addingInv, setAddingInv] = useState(false);
  const [editingInv, setEditingInv] = useState<any | null>(null);
  const [savingInvEdit, setSavingInvEdit] = useState(false);

  const [clinicForm] = Form.useForm<ClinicProfileFormValues>();
  const [staffForm] = Form.useForm();
  const [invForm] = Form.useForm();
  const [editInvForm] = Form.useForm();

  const loadAll = async () => {
    try {
      const [settings, staff, inv] = await Promise.all([
        apiFetch<any>("/api/clinic/settings"),
        apiFetch<any[]>("/api/clinic/users"),
        apiFetch<any[]>("/api/clinic/investigations"),
      ]);
      const normalized = normalizeProfile(settings);
      setInitialProfile(normalized);
      clinicForm.setFieldsValue(normalized);
      setUsers(staff);
      setInvestigations(inv);
    } catch (err: any) {
      message.error(err.message || "Failed to load clinic settings.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveSettings = async (values: ClinicProfileFormValues) => {
    const normalized = normalizeProfile(values);
    if (initialProfile && JSON.stringify(normalized) === JSON.stringify(initialProfile)) {
      message.info("No changes to save.");
      setIsEditingProfile(false);
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await apiFetch<any>("/api/clinic/settings", {
        method: "PUT",
        body: JSON.stringify(normalized),
      });
      const updatedNormalized = normalizeProfile(updated);
      setInitialProfile(updatedNormalized);
      clinicForm.setFieldsValue(updatedNormalized);
      setIsEditingProfile(false);
      message.success("Clinic settings updated!");
      await refreshMe();
    } catch (err: any) {
      message.error(err.message || "Failed to update clinic settings.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelEdit = () => {
    if (initialProfile) {
      clinicForm.setFieldsValue(initialProfile);
    }
    setIsEditingProfile(false);
  };

  const handleAddStaff = async (values: any) => {
    setAddingStaff(true);
    try {
      await apiFetch("/api/clinic/users", { method: "POST", body: JSON.stringify(values) });
      message.success("Staff user created!");
      setStaffOpen(false);
      staffForm.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message || "Failed to create staff user.");
    } finally {
      setAddingStaff(false);
    }
  };

  const handleAddInvestigation = async (values: any) => {
    setAddingInv(true);
    try {
      await apiFetch("/api/clinic/investigations", { method: "POST", body: JSON.stringify(values) });
      message.success("Investigation added!");
      setInvOpen(false);
      invForm.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message || "Failed to add investigation.");
    } finally {
      setAddingInv(false);
    }
  };

  const openEditInvestigation = (item: any) => {
    setEditingInv(item);
    editInvForm.setFieldsValue({
      name: item.name,
      defaultAmount: item.defaultAmount,
    });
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
      await apiFetch(`/api/clinic/investigations/${editingInv.id}`, {
        method: "PUT",
        body: JSON.stringify({ name: normalizedName, defaultAmount: normalizedAmount }),
      });
      message.success("Investigation updated!");
      setEditingInv(null);
      loadAll();
    } catch (err: any) {
      message.error(err.message || "Failed to update investigation.");
    } finally {
      setSavingInvEdit(false);
    }
  };

  const isDoctor = user?.role === "doctor";

  return (
    <div style={{ maxWidth: 1100, margin: "24px auto" }}>
      <Row gutter={16}>
        <Col xs={24} md={12}>
          <Card
            title="Clinic &amp; Receipt Profile"
            style={{ marginBottom: 16 }}
            extra={
              isDoctor &&
              !isEditingProfile && (
                <Button size="small" icon={<EditOutlined />} onClick={() => setIsEditingProfile(true)}>
                  Edit
                </Button>
              )
            }
          >
            <Form
              form={clinicForm}
              layout="vertical"
              onFinish={handleSaveSettings}
              disabled={!isDoctor || !isEditingProfile || savingProfile}
            >
              <Form.Item name="name" label="Clinic Name" rules={[{ required: true, message: "Clinic name is required." }]}>
                <Input />
              </Form.Item>
              <Form.Item name="branchName" label="Branch Name">
                <Input />
              </Form.Item>
              <Form.Item name="addressLines" label="Address">
                <Input.TextArea rows={2} />
              </Form.Item>
              <Form.Item name="contactNumbers" label="Contact Numbers">
                <Input />
              </Form.Item>
              <Form.Item name="doctorDisplayName" label="Doctor Name on Receipt">
                <Input />
              </Form.Item>
              <Form.Item name="doctorQualifications" label="Qualifications">
                <Input />
              </Form.Item>
              <Form.Item name="doctorDesignation" label="Designation">
                <Input />
              </Form.Item>
              {isDoctor && isEditingProfile && (
                <Space style={{ width: "100%", justifyContent: "flex-end" }}>
                  <Button onClick={handleCancelEdit} disabled={savingProfile}>
                    Cancel
                  </Button>
                  <Button type="primary" htmlType="submit" loading={savingProfile}>
                    Save Profile
                  </Button>
                </Space>
              )}
            </Form>
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card
            title="Clinic Users (Max 2: Doctor + Receptionist)"
            style={{ marginBottom: 16 }}
            extra={
              isDoctor &&
              users.length < 2 && (
                <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setStaffOpen(true)}>
                  Add Receptionist
                </Button>
              )
            }
          >
            <Table
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={users}
              columns={[
                { title: "Name", dataIndex: "fullName" },
                { title: "Email", dataIndex: "email" },
                { title: "Role", dataIndex: "role", render: (r) => <Tag color="blue">{r}</Tag> },
              ]}
            />
          </Card>

          <Card
            title="Investigation / Fee Catalog"
            extra={
              isDoctor && (
                <Button size="small" icon={<PlusOutlined />} onClick={() => setInvOpen(true)}>
                  Add Item
                </Button>
              )
            }
          >
            <Table
              size="small"
              rowKey="id"
              pagination={{ pageSize: 6 }}
              dataSource={investigations}
              columns={[
                { title: "Name", dataIndex: "name" },
                { title: "Default ₹", dataIndex: "defaultAmount", render: (a: number) => `₹ ${a}` },
                ...(isDoctor
                  ? [
                      {
                        title: "",
                        width: 90,
                        render: (_: any, r: any) => (
                          <Space size={4}>
                            <Button
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => openEditInvestigation(r)}
                            />
                            <Button
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              onClick={async () => {
                                try {
                                  await apiFetch(`/api/clinic/investigations/${r.id}`, { method: "DELETE" });
                                  message.success("Investigation removed.");
                                  loadAll();
                                } catch (err: any) {
                                  message.error(err.message || "Failed to remove investigation.");
                                }
                              }}
                            />
                          </Space>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        title="Add Clinic Staff (2nd User)"
        open={staffOpen}
        onCancel={() => !addingStaff && setStaffOpen(false)}
        footer={null}
      >
        <Form
          form={staffForm}
          layout="vertical"
          onFinish={handleAddStaff}
          initialValues={{ role: "receptionist" }}
          disabled={addingStaff}
        >
          <Form.Item name="fullName" label="Full Name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}><Input /></Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true, min: 6 }]}><Input.Password /></Form.Item>
          <Form.Item name="role" label="Role">
            <Select options={[{ value: "receptionist", label: "Receptionist" }, { value: "doctor", label: "Doctor" }]} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={addingStaff}>Create User</Button>
        </Form>
      </Modal>

      <Modal
        title="Add Investigation / Consultation Fee"
        open={invOpen}
        onCancel={() => !addingInv && setInvOpen(false)}
        footer={null}
      >
        <Form form={invForm} layout="vertical" onFinish={handleAddInvestigation} disabled={addingInv}>
          <Form.Item name="name" label="Item Name" rules={[{ required: true }]}><Input placeholder="e.g. USG ABDOMEN" /></Form.Item>
          <Form.Item name="defaultAmount" label="Default Amount (₹)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: "100%" }} /></Form.Item>
          <Button type="primary" htmlType="submit" block loading={addingInv}>Add</Button>
        </Form>
      </Modal>

      <Modal
        title="Edit Investigation / Consultation Fee"
        open={editingInv !== null}
        onCancel={() => !savingInvEdit && setEditingInv(null)}
        footer={null}
      >
        <Form form={editInvForm} layout="vertical" onFinish={handleEditInvestigation} disabled={savingInvEdit}>
          <Form.Item name="name" label="Item Name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="defaultAmount" label="Default Amount (₹)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: "100%" }} /></Form.Item>
          <Button type="primary" htmlType="submit" block loading={savingInvEdit}>Save Changes</Button>
        </Form>
      </Modal>
    </div>
  );
}
