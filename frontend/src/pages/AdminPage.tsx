import { useEffect, useState } from "react";
import { Card, Table, Button, Modal, Form, Input, InputNumber, Select, Switch, Tag, Space, message, Tabs, DatePicker, Popconfirm } from "antd";
import { PlusOutlined, UserAddOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { getTextColumnFilter } from "../utils/tableFilters";

export default function AdminPage() {
  const [clinics, setClinics] = useState<any[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [addUserClinicId, setAddUserClinicId] = useState<number | null>(null);
  const [editingClinic, setEditingClinic] = useState<any | null>(null);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const [userForm] = Form.useForm();
  const [editClinicForm] = Form.useForm();
  const [editUserForm] = Form.useForm();

  const loadAll = async () => {
    setLoading(true);
    try {
      const [c, logs] = await Promise.all([
        apiFetch<any[]>("/api/admin/clinics"),
        apiFetch<any[]>("/api/admin/email-logs"),
      ]);
      setClinics(c);
      setEmailLogs(logs);
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateClinic = async (values: any) => {
    setSubmitting(true);
    try {
      await apiFetch("/api/admin/clinics", { method: "POST", body: JSON.stringify(values) });
      message.success("Clinic & initial user created!");
      setCreateOpen(false);
      form.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddUser = async (values: any) => {
    if (!addUserClinicId) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/admin/clinics/${addUserClinicId}/users`, { method: "POST", body: JSON.stringify(values) });
      message.success("User added to clinic!");
      setAddUserClinicId(null);
      userForm.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (clinicId: number, status: string, extendDays?: number) => {
    try {
      await apiFetch(`/api/admin/clinics/${clinicId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, extendDays }),
      });
      message.success("Clinic updated");
      loadAll();
    } catch (err: any) {
      message.error(err.message);
    }
  };

  const handleDeleteClinic = async (clinicId: number) => {
    try {
      await apiFetch(`/api/admin/clinics/${clinicId}`, { method: "DELETE" });
      message.success("Clinic permanently deleted.");
      loadAll();
    } catch (err: any) {
      message.error(err.message || "Failed to delete clinic.");
    }
  };

  const openEditClinic = (clinic: any) => {
    setEditingClinic(clinic);
    editClinicForm.setFieldsValue({
      name: clinic.name,
      branchName: clinic.branchName,
      addressLines: clinic.addressLines || "",
      contactNumbers: clinic.contactNumbers || "",
      status: clinic.status,
      trialEndsAt: clinic.trialEndsAt ? dayjs(clinic.trialEndsAt) : null,
      subscriptionEndsAt: clinic.subscriptionEndsAt ? dayjs(clinic.subscriptionEndsAt) : null,
    });
  };

  const handleEditClinic = async (values: any) => {
    if (!editingClinic) return;
    const payload = {
      name: (values.name ?? "").trim(),
      branchName: (values.branchName ?? "").trim(),
      addressLines: (values.addressLines ?? "").trim(),
      contactNumbers: (values.contactNumbers ?? "").trim(),
      status: values.status,
      trialEndsAt: values.trialEndsAt ? values.trialEndsAt.endOf("day").toISOString() : null,
      subscriptionEndsAt: values.subscriptionEndsAt ? values.subscriptionEndsAt.endOf("day").toISOString() : null,
    };
    const orig = {
      name: (editingClinic.name ?? "").trim(),
      branchName: (editingClinic.branchName ?? "").trim(),
      addressLines: (editingClinic.addressLines ?? "").trim(),
      contactNumbers: (editingClinic.contactNumbers ?? "").trim(),
      status: editingClinic.status,
      trialEndsAt: editingClinic.trialEndsAt ? dayjs(editingClinic.trialEndsAt).endOf("day").toISOString() : null,
      subscriptionEndsAt: editingClinic.subscriptionEndsAt ? dayjs(editingClinic.subscriptionEndsAt).endOf("day").toISOString() : null,
    };
    if (JSON.stringify(payload) === JSON.stringify(orig)) {
      message.info("No changes to save.");
      setEditingClinic(null);
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch(`/api/admin/clinics/${editingClinic.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      message.success("Clinic updated!");
      setEditingClinic(null);
      loadAll();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditUser = (u: any) => {
    setEditingUser(u);
    editUserForm.setFieldsValue({
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      newPassword: "",
    });
  };

  const handleEditUser = async (values: any) => {
    if (!editingUser) return;
    const unchanged =
      (values.fullName ?? "").trim() === (editingUser.fullName ?? "").trim() &&
      (values.email ?? "").trim().toLowerCase() === (editingUser.email ?? "").trim().toLowerCase() &&
      values.role === editingUser.role &&
      values.isActive === editingUser.isActive &&
      !(values.newPassword ?? "").trim();
    if (unchanged) {
      message.info("No changes to save.");
      setEditingUser(null);
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch(`/api/admin/users/${editingUser.id}`, {
        method: "PUT",
        body: JSON.stringify(values),
      });
      message.success("User updated!");
      setEditingUser(null);
      loadAll();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 1200, margin: "24px auto" }}>
      <Tabs
        items={[
          {
            key: "clinics",
            label: "Clinics & Users",
            children: (
              <Card
                title="Superadmin — Clinics & Manual User Provisioning"
                extra={
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
                    Add Clinic &amp; User
                  </Button>
                }
              >
                <Table
                  rowKey="id"
                  loading={loading}
                  scroll={{ x: "max-content" }}
                  dataSource={clinics}
                  columns={[
                    { title: "ID", dataIndex: "id", width: 70, sorter: (a, b) => a.id - b.id },
                    {
                      title: "Clinic",
                      sorter: (a, b) => a.name.localeCompare(b.name),
                      ...getTextColumnFilter("Search clinic or branch...", (r: any) => `${r.name} ${r.branchName}`),
                      render: (_, r) => (
                        <div>
                          <strong>{r.name}</strong>
                          <div style={{ fontSize: 12, color: "#888" }}>{r.branchName}</div>
                        </div>
                      ),
                    },
                    {
                      title: "Status & Expiry",
                      filters: [
                        { text: "Trialing", value: "trialing" },
                        { text: "Active", value: "active" },
                        { text: "Expired", value: "expired" },
                        { text: "Suspended", value: "suspended" },
                      ],
                      onFilter: (value, record) => record.status === value,
                      render: (_, r) => {
                        const expiry = r.subscriptionEndsAt || r.trialEndsAt;
                        return (
                          <div>
                            <Tag color={r.status === "active" ? "green" : r.status === "trialing" ? "blue" : "red"}>
                              {r.status.toUpperCase()}
                            </Tag>
                            {expiry && (
                              <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>
                                Ends: {dayjs(expiry).format("DD MMM YYYY")}
                              </div>
                            )}
                          </div>
                        );
                      },
                    },
                    {
                      title: "Users",
                      render: (_, r) => (
                        <Space direction="vertical" size={4}>
                          {r.users.map((u: any) => (
                            <Space key={u.id} size={4} style={{ fontSize: 12 }}>
                              <Tag color={u.isActive ? "blue" : "default"}>{u.role}</Tag>
                              <span>{u.fullName} ({u.email})</span>
                              {!u.isActive && <Tag color="red">inactive</Tag>}
                              <Button size="small" type="link" icon={<EditOutlined />} onClick={() => openEditUser(u)} />
                            </Space>
                          ))}
                        </Space>
                      ),
                    },
                    {
                      title: "Actions",
                      render: (_, r) => (
                        <Space wrap>
                          <Button size="small" icon={<EditOutlined />} onClick={() => openEditClinic(r)}>
                            Edit Clinic
                          </Button>
                          <Button size="small" icon={<UserAddOutlined />} onClick={() => setAddUserClinicId(r.id)}>
                            Add User
                          </Button>
                          <Button size="small" onClick={() => handleUpdateStatus(r.id, "active", 30)}>
                            +30d Active
                          </Button>
                          {r.status !== "suspended" ? (
                            <Button size="small" danger onClick={() => handleUpdateStatus(r.id, "suspended")}>
                              Suspend
                            </Button>
                          ) : (
                            <Button size="small" type="primary" onClick={() => handleUpdateStatus(r.id, "active")}>
                              Reactivate
                            </Button>
                          )}
                          <Popconfirm
                            title="Permanently delete this clinic and all its data?"
                            description="This cannot be undone."
                            onConfirm={() => handleDeleteClinic(r.id)}
                            okText="Delete"
                            cancelText="Cancel"
                          >
                            <Button size="small" danger icon={<DeleteOutlined />} />
                          </Popconfirm>
                        </Space>
                      ),
                    },
                  ]}
                />
              </Card>
            ),
          },
          {
            key: "emails",
            label: "Email Logs",
            children: (
              <Card title="Lifecycle Email Logs">
                <Table
                  rowKey="id"
                  scroll={{ x: "max-content" }}
                  dataSource={emailLogs}
                  columns={[
                    {
                      title: "To",
                      dataIndex: "toEmail",
                      ...getTextColumnFilter("Search email...", (r: any) => r.toEmail),
                    },
                    {
                      title: "Subject",
                      dataIndex: "subject",
                      ...getTextColumnFilter("Search subject...", (r: any) => r.subject),
                    },
                    {
                      title: "Template",
                      dataIndex: "templateType",
                      ...getTextColumnFilter("Filter template...", (r: any) => r.templateType),
                    },
                    {
                      title: "Status",
                      dataIndex: "status",
                      filters: [
                        { text: "Sent", value: "sent" },
                        { text: "Logged Dev", value: "logged_dev" },
                      ],
                      onFilter: (value, record) => record.status === value,
                      render: (s) => <Tag>{s}</Tag>,
                    },
                    { title: "Sent At", dataIndex: "createdAt", sorter: (a, b) => a.createdAt.localeCompare(b.createdAt) },
                  ]}
                />
              </Card>
            ),
          },
        ]}
      />

      <Modal title="Manually Create Clinic & First User" open={createOpen} onCancel={() => !submitting && setCreateOpen(false)} footer={null}>
        <Form form={form} layout="vertical" onFinish={handleCreateClinic} initialValues={{ userRole: "doctor", grantDays: 14, isActiveSubscription: false }} disabled={submitting}>
          <Form.Item name="clinicName" label="Clinic Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="branchName" label="Branch Name">
            <Input placeholder="e.g. Main Branch" />
          </Form.Item>
          <Form.Item name="userFullName" label="Initial User Full Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="userEmail" label="Initial User Email" rules={[{ required: true, type: "email" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="userPassword" label="Initial Password" rules={[{ required: true, min: 6 }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="userRole" label="Role">
            <Select options={[{ value: "doctor", label: "Doctor" }, { value: "receptionist", label: "Receptionist" }]} />
          </Form.Item>
          <Form.Item name="grantDays" label="Days Granted">
            <InputNumber min={1} max={365} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="isActiveSubscription" label="Mark as Paid Active (instead of Trial)" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            Create Clinic
          </Button>
        </Form>
      </Modal>

      <Modal title="Add User to Clinic" open={addUserClinicId !== null} onCancel={() => !submitting && setAddUserClinicId(null)} footer={null}>
        <Form form={userForm} layout="vertical" onFinish={handleAddUser} initialValues={{ role: "receptionist" }} disabled={submitting}>
          <Form.Item name="fullName" label="Full Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true, min: 6 }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="role" label="Role">
            <Select options={[{ value: "receptionist", label: "Receptionist" }, { value: "doctor", label: "Doctor" }]} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            Add User
          </Button>
        </Form>
      </Modal>

      <Modal title="Edit Clinic" open={editingClinic !== null} onCancel={() => !submitting && setEditingClinic(null)} footer={null}>
        <Form form={editClinicForm} layout="vertical" onFinish={handleEditClinic} disabled={submitting}>
          <Form.Item name="name" label="Clinic Name" rules={[{ required: true }]}>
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
          <Form.Item name="subscriptionEndsAt" label="Membership / Subscription End Date">
            <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" allowClear />
          </Form.Item>
          <Form.Item name="trialEndsAt" label="Trial End Date">
            <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" allowClear />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            Save Clinic Changes
          </Button>
        </Form>
      </Modal>

      <Modal title="Edit User" open={editingUser !== null} onCancel={() => !submitting && setEditingUser(null)} footer={null}>
        <Form form={editUserForm} layout="vertical" onFinish={handleEditUser} disabled={submitting}>
          <Form.Item name="fullName" label="Full Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="Role">
            <Select options={[{ value: "doctor", label: "Doctor" }, { value: "receptionist", label: "Receptionist" }]} />
          </Form.Item>
          <Form.Item name="isActive" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="newPassword" label="Reset Password (optional)">
            <Input.Password placeholder="Leave blank to keep existing password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            Save User Changes
          </Button>
        </Form>
      </Modal>
    </div>
  );
}
