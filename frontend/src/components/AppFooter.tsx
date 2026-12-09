import React from "react";
import { Link } from "react-router-dom";
import { Grid } from "antd";
import { useTheme } from "../context/ThemeContext";

const { useBreakpoint } = Grid;

interface AppFooterProps {
  style?: React.CSSProperties;
}

export const AppFooter: React.FC<AppFooterProps> = ({ style }) => {
  const currentYear = new Date().getFullYear();
  const { isDark } = useTheme();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  return (
    <footer
      className="no-print"
      style={{
        padding: isMobile ? "20px 16px" : "18px 24px",
        borderTop: "1px solid var(--color-border)",
        background: "var(--color-footer-bg)",
        transition: "background 0.2s ease, border-color 0.2s ease",
        ...style,
      }}
    >
      <div
        style={{
          maxWidth: 1140,
          margin: "0 auto",
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          alignItems: "center",
          justifyContent: isMobile ? "center" : "space-between",
          gap: isMobile ? 12 : 24,
          textAlign: isMobile ? "center" : "left",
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

        <nav
          aria-label="Footer navigation"
          style={{
            display: "flex",
            justifyContent: isMobile ? "center" : "flex-end",
            flexWrap: "wrap",
            gap: "6px 16px",
            fontSize: 12.5,
            color: "var(--color-muted)",
          }}
        >
          <Link to="/about" style={{ color: "var(--color-muted)", textDecoration: "none" }}>About</Link>
          <Link to="/contact" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Contact</Link>
          <Link to="/terms" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Terms</Link>
          <Link to="/privacy" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Privacy</Link>
          <Link to="/refund-policy" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Refund Policy</Link>
          <Link to="/sitemap.html" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Sitemap</Link>
        </nav>
      </div>
    </footer>
  );
};

export default AppFooter;
