import { useEffect, useState } from "react";
import { Card, Space, Typography, Button, Divider, Modal, Form, Input, message, List, Popconfirm, Tag } from "antd";
import { MailOutlined, LockOutlined, UserOutlined, KeyOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import FloatFormItem from "./FloatFormItem";

const { Text } = Typography;

export default function AccountSecurityPanel() {
  const { user, setSession, refreshMe } = useAuth();
  const hasPassword = user?.hasPassword !== false;
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailStep, setEmailStep] = useState<"request" | "confirm">("request");
  const [pendingNewEmail, setPendingNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const [passkeys, setPasskeys] = useState<any[]>([]);
  const [passkeyModalOpen, setPasskeyModalOpen] = useState(false);
  const [savingPasskey, setSavingPasskey] = useState(false);

  const [nameForm] = Form.useForm();
  const [emailForm] = Form.useForm();
  const [pwdForm] = Form.useForm();
  const [passkeyForm] = Form.useForm();

  const webAuthnSupported = browserSupportsWebAuthn();

  const loadPasskeys = async () => {
    try {
      const list = await apiFetch<any[]>("/api/auth/passkey");
      setPasskeys(list);
    } catch {
      // Ignore if offline
    }
  };

  useEffect(() => {
    loadPasskeys();
  }, []);

  const handleUpdateName = async (values: { fullName: string }) => {
    setSavingName(true);
    try {
      const res = await apiFetch<any>("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify(values),
      });
      setSession(res.token, res.user, res.clinic);
      message.success("Display name updated!");
      setNameModalOpen(false);
    } catch (err: any) {
      message.error(err.message || "Failed to update name.");
    } finally {
      setSavingName(false);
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
    } catch (err: any) {
      message.error(err.message || "Verification failed.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (values: { currentPassword?: string; newPassword: string }) => {
    setSavingPwd(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: values.currentPassword || "",
          newPassword: values.newPassword,
        }),
      });
      message.success(res.message);
      setPwdModalOpen(false);
      pwdForm.resetFields();
      await refreshMe();
    } catch (err: any) {
      message.error(err.message || "Failed to change password.");
    } finally {
      setSavingPwd(false);
    }
  };

  const handleRegisterPasskey = async (values: { deviceName?: string }) => {
    setSavingPasskey(true);
    try {
      const { challengeToken, options } = await apiFetch<{ challengeToken: string; options: any }>(
        "/api/auth/passkey/register-options",
        { method: "POST" }
      );
      const attestation = await startRegistration({ optionsJSON: options });
      await apiFetch("/api/auth/passkey/register", {
        method: "POST",
        body: JSON.stringify({
          challengeToken,
          deviceName: values.deviceName || "Passkey",
          attestationResponse: attestation,
        }),
      });
      message.success("Passkey registered!");
      setPasskeyModalOpen(false);
      passkeyForm.resetFields();
      loadPasskeys();
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        message.info("Passkey registration was cancelled.");
      } else {
        message.error(err.message || "Failed to register passkey.");
      }
    } finally {
      setSavingPasskey(false);
    }
  };

  const handleDeletePasskey = async (id: number) => {
    try {
      await apiFetch(`/api/auth/passkey/${id}`, { method: "DELETE" });
      message.success("Passkey removed.");
      loadPasskeys();
    } catch (err: any) {
      message.error(err.message || "Failed to remove passkey.");
    }
  };

  return (
    <Space direction="vertical" style={{ width: "100%" }} size={16}>
      <Card title="Account &amp; Security">
        <Space direction="vertical" style={{ width: "100%" }} size={16}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <Text strong>Full Name</Text>
              <div style={{ fontSize: 13, color: "var(--color-muted)" }}>{user?.fullName}</div>
            </div>
            <Button
              icon={<UserOutlined />}
              onClick={() => {
                nameForm.setFieldsValue({ fullName: user?.fullName });
                setNameModalOpen(true);
              }}
            >
              Edit Name
            </Button>
          </div>
          <Divider style={{ margin: 0 }} />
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
              <div style={{ fontSize: 13, color: "var(--color-muted)" }}>
                {hasPassword ? "Update your login password" : "No password set yet (signed up via Google)"}
              </div>
            </div>
            <Button icon={<LockOutlined />} onClick={() => { pwdForm.resetFields(); setPwdModalOpen(true); }}>
              {hasPassword ? "Change Password" : "Set Password"}
            </Button>
          </div>
        </Space>
      </Card>

      <Card
        title={
          <Space size={8}>
            <KeyOutlined />
            <span>Passkeys (Face ID / Touch ID / Windows Hello)</span>
          </Space>
        }
        extra={
          webAuthnSupported && (
            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined />}
              onClick={() => {
                passkeyForm.resetFields();
                setPasskeyModalOpen(true);
              }}
            >
              Add Passkey
            </Button>
          )
        }
      >
        {!webAuthnSupported ? (
          <Text type="secondary">Passkeys are not supported in this browser.</Text>
        ) : passkeys.length === 0 ? (
          <Text type="secondary">
            No passkeys registered yet. Add a passkey to sign in faster without typing your password.
          </Text>
        ) : (
          <List
            size="small"
            dataSource={passkeys}
            renderItem={(pk: any) => (
              <List.Item
                actions={[
                  <Popconfirm
                    key="del"
                    title="Remove this passkey?"
                    onConfirm={() => handleDeletePasskey(pk.id)}
                    okText="Remove"
                    cancelText="Cancel"
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space size={8}>
                      <Text strong>{pk.deviceName}</Text>
                      <Tag color="blue">WebAuthn</Tag>
                    </Space>
                  }
                  description={`Added ${dayjs(pk.createdAt).format("DD MMM YYYY")}`}
                />
              </List.Item>
            )}
          />
        )}
      </Card>

      <Modal title="Update Full Name" open={nameModalOpen} onCancel={() => !savingName && setNameModalOpen(false)} footer={null}>
        <Form form={nameForm} layout="vertical" onFinish={handleUpdateName} disabled={savingName}>
          <FloatFormItem name="fullName" label="Full Name" hasPrefix rules={[{ required: true, message: "Name is required." }]}>
            <Input prefix={<UserOutlined />} />
          </FloatFormItem>
          <Button type="primary" htmlType="submit" block loading={savingName}>Save Name</Button>
        </Form>
      </Modal>

      <Modal title="Change Email Address" open={emailModalOpen} onCancel={() => !savingEmail && setEmailModalOpen(false)} footer={null}>
        {emailStep === "request" ? (
          <Form form={emailForm} layout="vertical" onFinish={handleRequestEmailChange} disabled={savingEmail}>
            <FloatFormItem name="newEmail" label="New Email Address" hasPrefix rules={[{ required: true, type: "email" }]}>
              <Input prefix={<MailOutlined />} placeholder="new@clinic.example" />
            </FloatFormItem>
            <FloatFormItem name="currentPassword" label="Current Password" hasPrefix rules={[{ required: true }]}>
              <Input.Password prefix={<LockOutlined />} />
            </FloatFormItem>
            <Button type="primary" htmlType="submit" block loading={savingEmail}>Send 6-Digit Verification Code</Button>
          </Form>
        ) : (
          <Form form={emailForm} layout="vertical" onFinish={handleConfirmEmailChange} disabled={savingEmail}>
            <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
              Enter the 6-digit code sent to <strong>{pendingNewEmail}</strong>.
            </Text>
            <FloatFormItem name="code" label="6-Digit Verification Code" rules={[{ required: true }]}>
              <Input maxLength={6} placeholder="123456" />
            </FloatFormItem>
            <Button type="primary" htmlType="submit" block loading={savingEmail}>Verify &amp; Update Email</Button>
          </Form>
        )}
      </Modal>

      <Modal title={hasPassword ? "Change Password" : "Set Password"} open={pwdModalOpen} onCancel={() => !savingPwd && setPwdModalOpen(false)} footer={null}>
        <Form form={pwdForm} layout="vertical" onFinish={handleChangePassword} disabled={savingPwd}>
          {hasPassword && (
            <FloatFormItem name="currentPassword" label="Current Password" rules={[{ required: true }]}>
              <Input.Password />
            </FloatFormItem>
          )}
          <FloatFormItem name="newPassword" label="New Password" rules={[{ required: true }, { min: 6 }]}>
            <Input.Password />
          </FloatFormItem>
          <Button type="primary" htmlType="submit" block loading={savingPwd}>
            {hasPassword ? "Update Password" : "Set Password"}
          </Button>
        </Form>
      </Modal>

      <Modal title="Register New Passkey" open={passkeyModalOpen} onCancel={() => !savingPasskey && setPasskeyModalOpen(false)} footer={null}>
        <Form form={passkeyForm} layout="vertical" onFinish={handleRegisterPasskey} disabled={savingPasskey}>
          <FloatFormItem name="deviceName" label="Device / Key Label" hasPrefix>
            <Input prefix={<KeyOutlined />} placeholder="e.g. MacBook Touch ID or iPhone" />
          </FloatFormItem>
          <Button type="primary" htmlType="submit" block loading={savingPasskey}>
            Continue with Device Passkey
          </Button>
        </Form>
      </Modal>
    </Space>
  );
}
