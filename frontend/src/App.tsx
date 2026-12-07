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
        type="text"
        onClick={() => navigate(path)}
        style={{
          color: active ? "var(--color-accent)" : "var(--color-ink)",
          fontWeight: active ? 700 : 500,
          borderBottom: active ? "2px solid var(--color-accent)" : "2px solid transparent",
          height: 56,
          padding: "0 10px",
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
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "var(--color-header-bg)",
          borderBottom: "1px solid var(--color-border)",
          padding: "0 24px",
          height: 58,
          lineHeight: "normal",
        }}
      >
        <Space size="large">
          <span
            style={{
              color: "var(--color-ink)",
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.02em",
            }}
          >
            OPD<span style={{ color: "var(--color-accent)" }}>Hub</span>
          </span>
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
            <Tag color={clinic.isExpired ? "red" : clinic.status === "trialing" ? "blue" : "green"}>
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

      <Content style={{ padding: "0 24px", flex: 1 }}>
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
          colorPrimary: "#1677ff",
          fontSize: 14,
          fontSizeLG: 14,
          borderRadius: 0,
          borderRadiusLG: 0,
          borderRadiusSM: 0,
          borderRadiusXS: 0,
          colorBgLayout: isDark ? "#000000" : "#ffffff",
          colorBgContainer: isDark ? "#0a0a0a" : "#ffffff",
          colorBorder: isDark ? "#222222" : "#e5e2dc",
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
