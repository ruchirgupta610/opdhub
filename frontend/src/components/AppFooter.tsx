import React from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/useTheme";

const CURRENT_YEAR = new Date().getFullYear();

export const AppFooter: React.FC<{ style?: React.CSSProperties }> = ({ style }) => {
  const currentYear = CURRENT_YEAR;
  const { isDark } = useTheme();

  return (
    <footer
      className="no-print"
      style={{
        borderTop: "1px solid var(--border)",
        background: "var(--bg)",
        padding: "20px 0",
        ...style,
      }}
    >
      <div
        className="ui-container opd-footer-inner"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div
          className="opd-footer-credit"
          style={{
            display: "inline-flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 6,
            fontSize: 13,
            color: "var(--muted)",
          }}
        >
          <span>© {currentYear} OPDHub ·</span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              whiteSpace: "nowrap",
            }}
          >
            <span>A</span>
            <a
              href="https://proficed.com/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: "inline-flex", alignItems: "center" }}
              aria-label="Proficed"
            >
              <img
                src={isDark ? "/proficed-logo-white.svg" : "/proficed-logo.svg"}
                alt="Proficed"
                style={{ height: 14, width: "auto", display: "block" }}
              />
            </a>
            <span>Product.</span>
          </span>
          <span>All rights reserved.</span>
        </div>

        <nav
          aria-label="Footer navigation"
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px 18px",
            fontSize: 13,
          }}
        >
          <Link to="/support" style={{ color: "var(--muted)" }}>Support</Link>
          <Link to="/about" style={{ color: "var(--muted)" }}>About</Link>
          <Link to="/terms" style={{ color: "var(--muted)" }}>Terms</Link>
          <Link to="/privacy" style={{ color: "var(--muted)" }}>Privacy</Link>
          <Link to="/refund-policy" style={{ color: "var(--muted)" }}>Refund Policy</Link>
          <Link to="/sitemap" style={{ color: "var(--muted)" }}>Sitemap</Link>
        </nav>
      </div>

      <style>{`
        @media (max-width: 767px) {
          .opd-footer-inner {
            flex-direction: column !important;
            justify-content: center !important;
            text-align: center !important;
          }
          .opd-footer-credit {
            justify-content: center !important;
          }
          .opd-footer-inner nav {
            justify-content: center !important;
          }
        }
      `}</style>
    </footer>
  );
};

export default AppFooter;
