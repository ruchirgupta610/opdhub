import React from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";

interface AppFooterProps {
  style?: React.CSSProperties;
}

export const AppFooter: React.FC<AppFooterProps> = ({ style }) => {
  const currentYear = new Date().getFullYear();
  const { isDark } = useTheme();

  return (
    <footer
      className="no-print"
      style={{
        textAlign: "center",
        padding: "16px 24px",
        borderTop: `1px solid var(--color-border)`,
        background: "var(--color-footer-bg)",
        transition: "background 0.2s ease, border-color 0.2s ease",
        ...style,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexWrap: "wrap",
          gap: 6,
          fontSize: 13,
          color: "var(--color-muted)",
        }}
      >
        <span>© {currentYear} OPDHub · A</span>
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
            style={{
              height: 14,
              width: "auto",
              display: "inline-block",
              verticalAlign: "middle",
            }}
          />
        </a>
        <span>Product. All rights reserved.</span>
      </div>
      <div
        style={{
          marginTop: 8,
          display: "flex",
          justifyContent: "center",
          flexWrap: "wrap",
          gap: "6px 14px",
          fontSize: 12,
          color: "var(--color-muted)",
        }}
      >
        <Link to="/about" style={{ color: "var(--color-muted)" }}>About</Link>
        <Link to="/contact" style={{ color: "var(--color-muted)" }}>Contact</Link>
        <Link to="/terms" style={{ color: "var(--color-muted)" }}>Terms</Link>
        <Link to="/privacy" style={{ color: "var(--color-muted)" }}>Privacy</Link>
        <Link to="/refund-policy" style={{ color: "var(--color-muted)" }}>Refund Policy</Link>
        <Link to="/sitemap.html" style={{ color: "var(--color-muted)" }}>Sitemap</Link>
      </div>
    </footer>
  );
};

export default AppFooter;
