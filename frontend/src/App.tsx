import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { Layout, Button, Space, Tag, Spin, ConfigProvider, theme, Dropdown, Tooltip } from "antd";
import {
  MedicineBoxOutlined, TeamOutlined, FileTextOutlined,
  SettingOutlined, CrownOutlined, LogoutOutlined, SafetyCertificateOutlined,
  SunOutlined, MoonOutlined, UserOutlined, DownOutlined
} from "@ant-design/icons";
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

const { Header, Content } = Layout;

function Shell() {
  const { user, clinic, loading, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--color-bg)" }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const isSuperadmin = user.role === "superadmin";

  const navBtn = (path: string, label: string, icon: React.ReactNode) => {
    const active = location.pathname === path;
    return (
      <Button
        type={active ? "primary" : "text"}
        ghost={active}
        onClick={() => navigate(path)}
        style={{
          fontWeight: active ? 600 : 500,
          borderColor: active ? "transparent" : "transparent",
          background: active ? (isDark ? "rgba(59,130,246,0.16)" : "rgba(37,99,235,0.08)") : "transparent",
          color: active ? "var(--color-accent)" : "var(--color-muted)",
        }}
        icon={icon}
      >
        {label}
      </Button>
    );
  };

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
          padding: "0 20px",
          height: 62,
          lineHeight: "normal",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, minWidth: 0, overflow: "hidden" }}>
          <Space size={8} style={{ flexShrink: 0, cursor: "pointer" }} onClick={() => navigate(isSuperadmin ? "/admin" : "/opd")}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: "var(--color-accent)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 14,
              }}
            >
              O
            </div>
            <span style={{ color: "var(--color-ink)", fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>
              OPDHub
            </span>
          </Space>

          {isSuperadmin ? (
            navBtn("/admin", "Superadmin", <SafetyCertificateOutlined />)
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 2, overflowX: "auto", minWidth: 0 }}>
              {navBtn("/opd", "OPD Desk", <MedicineBoxOutlined />)}
              {navBtn("/patients", "Patients & Dues", <TeamOutlined />)}
              {navBtn("/bills", "All Bills", <FileTextOutlined />)}
              {navBtn("/settings", "Settings", <SettingOutlined />)}
              {navBtn("/billing", "Subscription", <CrownOutlined />)}
            </div>
          )}
        </div>

        <Space size={8} style={{ flexShrink: 0 }}>
          {clinic && (
            <Tooltip title={`${clinic.name} — Click to manage subscription`}>
              <Tag
                color={clinic.isExpired ? "error" : clinic.status === "trialing" ? "processing" : "success"}
                style={{ cursor: "pointer", marginInlineEnd: 0 }}
                onClick={() => navigate("/billing")}
              >
                {clinic.status.toUpperCase()} · {clinic.daysLeft}d
              </Tag>
            </Tooltip>
          )}
          <Dropdown
            trigger={["click"]}
            menu={{
              items: [
                ...(clinic
                  ? [
                      {
                        key: "clinic",
                        label: (
                          <div style={{ maxWidth: 240 }}>
                            <div style={{ fontWeight: 700, whiteSpace: "normal" }}>{clinic.name}</div>
                            <div style={{ fontSize: 12, color: "var(--color-muted)" }}>{clinic.branchName}</div>
                          </div>
                        ),
                        disabled: true,
                      },
                      { type: "divider" as const },
                    ]
                  : []),
                {
                  key: "user",
                  label: (
                    <div>
                      <div style={{ fontWeight: 600 }}>{user.fullName}</div>
                      <div style={{ fontSize: 12, color: "var(--color-muted)" }}>
                        {user.email} ({user.role})
                      </div>
                    </div>
                  ),
                  disabled: true,
                },
                { type: "divider" as const },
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
            <Button size="small" icon={<UserOutlined />}>
              <span
                style={{
                  maxWidth: 130,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  display: "inline-block",
                  verticalAlign: "bottom",
                }}
              >
                {user.fullName}
              </span>
              <DownOutlined style={{ fontSize: 10 }} />
            </Button>
          </Dropdown>
          <Button
            size="small"
            icon={isDark ? <SunOutlined /> : <MoonOutlined />}
            onClick={toggleTheme}
            aria-label="Toggle dark/light mode"
          />
        </Space>
      </Header>

      <Content style={{ padding: "8px 28px 32px", flex: 1 }}>
        <Routes>
          {isSuperadmin ? (
            <>
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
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
          borderRadius: 10,
          borderRadiusLG: 14,
          colorBgLayout: isDark ? "#070b14" : "#f8fafc",
          colorBgContainer: isDark ? "#0f172a" : "#ffffff",
          colorBorder: isDark ? "rgba(148, 163, 184, 0.16)" : "#e2e8f0",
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
