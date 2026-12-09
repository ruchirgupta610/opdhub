import { useState } from "react";
import { Layout, Button, Space, Drawer, Grid } from "antd";
import { MedicineBoxOutlined, SunOutlined, MoonOutlined, MenuOutlined } from "@ant-design/icons";
import { useNavigate, useLocation } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { ArrowRightIcon } from "./ArrowIcons";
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

  const isSignInActive = location.pathname === "/login" && !location.search.includes("mode=signup");

  return (
    <Layout style={{ minHeight: "100vh", background: "var(--color-bg)" }}>
      <Header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 100,
          padding: isMobile ? "0 16px" : "0 24px",
          background: "var(--color-header-bg)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--color-border)",
          height: 64,
          display: "flex",
          alignItems: "center",
        }}
      >
        <div
          style={{
            maxWidth: 1140,
            margin: "0 auto",
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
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
            {!isMobile && (
              <Button
                type={isSignInActive ? "primary" : "default"}
                ghost={isSignInActive}
                onClick={() => navigate("/login")}
                style={{ fontWeight: isSignInActive ? 700 : 500 }}
              >
                Sign In
              </Button>
            )}
            <Button
              type="primary"
              className="btn-arrow"
              onClick={() => navigate("/login?mode=signup")}
            >
              <span>{isMobile ? "Start Trial" : "Start Free Trial"}</span>
              <ArrowRightIcon />
            </Button>
            <Button
              size="small"
              icon={isDark ? <SunOutlined /> : <MoonOutlined />}
              onClick={toggleTheme}
              aria-label="Toggle theme"
            />
          </Space>
        </div>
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
