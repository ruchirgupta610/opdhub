import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, Moon, Sun, BriefcaseMedical, X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { AppFooter } from "./AppFooter";
import { ArrowRightIcon } from "./ArrowIcons";
import { Button } from "./ui/Primitives";

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (user) {
    return <>{children}</>;
  }

  const isLoginRoute = location.pathname === "/login";
  const isSignupMode = isLoginRoute && new URLSearchParams(location.search).get("mode") === "signup";
  const isSigninMode = isLoginRoute && !isSignupMode;

  const navLinks = [
    { to: "/", label: "Home", hash: "" as string | null },
    { to: "/#features", label: "Features", hash: "#features" as string | null },
    { to: "/#pricing", label: "Pricing", hash: "#pricing" as string | null },
    { to: "/#faqs", label: "FAQs", hash: "#faqs" as string | null },
    { to: "/support", label: "Support", hash: null as string | null },
  ];

  const isActive = (item: (typeof navLinks)[number]) => {
    if (item.hash === null) return location.pathname === item.to;
    return location.pathname === "/" && location.hash === item.hash;
  };

  const handleNavClick = (item: (typeof navLinks)[number], e?: React.MouseEvent) => {
    setMobileMenuOpen(false);
    if (item.hash !== null && location.pathname === "/") {
      e?.preventDefault();
      if (location.hash === item.hash) {
        if (item.hash) {
          document.getElementById(item.hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      } else {
        navigate(item.to);
      }
      return;
    }
    if (e) e.preventDefault();
    navigate(item.to);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          height: 64,
          background: "var(--header-bg)",
          backdropFilter: "blur(10px)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
        }}
      >
        <div
          className="ui-container"
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              className="opd-mobile-only"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              style={{
                background: "transparent",
                border: "none",
                color: "var(--ink)",
                padding: 6,
                cursor: "pointer",
                display: "none",
                alignItems: "center",
              }}
            >
              <Menu size={20} />
            </button>

            <Link
              to="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                color: "var(--ink)",
                textDecoration: "none",
              }}
            >
              <span
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 7,
                  background: "var(--accent)",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <BriefcaseMedical size={18} />
              </span>
              <span style={{ fontWeight: 800, fontSize: 17, letterSpacing: "-0.3px" }}>OPDHub</span>
            </Link>
          </div>

          <nav className="opd-desktop-nav" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {navLinks.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={(e) => handleNavClick(item, e)}
                  style={{
                    padding: "7px 13px",
                    borderRadius: 6,
                    fontSize: 13.5,
                    fontWeight: active ? 600 : 500,
                    color: active ? "var(--accent)" : "var(--muted)",
                    background: active ? "var(--accent-soft)" : "transparent",
                    border: active ? "1px solid rgba(37, 99, 235, 0.25)" : "1px solid transparent",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="opd-desktop-only">
              <Button
                variant={isSigninMode ? "secondary" : "ghost"}
                onClick={() => navigate("/login")}
                style={
                  isSigninMode
                    ? { borderColor: "var(--accent)", color: "var(--accent)", background: "var(--accent-soft)" }
                    : undefined
                }
              >
                Sign In
              </Button>
            </span>

            <Button
              variant="primary"
              onClick={() => navigate("/login?mode=signup")}
              style={isSignupMode ? { boxShadow: "0 0 0 2px var(--accent-soft)" } : undefined}
            >
              <span>Start Trial</span>
              <ArrowRightIcon size={13} />
            </Button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              style={{
                width: 38,
                height: 38,
                borderRadius: 6,
                border: "1px solid var(--border-strong)",
                background: "var(--surface)",
                color: "var(--ink)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="ui-drawer-backdrop" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="ui-drawer"
            style={{ maxWidth: 280, marginRight: "auto", marginLeft: 0, borderLeft: "none", borderRight: "1px solid var(--border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ui-modal-header">
              <span className="ui-modal-title">OPDHub</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                style={{ background: "transparent", border: "none", color: "var(--muted)", cursor: "pointer", padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
              {navLinks.map((item) => {
                const active = isActive(item);
                return (
                  <Button
                    key={item.to}
                    variant={active ? "secondary" : "ghost"}
                    block
                    style={{
                      justifyContent: "flex-start",
                      borderColor: active ? "var(--accent)" : undefined,
                      color: active ? "var(--accent)" : undefined,
                    }}
                    onClick={() => handleNavClick(item)}
                  >
                    {item.label}
                  </Button>
                );
              })}
              <div style={{ height: 1, background: "var(--border)", margin: "6px 0" }} />
              <Button
                variant="secondary"
                block
                onClick={() => {
                  navigate("/login");
                  setMobileMenuOpen(false);
                }}
              >
                Sign In
              </Button>
              <Button
                variant="primary"
                block
                onClick={() => {
                  navigate("/login?mode=signup");
                  setMobileMenuOpen(false);
                }}
              >
                Start 14-Day Free Trial
              </Button>
            </div>
          </div>
        </div>
      )}

      <main style={{ flex: 1 }}>{children}</main>
      <AppFooter />

      <style>{`
        @media (max-width: 767px) {
          .opd-desktop-nav, .opd-desktop-only {
            display: none !important;
          }
          .opd-mobile-only {
            display: inline-flex !important;
          }
        }
      `}</style>
    </div>
  );
};

export default PublicLayout;
