import { useEffect, useState } from "react";
import { Card, Form, Input, Button, Table, Modal, Select, InputNumber, Tag, message, Row, Col } from "antd";
import { PlusOutlined, DeleteOutlined } from "@ant-design/icons";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function SettingsPage() {
  const { user, refreshMe } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [staffOpen, setStaffOpen] = useState(false);
  const [invOpen, setInvOpen] = useState(false);
  const [clinicForm] = Form.useForm();
  const [staffForm] = Form.useForm();
  const [invForm] = Form.useForm();

  const loadAll = async () => {
    try {
      const [settings, staff, inv] = await Promise.all([
        apiFetch<any>("/api/clinic/settings"),
        apiFetch<any[]>("/api/clinic/users"),
        apiFetch<any[]>("/api/clinic/investigations"),
      ]);
      clinicForm.setFieldsValue(settings);
      setUsers(staff);
      setInvestigations(inv);
    } catch (err: any) {
      message.error(err.message || "Failed to load clinic settings.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveSettings = async (values: any) => {
    try {
      await apiFetch("/api/clinic/settings", { method: "PUT", body: JSON.stringify(values) });
      message.success("Clinic settings updated!");
      await refreshMe();
    } catch (err: any) {
      message.error(err.message);
    }
  };

  const handleAddStaff = async (values: any) => {
    try {
      await apiFetch("/api/clinic/users", { method: "POST", body: JSON.stringify(values) });
      message.success("Staff user created!");
      setStaffOpen(false);
      staffForm.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message);
    }
  };

  const handleAddInvestigation = async (values: any) => {
    try {
      await apiFetch("/api/clinic/investigations", { method: "POST", body: JSON.stringify(values) });
      message.success("Investigation added!");
      setInvOpen(false);
      invForm.resetFields();
      loadAll();
    } catch (err: any) {
      message.error(err.message);
    }
  };

  const isDoctor = user?.role === "doctor";

  return (
    <div style={{ maxWidth: 1100, margin: "24px auto" }}>
      <Row gutter={16}>
        <Col xs={24} md={12}>
          <Card title="Clinic &amp; Receipt Profile" style={{ marginBottom: 16 }}>
            <Form form={clinicForm} layout="vertical" onFinish={handleSaveSettings}>
              <Form.Item name="name" label="Clinic Name" rules={[{ required: true }]}>
                <Input disabled={!isDoctor} />
              </Form.Item>
              <Form.Item name="branchName" label="Branch Name">
                <Input disabled={!isDoctor} />
              </Form.Item>
              <Form.Item name="addressLines" label="Address">
                <Input.TextArea rows={2} disabled={!isDoctor} />
              </Form.Item>
              <Form.Item name="contactNumbers" label="Contact Numbers">
                <Input disabled={!isDoctor} />
              </Form.Item>
              <Form.Item name="doctorDisplayName" label="Doctor Name on Receipt">
                <Input disabled={!isDoctor} />
              </Form.Item>
              <Form.Item name="doctorQualifications" label="Qualifications">
                <Input disabled={!isDoctor} />
              </Form.Item>
              <Form.Item name="doctorDesignation" label="Designation">
                <Input disabled={!isDoctor} />
              </Form.Item>
              {isDoctor && (
                <Button type="primary" htmlType="submit" block>
                  Save Profile
                </Button>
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
                        width: 50,
                        render: (_: any, r: any) => (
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
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </Card>
        </Col>
      </Row>

      <Modal title="Add Clinic Staff (2nd User)" open={staffOpen} onCancel={() => setStaffOpen(false)} footer={null}>
        <Form form={staffForm} layout="vertical" onFinish={handleAddStaff} initialValues={{ role: "receptionist" }}>
          <Form.Item name="fullName" label="Full Name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}><Input /></Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true, min: 6 }]}><Input.Password /></Form.Item>
          <Form.Item name="role" label="Role">
            <Select options={[{ value: "receptionist", label: "Receptionist" }, { value: "doctor", label: "Doctor" }]} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>Create User</Button>
        </Form>
      </Modal>

      <Modal title="Add Investigation / Consultation Fee" open={invOpen} onCancel={() => setInvOpen(false)} footer={null}>
        <Form form={invForm} layout="vertical" onFinish={handleAddInvestigation}>
          <Form.Item name="name" label="Item Name" rules={[{ required: true }]}><Input placeholder="e.g. USG ABDOMEN" /></Form.Item>
          <Form.Item name="defaultAmount" label="Default Amount (₹)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: "100%" }} /></Form.Item>
          <Button type="primary" htmlType="submit" block>Add</Button>
        </Form>
      </Modal>
    </div>
  );
}
