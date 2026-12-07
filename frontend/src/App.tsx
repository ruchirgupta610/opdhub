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

  const navBtn = (path: string, label: string, icon: React.ReactNode) => (
    <Button
      type="text"
      onClick={() => navigate(path)}
      style={{
        color: location.pathname === path ? "#4096ff" : "#ffffff",
        fontWeight: 500,
      }}
      icon={icon}
    >
      {label}
    </Button>
  );

  return (
    <Layout style={{ minHeight: "100vh", background: "var(--color-bg)" }}>
      <Header
        className="no-print"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#001529",
          padding: "0 24px",
          height: 60,
          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        }}
      >
        <Space size="large">
          <span style={{ color: "#ffffff", fontSize: 19, fontWeight: 700, letterSpacing: 0.4 }}>
            OPDHub
          </span>
          {isSuperadmin ? (
            navBtn("/admin", "Superadmin", <SafetyCertificateOutlined />)
          ) : (
            <Space size="small">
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
          <Tag color="geekblue">{user.fullName} ({user.role})</Tag>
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
          borderRadius: 8,
          colorBgLayout: isDark ? "#0d1117" : "#f0f2f5",
          colorBgContainer: isDark ? "#161b22" : "#ffffff",
          colorBorder: isDark ? "#30363d" : "#e2e8f0",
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
