import { useEffect, useState } from "react";
import { Card, Table, Button, Modal, Form, Input, InputNumber, Select, Switch, Tag, Space, message, Tabs } from "antd";
import { PlusOutlined, UserAddOutlined } from "@ant-design/icons";
import { apiFetch } from "../api/client";

export default function AdminPage() {
  const [clinics, setClinics] = useState<any[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [addUserClinicId, setAddUserClinicId] = useState<number | null>(null);
  const [form] = Form.useForm();
  const [userForm] = Form.useForm();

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
    try {
      await apiFetch("/api/admin/clinics", { method: "POST", body: JSON.stringify(values) });
      message.success("Clinic & initial user created!");
      setCreateOpen(false);
      form.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message);
    }
  };

  const handleAddUser = async (values: any) => {
    if (!addUserClinicId) return;
    try {
      await apiFetch(`/api/admin/clinics/${addUserClinicId}/users`, { method: "POST", body: JSON.stringify(values) });
      message.success("User added to clinic!");
      setAddUserClinicId(null);
      userForm.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message);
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
                  dataSource={clinics}
                  columns={[
                    { title: "ID", dataIndex: "id", width: 60 },
                    {
                      title: "Clinic",
                      render: (_, r) => (
                        <div>
                          <strong>{r.name}</strong>
                          <div style={{ fontSize: 12, color: "#888" }}>{r.branchName}</div>
                        </div>
                      ),
                    },
                    {
                      title: "Status",
                      dataIndex: "status",
                      render: (s: string) => (
                        <Tag color={s === "active" ? "green" : s === "trialing" ? "blue" : "red"}>{s.toUpperCase()}</Tag>
                      ),
                    },
                    {
                      title: "Users",
                      render: (_, r) => (
                        <Space direction="vertical" size={2}>
                          {r.users.map((u: any) => (
                            <div key={u.id} style={{ fontSize: 12 }}>
                              <Tag>{u.role}</Tag> {u.fullName} ({u.email})
                            </div>
                          ))}
                        </Space>
                      ),
                    },
                    {
                      title: "Actions",
                      render: (_, r) => (
                        <Space wrap>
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
                  dataSource={emailLogs}
                  columns={[
                    { title: "To", dataIndex: "toEmail" },
                    { title: "Subject", dataIndex: "subject" },
                    { title: "Template", dataIndex: "templateType" },
                    { title: "Status", dataIndex: "status", render: (s) => <Tag>{s}</Tag> },
                    { title: "Sent At", dataIndex: "createdAt" },
                  ]}
                />
              </Card>
            ),
          },
        ]}
      />

      <Modal title="Manually Create Clinic & First User" open={createOpen} onCancel={() => setCreateOpen(false)} footer={null}>
        <Form form={form} layout="vertical" onFinish={handleCreateClinic} initialValues={{ userRole: "doctor", grantDays: 14, isActiveSubscription: false }}>
          <Form.Item name="clinicName" label="Clinic Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="branchName" label="Branch Name" initialValue="Main Branch">
            <Input />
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
          <Button type="primary" htmlType="submit" block>
            Create Clinic
          </Button>
        </Form>
      </Modal>

      <Modal title="Add User to Clinic" open={addUserClinicId !== null} onCancel={() => setAddUserClinicId(null)} footer={null}>
        <Form form={userForm} layout="vertical" onFinish={handleAddUser} initialValues={{ role: "receptionist" }}>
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
          <Button type="primary" htmlType="submit" block>
            Add User
          </Button>
        </Form>
      </Modal>
    </div>
  );
}
