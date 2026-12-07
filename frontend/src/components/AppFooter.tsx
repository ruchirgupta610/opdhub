import React from "react";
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
    </footer>
  );
};

export default AppFooter;
