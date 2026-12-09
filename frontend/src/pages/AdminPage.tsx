import { useEffect, useState } from "react";
import { Card, Table, Button, Modal, Form, Input, InputNumber, Select, Switch, Tag, Space, message, Tabs, Typography, Alert, Row, Col } from "antd";
import { PlusOutlined, SettingOutlined, EyeOutlined, CloudDownloadOutlined, DownloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { getTextColumnFilter } from "../utils/tableFilters";
import SettingsPage from "./SettingsPage";
import AccountSecurityPanel from "../components/AccountSecurityPanel";
import FloatFormItem from "../components/FloatFormItem";

const { Text } = Typography;

export default function AdminPage() {
  const [clinics, setClinics] = useState<any[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [managingClinic, setManagingClinic] = useState<any | null>(null);
  const [previewEmail, setPreviewEmail] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [form] = Form.useForm();

  const handleBackupNow = async () => {
    setBackingUp(true);
    try {
      const res = await apiFetch<{ fileName: string; sizeBytes: number; r2Uploaded?: boolean }>("/api/admin/backup", { method: "POST" });
      message.success(
        `Backup created: ${res.fileName} (${Math.round(res.sizeBytes / 1024)} KB)${res.r2Uploaded ? " & synced to R2" : ""}`
      );
    } catch (err: any) {
      message.error(err.message || "Failed to create backup.");
    } finally {
      setBackingUp(false);
    }
  };

  const handleDownloadBackup = async () => {
    setBackingUp(true);
    try {
      const base = import.meta.env.VITE_API_URL || "http://localhost:5000";
      const token = localStorage.getItem("opdhub_token");
      const res = await fetch(`${base}/api/admin/backup/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to download backup.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `opdhub_backup_${new Date().toISOString().slice(0, 10)}.db`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      message.error(err.message || "Failed to download backup.");
    } finally {
      setBackingUp(false);
    }
  };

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
                  <Space wrap>
                    <Button icon={<CloudDownloadOutlined />} loading={backingUp} onClick={handleBackupNow}>
                      Backup DB
                    </Button>
                    <Button icon={<DownloadOutlined />} loading={backingUp} onClick={handleDownloadBackup}>
                      Download .db
                    </Button>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
                      Add Clinic &amp; User
                    </Button>
                  </Space>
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
                              <span>{u.fullName}</span>
                              {!u.isActive && <Tag color="red">inactive</Tag>}
                            </Space>
                          ))}
                        </Space>
                      ),
                    },
                    {
                      title: "Actions",
                      width: 110,
                      render: (_, r) => (
                        <Button size="small" icon={<SettingOutlined />} onClick={() => setManagingClinic(r)}>
                          Manage
                        </Button>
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
                  onRow={(record) => ({
                    onClick: () => setPreviewEmail(record),
                    style: { cursor: "pointer" },
                  })}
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
                      render: (s) => <Tag color={s === "sent" ? "green" : s?.startsWith("failed") ? "red" : "default"}>{s}</Tag>,
                    },
                    { title: "Sent At", dataIndex: "createdAt", sorter: (a, b) => a.createdAt.localeCompare(b.createdAt) },
                    {
                      title: "Preview",
                      width: 90,
                      render: (_, r) => (
                        <Button
                          size="small"
                          icon={<EyeOutlined />}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewEmail(r);
                          }}
                        >
                          View
                        </Button>
                      ),
                    },
                  ]}
                />
              </Card>
            ),
          },
          {
            key: "account",
            label: "My Account",
            children: <AccountSecurityPanel />,
          },
        ]}
      />

      <Modal title="Create Clinic &amp; User" open={createOpen} onCancel={() => !submitting && setCreateOpen(false)} footer={null} width={600}>
        <Form form={form} layout="vertical" onFinish={handleCreateClinic} initialValues={{ userRole: "doctor", grantDays: 14, isActiveSubscription: false }} disabled={submitting}>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <FloatFormItem name="clinicName" label="Clinic Name" rules={[{ required: true }]}>
                <Input />
              </FloatFormItem>
            </Col>
            <Col xs={24} sm={12}>
              <FloatFormItem name="branchName" label="Branch Name">
                <Input placeholder="e.g. Main Branch" />
              </FloatFormItem>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <FloatFormItem name="userFullName" label="Full Name" rules={[{ required: true }]}>
                <Input />
              </FloatFormItem>
            </Col>
            <Col xs={24} sm={12}>
              <FloatFormItem name="userRole" label="Role">
                <Select options={[{ value: "doctor", label: "Doctor" }, { value: "receptionist", label: "Receptionist" }]} />
              </FloatFormItem>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <FloatFormItem name="userEmail" label="Email" rules={[{ required: true, type: "email" }]}>
                <Input />
              </FloatFormItem>
            </Col>
            <Col xs={24} sm={12}>
              <FloatFormItem name="userPassword" label="Password" rules={[{ required: true, min: 6 }]}>
                <Input.Password />
              </FloatFormItem>
            </Col>
          </Row>
          <Row gutter={12} align="middle">
            <Col xs={24} sm={12}>
              <FloatFormItem name="grantDays" label="Days Granted">
                <InputNumber min={1} max={365} style={{ width: "100%" }} />
              </FloatFormItem>
            </Col>
            <Col xs={24} sm={12}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 44, marginBottom: 16, padding: "0 4px" }}>
                <Text style={{ fontWeight: 500, fontSize: 13.5 }}>Mark as Paid Active</Text>
                <Form.Item name="isActiveSubscription" valuePropName="checked" noStyle>
                  <Switch />
                </Form.Item>
              </div>
            </Col>
          </Row>
          <Button type="primary" htmlType="submit" block loading={submitting} style={{ height: 40, fontWeight: 700 }}>
            Create Clinic
          </Button>
        </Form>
      </Modal>

      <Modal
        title={managingClinic ? `Manage Clinic — ${managingClinic.name}` : "Manage Clinic"}
        open={managingClinic !== null}
        onCancel={() => setManagingClinic(null)}
        footer={null}
        width={1160}
        destroyOnClose
      >
        {managingClinic && (
          <SettingsPage
            clinicId={managingClinic.id}
            onClinicUpdated={loadAll}
            onClinicDeleted={() => {
              setManagingClinic(null);
              loadAll();
            }}
          />
        )}
      </Modal>

      <Modal
        title={previewEmail?.subject || "Email Preview"}
        open={previewEmail !== null}
        onCancel={() => setPreviewEmail(null)}
        footer={null}
        width={760}
      >
        {previewEmail && (
          <Space direction="vertical" style={{ width: "100%" }} size={12}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16, fontSize: 13 }}>
              <div>
                <Text type="secondary">To: </Text>
                <Text strong>{previewEmail.toEmail}</Text>
              </div>
              <div>
                <Text type="secondary">Template: </Text>
                <Tag>{previewEmail.templateType}</Tag>
              </div>
              <div>
                <Text type="secondary">Status: </Text>
                <Tag color={previewEmail.status === "sent" ? "green" : previewEmail.status?.startsWith("failed") ? "red" : "default"}>
                  {previewEmail.status}
                </Tag>
              </div>
              <div>
                <Text type="secondary">Sent At: </Text>
                <Text>{dayjs(previewEmail.createdAt).format("DD MMM YYYY, HH:mm:ss")}</Text>
              </div>
            </div>

            {previewEmail.htmlBody ? (
              <iframe
                title="Email Preview"
                srcDoc={previewEmail.htmlBody}
                sandbox=""
                style={{
                  width: "100%",
                  height: 460,
                  border: "1px solid var(--color-border)",
                  borderRadius: 2,
                  background: "#ffffff",
                }}
              />
            ) : (
              <Alert
                type="info"
                showIcon
                message="Email body preview is not available for emails logged before body storage was enabled."
              />
            )}
          </Space>
        )}
      </Modal>
    </div>
  );
}
