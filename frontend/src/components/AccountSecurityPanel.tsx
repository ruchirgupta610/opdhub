import { useEffect, useState } from "react";
import { Mail, Lock, User, KeyRound, Trash2, Plus, Upload } from "lucide-react";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/useAuth";
import { Badge, Button, ConfirmModal, Modal, Panel } from "./ui/Primitives";
import { FloatingInput, FloatingPassword } from "./ui/Field";
import { toast } from "./ui/toastStore";

export default function AccountSecurityPanel() {
  const { user, setSession, refreshMe } = useAuth();
  const hasPassword = user?.hasPassword !== false;

  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [nameErr, setNameErr] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailStep, setEmailStep] = useState<"request" | "confirm">("request");
  const [newEmail, setNewEmail] = useState("");
  const [emailCurrentPassword, setEmailCurrentPassword] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailErrs, setEmailErrs] = useState<Record<string, string>>({});
  const [savingEmail, setSavingEmail] = useState(false);

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdNew, setPwdNew] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [pwdErrs, setPwdErrs] = useState<Record<string, string>>({});
  const [savingPwd, setSavingPwd] = useState(false);

  const [passkeys, setPasskeys] = useState<any[]>([]);
  const [passkeyModalOpen, setPasskeyModalOpen] = useState(false);
  const [deviceName, setDeviceName] = useState("");
  const [savingPasskey, setSavingPasskey] = useState(false);
  const [deletePasskeyId, setDeletePasskeyId] = useState<number | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);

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
    let active = true;
    apiFetch<any[]>("/api/auth/passkey")
      .then((list) => {
        if (active) setPasskeys(list);
      })
      .catch(() => {
        // Ignore if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      toast.error("Profile photo must be under 500 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setSavingAvatar(true);
      try {
        const res = await apiFetch<any>("/api/auth/avatar", {
          method: "PATCH",
          body: JSON.stringify({ avatarDataUrl: reader.result }),
        });
        setSession(res.token, res.user, res.clinic);
        toast.success("Profile photo updated.");
      } catch (err: any) {
        toast.error(err.message || "Failed to update profile photo.");
      } finally {
        setSavingAvatar(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = async () => {
    setSavingAvatar(true);
    try {
      const res = await apiFetch<any>("/api/auth/avatar", {
        method: "PATCH",
        body: JSON.stringify({ avatarDataUrl: "" }),
      });
      setSession(res.token, res.user, res.clinic);
      toast.success("Profile photo removed.");
    } catch (err: any) {
      toast.error(err.message || "Failed to remove profile photo.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setNameErr("Name is required.");
      return;
    }
    setSavingName(true);
    try {
      const res = await apiFetch<any>("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName: fullName.trim() }),
      });
      setSession(res.token, res.user, res.clinic);
      toast.success("Display name updated!");
      setNameModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to update name.");
    } finally {
      setSavingName(false);
    }
  };

  const handleRequestEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!newEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
      errs.newEmail = "Valid New Email is required.";
    }
    if (hasPassword && !emailCurrentPassword) {
      errs.currentPassword = "Current Password is required.";
    }
    setEmailErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingEmail(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/request-email-change", {
        method: "POST",
        body: JSON.stringify({
          newEmail: newEmail.trim().toLowerCase(),
          currentPassword: emailCurrentPassword,
        }),
      });
      setEmailStep("confirm");
      setEmailCode("");
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err.message || "Failed to send verification code.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleConfirmEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(emailCode.trim())) {
      setEmailErrs({ code: "6-digit Verification Code is required." });
      return;
    }
    setSavingEmail(true);
    try {
      const res = await apiFetch<any>("/api/auth/confirm-email-change", {
        method: "POST",
        body: JSON.stringify({ newEmail: newEmail.trim().toLowerCase(), code: emailCode.trim() }),
      });
      setSession(res.token, res.user, res.clinic);
      toast.success("Email address updated!");
      setEmailModalOpen(false);
      setEmailStep("request");
      setNewEmail("");
      setEmailCurrentPassword("");
      setEmailCode("");
    } catch (err: any) {
      toast.error(err.message || "Verification failed.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (hasPassword && !pwdCurrent) errs.current = "Current Password is required.";
    if (!pwdNew || pwdNew.length < 6) errs.new = "New Password must be at least 6 characters.";
    if (pwdConfirm !== pwdNew) errs.confirm = "Passwords do not match.";
    setPwdErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingPwd(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: pwdCurrent || "", newPassword: pwdNew }),
      });
      toast.success(res.message);
      setPwdModalOpen(false);
      setPwdCurrent("");
      setPwdNew("");
      setPwdConfirm("");
      await refreshMe();
    } catch (err: any) {
      toast.error(err.message || "Failed to update password.");
    } finally {
      setSavingPwd(false);
    }
  };

  const handleRegisterPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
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
          deviceName: deviceName.trim() || "Passkey",
          attestationResponse: attestation,
        }),
      });
      toast.success("Passkey registered!");
      setPasskeyModalOpen(false);
      setDeviceName("");
      loadPasskeys();
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        toast.info("Passkey registration was cancelled.");
      } else {
        toast.error(err.message || "Failed to register passkey.");
      }
    } finally {
      setSavingPasskey(false);
    }
  };

  const handleDeletePasskey = async () => {
    if (deletePasskeyId === null) return;
    try {
      await apiFetch(`/api/auth/passkey/${deletePasskeyId}`, { method: "DELETE" });
      toast.success("Passkey removed.");
      setDeletePasskeyId(null);
      loadPasskeys();
    } catch (err: any) {
      toast.error(err.message || "Failed to remove passkey.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Panel title="Account & Security">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {user?.avatarDataUrl ? (
                <img
                  src={user.avatarDataUrl}
                  alt={user.fullName}
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "1px solid var(--border-strong)",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: "50%",
                    background: "var(--accent-soft)",
                    color: "var(--accent)",
                    border: "1px solid var(--border-strong)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <User size={22} />
                </div>
              )}
              <div>
                <div style={{ fontWeight: 700 }}>Profile Photo</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>Personal photo shown in your account header.</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <label className="ui-btn ui-btn-secondary" style={{ cursor: savingAvatar ? "wait" : "pointer" }}>
                <Upload size={14} />
                <span>{user?.avatarDataUrl ? "Change Photo" : "Upload Photo"}</span>
                <input type="file" accept="image/*" hidden disabled={savingAvatar} onChange={handleUploadAvatar} />
              </label>
              {user?.avatarDataUrl && (
                <Button variant="danger-outline" loading={savingAvatar} onClick={handleRemoveAvatar}>
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div style={{ height: 1, background: "var(--border)" }} />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700 }}>Full Name</div>
              <div style={{ fontSize: 13.5, color: "var(--muted)" }}>{user?.fullName}</div>
            </div>
            <Button
              variant="secondary"
              icon={<User size={15} />}
              onClick={() => {
                setFullName(user?.fullName || "");
                setNameErr("");
                setNameModalOpen(true);
              }}
            >
              Edit Name
            </Button>
          </div>

          <div style={{ height: 1, background: "var(--border)" }} />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700 }}>Email Address</div>
              <div style={{ fontSize: 13.5, color: "var(--muted)" }}>{user?.email}</div>
            </div>
            <Button
              variant="secondary"
              icon={<Mail size={15} />}
              onClick={() => {
                setEmailStep("request");
                setNewEmail("");
                setEmailCurrentPassword("");
                setEmailCode("");
                setEmailErrs({});
                setEmailModalOpen(true);
              }}
            >
              Change Email
            </Button>
          </div>

          <div style={{ height: 1, background: "var(--border)" }} />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                <span>Password</span>
                {!hasPassword && <Badge tone="amber">Not set (Google / Passkey only)</Badge>}
              </div>
              <div style={{ fontSize: 13.5, color: "var(--muted)" }}>
                {hasPassword
                  ? "Use a strong unique password for your clinic account."
                  : "Optionally set a password to sign in with email & password too."}
              </div>
            </div>
            <Button
              variant="secondary"
              icon={<Lock size={15} />}
              onClick={() => {
                setPwdCurrent("");
                setPwdNew("");
                setPwdConfirm("");
                setPwdErrs({});
                setPwdModalOpen(true);
              }}
            >
              {hasPassword ? "Change Password" : "Create Password"}
            </Button>
          </div>
        </div>
      </Panel>

      <Panel
        title={
          <>
            <KeyRound size={16} color="var(--accent)" />
            <span>Passkeys (Touch ID / Face ID / Windows Hello)</span>
          </>
        }
        extra={
          webAuthnSupported && (
            <Button
              size="sm"
              icon={<Plus size={14} />}
              onClick={() => {
                setDeviceName("");
                setPasskeyModalOpen(true);
              }}
            >
              Add Passkey
            </Button>
          )
        }
      >
        {!webAuthnSupported ? (
          <div style={{ color: "var(--muted)", fontSize: 13.5 }}>
            Your current browser does not support passkeys.
          </div>
        ) : passkeys.length === 0 ? (
          <div style={{ color: "var(--muted)", fontSize: 13.5 }}>
            No passkeys registered yet. Add a passkey for one-tap biometric sign-in.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {passkeys.map((pk) => (
              <div
                key={pk.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "10px 14px",
                  border: "1px solid var(--border)",
                  borderRadius: 6,
                  background: "var(--bg-subtle)",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{pk.deviceName || "Passkey"}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    Added {dayjs(pk.createdAt).format("DD MMM YYYY")}
                    {pk.lastUsedAt ? ` · Last used ${dayjs(pk.lastUsedAt).format("DD MMM YYYY")}` : ""}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="danger-outline"
                  icon={<Trash2 size={14} />}
                  onClick={() => setDeletePasskeyId(pk.id)}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Edit Name Modal */}
      <Modal open={nameModalOpen} onClose={() => setNameModalOpen(false)} title="Edit Name" width={420}>
        <form onSubmit={handleUpdateName} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <FloatingInput
            label="Name"
            required
            prefix={<User size={15} />}
            value={fullName}
            onValueChange={(v) => {
              setFullName(v);
              setNameErr("");
            }}
            error={nameErr}
          />
          <Button type="submit" block loading={savingName}>
            Save Name
          </Button>
        </form>
      </Modal>

      {/* Change Email Modal */}
      <Modal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        title={emailStep === "request" ? "Change Email Address" : "Verify New Email"}
        width={440}
      >
        {emailStep === "request" ? (
          <form onSubmit={handleRequestEmailChange} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <FloatingInput
              label="New Email"
              type="email"
              required
              prefix={<Mail size={15} />}
              value={newEmail}
              onValueChange={(v) => {
                setNewEmail(v);
                setEmailErrs((p) => ({ ...p, newEmail: "" }));
              }}
              error={emailErrs.newEmail}
            />
            {hasPassword && (
              <FloatingPassword
                label="Current Password"
                required
                prefix={<Lock size={15} />}
                value={emailCurrentPassword}
                onValueChange={(v) => {
                  setEmailCurrentPassword(v);
                  setEmailErrs((p) => ({ ...p, currentPassword: "" }));
                }}
                error={emailErrs.currentPassword}
              />
            )}
            <Button type="submit" block loading={savingEmail}>
              Send Verification Code
            </Button>
          </form>
        ) : (
          <form onSubmit={handleConfirmEmailChange} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 13.5, color: "var(--muted)" }}>
              Enter the 6-digit code sent to <strong>{newEmail}</strong>.
            </div>
            <FloatingInput
              label="Verification Code"
              required
              maxLength={6}
              value={emailCode}
              onValueChange={(v) => {
                setEmailCode(v);
                setEmailErrs((p) => ({ ...p, code: "" }));
              }}
              error={emailErrs.code}
            />
            <div style={{ display: "flex", gap: 10 }}>
              <Button variant="secondary" type="button" onClick={() => setEmailStep("request")}>
                Back
              </Button>
              <Button type="submit" block loading={savingEmail}>
                Confirm Email
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Change Password Modal */}
      <Modal
        open={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        title={hasPassword ? "Change Password" : "Create Password"}
        width={440}
      >
        <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {hasPassword && (
            <FloatingPassword
              label="Current Password"
              required
              prefix={<Lock size={15} />}
              value={pwdCurrent}
              onValueChange={(v) => {
                setPwdCurrent(v);
                setPwdErrs((p) => ({ ...p, current: "" }));
              }}
              error={pwdErrs.current}
            />
          )}
          <FloatingPassword
            label="New Password"
            required
            prefix={<Lock size={15} />}
            value={pwdNew}
            onValueChange={(v) => {
              setPwdNew(v);
              setPwdErrs((p) => ({ ...p, new: "" }));
            }}
            error={pwdErrs.new}
          />
          <FloatingPassword
            label="Confirm New Password"
            required
            prefix={<Lock size={15} />}
            value={pwdConfirm}
            onValueChange={(v) => {
              setPwdConfirm(v);
              setPwdErrs((p) => ({ ...p, confirm: "" }));
            }}
            error={pwdErrs.confirm}
          />
          <Button type="submit" block loading={savingPwd}>
            {hasPassword ? "Update Password" : "Set Password"}
          </Button>
        </form>
      </Modal>

      {/* Register Passkey Modal */}
      <Modal open={passkeyModalOpen} onClose={() => setPasskeyModalOpen(false)} title="Add a Passkey" width={420}>
        <form onSubmit={handleRegisterPasskey} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 13.5, color: "var(--muted)" }}>
            Name this device so you can recognize it later (e.g., MacBook Touch ID, iPhone).
          </div>
          <FloatingInput
            label="Device Name"
            prefix={<KeyRound size={15} />}
            placeholder="e.g. Clinic Reception Mac"
            value={deviceName}
            onValueChange={setDeviceName}
          />
          <Button type="submit" block loading={savingPasskey}>
            Continue with Device Biometrics
          </Button>
        </form>
      </Modal>

      <ConfirmModal
        open={deletePasskeyId !== null}
        title="Remove Passkey?"
        description="You will no longer be able to sign in with this passkey on that device."
        confirmText="Remove"
        onConfirm={handleDeletePasskey}
        onCancel={() => setDeletePasskeyId(null)}
      />
    </div>
  );
}
