import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { Layout, Button, Space, Tag, Spin } from "antd";
import {
  MedicineBoxOutlined, TeamOutlined, FileTextOutlined,
  SettingOutlined, CrownOutlined, LogoutOutlined, SafetyCertificateOutlined
} from "@ant-design/icons";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import AdminPage from "./pages/AdminPage";
import OpdDeskPage from "./pages/OpdDeskPage";
import PatientsPage from "./pages/PatientsPage";
import BillsPage from "./pages/BillsPage";
import SettingsPage from "./pages/SettingsPage";
import BillingPage from "./pages/BillingPage";

const { Header, Content, Footer } = Layout;

function Shell() {
  const { user, clinic, loading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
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
      style={{ color: location.pathname === path ? "#4096ff" : "#fff", fontWeight: 500 }}
      icon={icon}
    >
      {label}
    </Button>
  );

  return (
    <Layout style={{ minHeight: "100vh", background: "#f0f2f5" }}>
      <Header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#001529", padding: "0 24px" }}>
        <Space size="large">
          <span style={{ color: "#fff", fontSize: 19, fontWeight: 700 }}>OPDHub</span>
          {isSuperadmin ? (
            navBtn("/admin", "Superadmin", <SafetyCertificateOutlined />)
          ) : (
            <Space>
              {navBtn("/opd", "OPD Desk", <MedicineBoxOutlined />)}
              {navBtn("/patients", "Patients & Dues", <TeamOutlined />)}
              {navBtn("/bills", "All Bills", <FileTextOutlined />)}
              {navBtn("/settings", "Settings", <SettingOutlined />)}
              {navBtn("/billing", "Subscription", <CrownOutlined />)}
            </Space>
          )}
        </Space>

        <Space>
          {clinic && (
            <Tag color={clinic.isExpired ? "red" : clinic.status === "trialing" ? "blue" : "green"}>
              {clinic.name} • {clinic.status.toUpperCase()} ({clinic.daysLeft}d left)
            </Tag>
          )}
          <Tag color="geekblue">{user.fullName} ({user.role})</Tag>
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

      <Footer style={{ textAlign: "center", background: "transparent", color: "#888" }}>
        OPDHub SaaS • Multi-Tenant OPD &amp; Billing Platform
      </Footer>
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AuthProvider>
  );
}
