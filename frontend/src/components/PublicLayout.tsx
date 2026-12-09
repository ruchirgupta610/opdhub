import { useState } from "react";
import { Layout, Button, Space, Drawer, Grid } from "antd";
import { MedicineBoxOutlined, SunOutlined, MoonOutlined, MenuOutlined, ArrowRightOutlined } from "@ant-design/icons";
import { useNavigate, useLocation } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import AppFooter from "./AppFooter";

const { Header, Content } = Layout;
const { useBreakpoint } = Grid;

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navLinks = [
    { path: "/", label: "Home" },
    { path: "/about", label: "About" },
    { path: "/contact", label: "Contact" },
  ];

  return (
    <Layout style={{ minHeight: "100vh", background: "var(--color-bg)" }}>
      <Header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 100,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: isMobile ? "0 16px" : "0 32px",
          background: "var(--color-header-bg)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--color-border)",
          height: 64,
        }}
      >
        <Space
          size={10}
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/")}
        >
          {isMobile && (
            <Button
              type="text"
              icon={<MenuOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                setDrawerOpen(true);
              }}
              aria-label="Open menu"
            />
          )}
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 2,
              background: "var(--color-accent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontSize: 17,
            }}
          >
            <MedicineBoxOutlined />
          </div>
          <span style={{ fontWeight: 800, fontSize: 18, letterSpacing: -0.4, color: "var(--color-ink)" }}>
            OPDHub
          </span>
        </Space>

        {!isMobile && (
          <Space size={8}>
            {navLinks.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Button
                  key={item.path}
                  type={active ? "primary" : "text"}
                  ghost={active}
                  onClick={() => navigate(item.path)}
                  style={{ fontWeight: active ? 700 : 500 }}
                >
                  {item.label}
                </Button>
              );
            })}
          </Space>
        )}

        <Space size={8}>
          <Button
            size="small"
            icon={isDark ? <SunOutlined /> : <MoonOutlined />}
            onClick={toggleTheme}
            aria-label="Toggle theme"
          />
          {!isMobile && (
            <Button onClick={() => navigate("/login")}>Sign In</Button>
          )}
          <Button
            type="primary"
            icon={<ArrowRightOutlined />}
            iconPosition="end"
            onClick={() => navigate("/login?mode=signup")}
          >
            {isMobile ? "Start Trial" : "Start Free Trial"}
          </Button>
        </Space>
      </Header>

      <Drawer
        title="OPDHub"
        placement="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={250}
      >
        <Space direction="vertical" style={{ width: "100%" }} size={8}>
          {navLinks.map((item) => (
            <Button
              key={item.path}
              type={location.pathname === item.path ? "primary" : "text"}
              block
              style={{ justifyContent: "flex-start" }}
              onClick={() => {
                navigate(item.path);
                setDrawerOpen(false);
              }}
            >
              {item.label}
            </Button>
          ))}
          <Button
            block
            onClick={() => {
              navigate("/login");
              setDrawerOpen(false);
            }}
          >
            Sign In
          </Button>
        </Space>
      </Drawer>

      <Content style={{ flex: 1 }}>{children}</Content>

      <AppFooter />
    </Layout>
  );
}
