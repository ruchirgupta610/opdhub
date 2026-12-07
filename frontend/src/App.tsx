import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { Layout, Button, Space, Tag, Spin, ConfigProvider, theme } from "antd";
import {
  MedicineBoxOutlined, TeamOutlined, FileTextOutlined,
  SettingOutlined, CrownOutlined, LogoutOutlined, SafetyCertificateOutlined,
  SunOutlined, MoonOutlined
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
          background: "var(--color-header-bg)",
          backdropFilter: "blur(8px)",
          borderBottom: "1px solid var(--color-border)",
          padding: "0 28px",
          height: 62,
          lineHeight: "normal",
        }}
      >
        <Space size="large">
          <Space size={8}>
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
            <Space size={4}>
              {navBtn("/opd", "OPD Desk", <MedicineBoxOutlined />)}
              {navBtn("/patients", "Patients & Dues", <TeamOutlined />)}
              {navBtn("/bills", "All Bills", <FileTextOutlined />)}
              {navBtn("/settings", "Settings", <SettingOutlined />)}
              {navBtn("/billing", "Subscription", <CrownOutlined />)}
            </Space>
          )}
        </Space>

        <Space size="small">
          {clinic && (
            <Tag color={clinic.isExpired ? "error" : clinic.status === "trialing" ? "processing" : "success"}>
              {clinic.name} • {clinic.status.toUpperCase()} ({clinic.daysLeft}d left)
            </Tag>
          )}
          <Tag>{user.fullName} ({user.role})</Tag>
          <Button
            size="small"
            icon={isDark ? <SunOutlined /> : <MoonOutlined />}
            onClick={toggleTheme}
            aria-label="Toggle dark/light mode"
          />
          <Button size="small" icon={<LogoutOutlined />} onClick={logout}>
            Logout
          </Button>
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
