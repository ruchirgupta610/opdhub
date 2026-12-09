import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import {
  BriefcaseMedical,
  Crown,
  FileText,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  User,
  Users,
  X,
} from "lucide-react";
import { apiFetch } from "./api/client";
import { formatClinicStatus } from "./utils/formatStatus";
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
import { Alert, Badge, Button } from "./components/ui/Primitives";
import { ToastViewport } from "./components/ui/Toast";

function Shell() {
  const { user, clinic, loading, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showPasskeyPrompt, setShowPasskeyPrompt] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    if (!user || !browserSupportsWebAuthn()) {
      setShowPasskeyPrompt(false);
      return;
    }
    const sessionKey = `opdhub_session_count_${user.id}`;
    const nextCount = Number(localStorage.getItem(sessionKey) || "0") + 1;
    localStorage.setItem(sessionKey, String(nextCount));
    if (nextCount < 2) {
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
  }, [user?.id]);

  if (loading) {
    return (
      <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)" }}>
        <div className="ui-spin" style={{ width: 28, height: 28 }} />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/support" element={<ContactPage />} />
        <Route path="/contact" element={<Navigate to="/support" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/refund-policy" element={<RefundPolicyPage />} />
        <Route path="/sitemap" element={<SitemapPage />} />
        <Route path="/sitemap.html" element={<Navigate to="/sitemap" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  const isSuperadmin = user.role === "superadmin";
  const isClinicExpired = !isSuperadmin && Boolean(clinic?.isExpired);
  const INFO_PATHS = new Set(["/support", "/contact", "/about", "/terms", "/privacy", "/refund-policy", "/sitemap", "/sitemap.html"]);
  const isInfoRoute = INFO_PATHS.has(location.pathname);

  const sharedInfoRoutes = (
    <>
      <Route path="/support" element={<ContactPage />} />
      <Route path="/contact" element={<Navigate to="/support" replace />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/refund-policy" element={<RefundPolicyPage />} />
      <Route path="/sitemap" element={<SitemapPage />} />
      <Route path="/sitemap.html" element={<Navigate to="/sitemap" replace />} />
    </>
  );

  const navItems = isSuperadmin
    ? [{ path: "/admin", label: "Superadmin", icon: <ShieldCheck size={15} /> }]
    : isClinicExpired
    ? [{ path: "/billing", label: "Renew Subscription", icon: <Crown size={15} /> }]
    : [
        { path: "/opd", label: "OPD Desk", icon: <BriefcaseMedical size={15} /> },
        { path: "/patients", label: "Patients & Dues", icon: <Users size={15} /> },
        { path: "/bills", label: "All Bills", icon: <FileText size={15} /> },
        { path: "/settings", label: "Settings", icon: <Settings size={15} /> },
      ];

  const mobileNavItems = isSuperadmin
    ? navItems
    : isClinicExpired
    ? [{ path: "/billing", label: "Subscription", icon: <Crown size={15} /> }]
    : [
        ...navItems,
        { path: "/billing", label: "Subscription", icon: <Crown size={15} /> },
      ];

  const clinicHeaderLabel = clinic
    ? `${clinic.name}${clinic.branchName ? ` (${clinic.branchName})` : ""}`
    : "OPDHub Platform";

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      <header
        className="no-print"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          height: 62,
          background: "var(--header-bg)",
          backdropFilter: "blur(10px)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          padding: "0 20px",
        }}
      >
        <div style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <button
              type="button"
              className="opd-app-mobile-only"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              style={{
                display: "none",
                background: "transparent",
                border: "none",
                color: "var(--ink)",
                cursor: "pointer",
                padding: 4,
              }}
            >
              <Menu size={20} />
            </button>

            <div
              onClick={() => navigate(isSuperadmin ? "/admin" : isClinicExpired ? "/billing" : "/opd")}
              style={{ display: "flex", alignItems: "center", gap: 9, cursor: "pointer" }}
            >
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 6,
                  background: "var(--accent)",
                  color: "#fff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <BriefcaseMedical size={17} />
              </span>
              <span style={{ fontWeight: 800, fontSize: 16.5, color: "var(--ink)" }}>OPDHub</span>
            </div>

            {isSuperadmin && (
              <Badge tone="blue">
                <ShieldCheck size={12} />
                <span>Superadmin</span>
              </Badge>
            )}

            <nav className="opd-app-desktop-only" style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: 8 }}>
              {navItems.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <Button
                    key={item.path}
                    variant={active ? "secondary" : "ghost"}
                    icon={item.icon}
                    onClick={() => navigate(item.path)}
                    style={
                      active
                        ? { borderColor: "var(--accent)", color: "var(--accent)", background: "var(--accent-soft)" }
                        : undefined
                    }
                  >
                    {item.label}
                  </Button>
                );
              })}
            </nav>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {!isSuperadmin && clinic && (
              <button
                type="button"
                className="opd-app-desktop-only"
                onClick={() => navigate("/billing")}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: 0,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                <Badge tone={clinic.isExpired ? "red" : clinic.status === "active" ? "green" : "blue"}>
                  {clinic.isExpired
                    ? "EXPIRED · Renew"
                    : `${formatClinicStatus(clinic.status, clinic.isExpired)} · ${clinic.daysLeft ?? 0}d`}
                </Badge>
              </button>
            )}
            <div className="opd-app-desktop-only" style={{ textAlign: "right", lineHeight: 1.25 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{clinicHeaderLabel}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{user.fullName}</div>
            </div>

            <div ref={userMenuRef} style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                aria-label="Account menu"
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  border: "1px solid var(--border-strong)",
                  background: "var(--accent-soft)",
                  color: "var(--accent)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  padding: 0,
                  overflow: "hidden",
                }}
              >
                {user.avatarDataUrl ? (
                  <img
                    src={user.avatarDataUrl}
                    alt={user.fullName}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <User size={16} />
                )}
              </button>

              {userMenuOpen && (
                <div
                  style={{
                    position: "absolute",
                    right: 0,
                    top: 44,
                    width: 220,
                    background: "var(--surface)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 8,
                    boxShadow: "var(--shadow-md)",
                    padding: 6,
                    zIndex: 100,
                  }}
                >
                  <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border)", marginBottom: 4, display: "flex", alignItems: "center", gap: 10 }}>
                    {user.avatarDataUrl ? (
                      <img
                        src={user.avatarDataUrl}
                        alt={user.fullName}
                        style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: "50%",
                          background: "var(--accent-soft)",
                          color: "var(--accent)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <User size={14} />
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{user.fullName}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {user.email}
                      </div>
                    </div>
                  </div>
                  {!isSuperadmin && !isClinicExpired && (
                    <Button
                      variant="ghost"
                      block
                      icon={<Settings size={14} />}
                      style={{ justifyContent: "flex-start" }}
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate("/settings");
                      }}
                    >
                      Settings
                    </Button>
                  )}
                  {!isSuperadmin && (
                    <Button
                      variant="ghost"
                      block
                      icon={<Crown size={14} />}
                      style={{ justifyContent: "flex-start" }}
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate("/billing");
                      }}
                    >
                      Subscription
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    block
                    icon={<LogOut size={14} />}
                    style={{ justifyContent: "flex-start", color: "var(--danger)" }}
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                  >
                    Sign Out
                  </Button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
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

      {mobileNavOpen && (
        <div className="ui-drawer-backdrop" onClick={() => setMobileNavOpen(false)}>
          <div
            className="ui-drawer"
            style={{ maxWidth: 270, marginRight: "auto", marginLeft: 0, borderLeft: "none", borderRight: "1px solid var(--border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ui-modal-header">
              <span className="ui-modal-title">OPDHub</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                style={{ background: "transparent", border: "none", color: "var(--muted)", cursor: "pointer", padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
              {mobileNavItems.map((item) => (
                <Button
                  key={item.path}
                  variant={location.pathname === item.path ? "secondary" : "ghost"}
                  block
                  icon={item.icon}
                  style={{ justifyContent: "flex-start" }}
                  onClick={() => {
                    navigate(item.path);
                    setMobileNavOpen(false);
                  }}
                >
                  {item.label}
                </Button>
              ))}
              <div style={{ height: 1, background: "var(--border)", margin: "6px 0" }} />
              <Button
                variant="danger-outline"
                block
                icon={<LogOut size={14} />}
                onClick={() => {
                  setMobileNavOpen(false);
                  logout();
                }}
              >
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      )}

      <main className={isInfoRoute ? undefined : "ui-app-container"} style={{ flex: 1 }}>
        {showPasskeyPrompt && !isClinicExpired && !isInfoRoute && (
          <div className="no-print" style={{ marginBottom: 16 }}>
            <Alert
              tone="info"
              title="Enable Passkey for faster sign-in"
              action={
                <div style={{ display: "flex", gap: 8 }}>
                  <Button
                    size="sm"
                    icon={<KeyRound size={13} />}
                    onClick={() => navigate(isSuperadmin ? "/admin?tab=account" : "/settings?tab=account")}
                  >
                    Set Up Passkey
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      localStorage.setItem(`opdhub_passkey_dismissed_${user.id}`, "1");
                      setShowPasskeyPrompt(false);
                    }}
                  >
                    Dismiss
                  </Button>
                </div>
              }
            >
              Sign in with Touch ID, Face ID, or Windows Hello instead of typing passwords.
            </Alert>
          </div>
        )}

        <Routes>
          {isSuperadmin ? (
            <>
              <Route path="/admin" element={<AdminPage />} />
              {sharedInfoRoutes}
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </>
          ) : isClinicExpired ? (
            <>
              <Route path="/billing" element={<BillingPage />} />
              {sharedInfoRoutes}
              <Route path="*" element={<Navigate to="/billing" replace />} />
            </>
          ) : (
            <>
              <Route path="/opd" element={<OpdDeskPage />} />
              <Route path="/patients" element={<PatientsPage />} />
              <Route path="/bills" element={<BillsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/billing" element={<BillingPage />} />
              {sharedInfoRoutes}
              <Route path="*" element={<Navigate to="/opd" replace />} />
            </>
          )}
        </Routes>
      </main>

      <AppFooter />

      <style>{`
        @media (max-width: 767px) {
          .opd-app-desktop-only {
            display: none !important;
          }
          .opd-app-mobile-only {
            display: inline-flex !important;
          }
        }
      `}</style>
    </div>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Shell />
          <ToastViewport />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
