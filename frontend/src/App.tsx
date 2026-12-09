import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { Layout, Button, Space, Tag, Spin, ConfigProvider, theme, Dropdown, Tooltip, Avatar, Drawer, Grid, Alert } from "antd";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import {
  MedicineBoxOutlined, TeamOutlined, FileTextOutlined,
  SettingOutlined, CrownOutlined, LogoutOutlined, SafetyCertificateOutlined,
  SunOutlined, MoonOutlined, UserOutlined, MenuOutlined, KeyOutlined
} from "@ant-design/icons";
import { apiFetch } from "./api/client";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import AppFooter from "./components/AppFooter";
import LoginPage from "./pages/LoginPage";
import AdminPage from "./pages/AdminPage";
import OpdDeskPage from "./pages/OpdDeskPage";
import PatientsPage from "./pages/PatientsPage";
import BillsPage from "./pages/BillsPage";
import SettingsPage from "./pages/SettingsPage";
import BillingPage from "./pages/BillingPage";
import LandingPage from "./pages/LandingPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import { TermsPage, PrivacyPage, RefundPolicyPage, SitemapPage } from "./pages/LegalPages";

const { Header, Content } = Layout;
const { useBreakpoint } = Grid;

function Shell() {
  const { user, clinic, loading, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showPasskeyPrompt, setShowPasskeyPrompt] = useState(false);

  useEffect(() => {
    if (!user || !browserSupportsWebAuthn()) {
      setShowPasskeyPrompt(false);
      return;
    }
    const dismissedKey = `opdhub_passkey_dismissed_${user.id}`;
    if (localStorage.getItem(dismissedKey) === "1") {
      setShowPasskeyPrompt(false);
      return;
    }
    apiFetch<any[]>("/api/auth/passkey")
      .then((list) => setShowPasskeyPrompt(list.length === 0))
      .catch(() => setShowPasskeyPrompt(false));
  }, [user?.id, location.pathname]);

  if (loading) {
    return (
      <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--color-bg)" }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/refund-policy" element={<RefundPolicyPage />} />
        <Route path="/sitemap.html" element={<SitemapPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  const isSuperadmin = user.role === "superadmin";
  const isClinicExpired = !isSuperadmin && Boolean(clinic?.isExpired);

  const navItems = isSuperadmin
    ? [{ path: "/admin", label: "Superadmin", icon: <SafetyCertificateOutlined /> }]
    : isClinicExpired
    ? [{ path: "/billing", label: "Renew Subscription", icon: <CrownOutlined /> }]
    : [
        { path: "/opd", label: "OPD Desk", icon: <MedicineBoxOutlined /> },
        { path: "/patients", label: "Patients & Dues", icon: <TeamOutlined /> },
        { path: "/bills", label: "All Bills", icon: <FileTextOutlined /> },
      ];

  const mobileNavItems = isSuperadmin
    ? navItems
    : isClinicExpired
    ? [{ path: "/billing", label: "Subscription", icon: <CrownOutlined /> }]
    : [
        ...navItems,
        { path: "/settings", label: "Settings", icon: <SettingOutlined /> },
        { path: "/billing", label: "Subscription", icon: <CrownOutlined /> },
      ];

  const navBtn = (path: string, label: string, icon: React.ReactNode) => {
    const active = location.pathname === path;
    return (
      <Button
        key={path}
        type={active ? "primary" : "text"}
        ghost={active}
        onClick={() => navigate(path)}
        style={{
          fontWeight: active ? 600 : 500,
          borderColor: "transparent",
          background: active ? (isDark ? "rgba(59,130,246,0.16)" : "rgba(37,99,235,0.08)") : "transparent",
          color: active ? "var(--color-accent)" : "var(--color-muted)",
        }}
        icon={icon}
      >
        {label}
      </Button>
    );
  };

  const clinicHeaderLabel = clinic
    ? `${clinic.name}${clinic.branchName ? ` (${clinic.branchName})` : ""}`
    : "OPDHub Platform";

  return (
    <Layout style={{ minHeight: "100vh", background: "var(--color-bg)" }}>
      <Header
        className="no-print"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          background: "var(--color-header-bg)",
          backdropFilter: "blur(8px)",
          borderBottom: "1px solid var(--color-border)",
          padding: isMobile ? "0 14px" : "0 24px",
          height: 62,
          lineHeight: "normal",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          {isMobile && (
            <Button
              type="text"
              icon={<MenuOutlined />}
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            />
          )}
          <Space size={8} style={{ flexShrink: 0, cursor: "pointer" }} onClick={() => navigate(isSuperadmin ? "/admin" : "/opd")}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 2,
                background: "var(--color-accent)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 16,
              }}
            >
              <MedicineBoxOutlined />
            </div>
            <span style={{ color: "var(--color-ink)", fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>
              OPDHub
            </span>
          </Space>

          {!isMobile && (
            <div style={{ display: "flex", alignItems: "center", gap: 2, minWidth: 0 }}>
              {navItems.map((item) => navBtn(item.path, item.label, item.icon))}
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          {clinic && (
            <Tooltip title="Manage subscription">
              <Tag
                color={clinic.isExpired ? "error" : clinic.status === "trialing" ? "processing" : "success"}
                style={{
                  cursor: "pointer",
                  marginInlineEnd: 0,
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  height: 24,
                }}
                onClick={() => navigate("/billing")}
              >
                {clinic.status.toUpperCase()} · {clinic.daysLeft}d
              </Tag>
            </Tooltip>
          )}

          {!isMobile && (
            <div
              onClick={() => navigate(isSuperadmin ? "/admin" : "/settings")}
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                textAlign: "right",
                lineHeight: 1.3,
                cursor: "pointer",
                maxWidth: "min(420px, 34vw)",
                minWidth: 0,
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "var(--color-ink)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {clinicHeaderLabel}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--color-muted)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {user.fullName}
              </div>
            </div>
          )}

          <Dropdown
            trigger={["click"]}
            placement="bottomRight"
            menu={{
              items: [
                ...(!isSuperadmin
                  ? [
                      {
                        key: "subscription",
                        icon: <CrownOutlined />,
                        label: "Subscription",
                        onClick: () => navigate("/billing"),
                      },
                      {
                        key: "settings",
                        icon: <SettingOutlined />,
                        label: "Settings",
                        onClick: () => navigate("/settings"),
                      },
                      { type: "divider" as const },
                    ]
                  : []),
                {
                  key: "logout",
                  icon: <LogoutOutlined />,
                  label: "Logout",
                  danger: true,
                  onClick: logout,
                },
              ],
            }}
          >
            <Avatar
              size={34}
              src={clinic?.logoDataUrl || undefined}
              icon={!clinic?.logoDataUrl ? (clinic ? <MedicineBoxOutlined /> : <UserOutlined />) : undefined}
              style={{
                cursor: "pointer",
                backgroundColor: clinic?.logoDataUrl ? "#ffffff" : "var(--color-accent)",
                border: "1px solid var(--color-border)",
                objectFit: "contain",
              }}
            />
          </Dropdown>

          <Button
            size="small"
            icon={isDark ? <SunOutlined /> : <MoonOutlined />}
            onClick={toggleTheme}
            aria-label="Toggle dark/light mode"
          />
        </div>
      </Header>

      <Drawer
        title="OPDHub Navigation"
        placement="left"
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        width={260}
      >
        <Space direction="vertical" style={{ width: "100%" }} size={6}>
          {mobileNavItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Button
                key={item.path}
                type={active ? "primary" : "text"}
                block
                icon={item.icon}
                style={{ justifyContent: "flex-start", fontWeight: active ? 600 : 500 }}
                onClick={() => {
                  navigate(item.path);
                  setMobileNavOpen(false);
                }}
              >
                {item.label}
              </Button>
            );
          })}
        </Space>
      </Drawer>

      <Content style={{ padding: isMobile ? "8px 12px 24px" : "8px 28px 32px", flex: 1 }}>
        {showPasskeyPrompt && !isClinicExpired && (
          <div style={{ maxWidth: 1200, margin: "12px auto 0" }}>
            <Alert
              type="info"
              showIcon
              icon={<KeyOutlined />}
              closable
              onClose={() => {
                if (user) localStorage.setItem(`opdhub_passkey_dismissed_${user.id}`, "1");
                setShowPasskeyPrompt(false);
              }}
              message="Enable a Passkey (Face ID / Touch ID / Windows Hello) for faster, phishing-resistant sign-in."
              action={
                <Button
                  size="small"
                  type="primary"
                  onClick={() => navigate(isSuperadmin ? "/admin" : "/settings?section=security")}
                >
                  Set up Passkey
                </Button>
              }
            />
          </div>
        )}
        <Routes>
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/sitemap.html" element={<SitemapPage />} />
          {isSuperadmin ? (
            <>
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </>
          ) : isClinicExpired ? (
            <>
              <Route path="/billing" element={<BillingPage />} />
              <Route path="*" element={<Navigate to="/billing" replace />} />
            </>
          ) : (
            <>
              <Route path="/opd" element={<OpdDeskPage />} />
              <Route path="/patients" element={<PatientsPage />} />
              <Route path="/bills" element={<BillsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="*" element={<Navigate to="/opd" replace />} />
            </>
          )}
        </Routes>
      </Content>

      <AppFooter />
    </Layout>
  );
}

function ThemedApp() {
  const { isDark } = useTheme();

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: isDark ? "#3b82f6" : "#2563eb",
          fontFamily: '"Google Sans Flex", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          fontSize: 14,
          fontSizeLG: 14,
          borderRadius: 2,
          borderRadiusLG: 2,
          borderRadiusSM: 2,
          colorBgLayout: isDark ? "#0b0f19" : "#ffffff",
          colorBgContainer: isDark ? "#111827" : "#ffffff",
          colorBorder: isDark ? "#1e293b" : "#e2e8f0",
        },
      }}
    >
      <AuthProvider>
        <BrowserRouter>
          <Shell />
        </BrowserRouter>
      </AuthProvider>
    </ConfigProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  );
}
