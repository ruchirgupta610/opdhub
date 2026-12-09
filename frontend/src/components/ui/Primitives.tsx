import React, { useEffect } from "react";
import { X, AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-outline";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  block = false,
  loading = false,
  icon,
  children,
  className = "",
  disabled,
  ...rest
}) => {
  const sizeCls = size === "sm" ? "ui-btn-sm" : size === "lg" ? "ui-btn-lg" : "";
  return (
    <button
      className={`ui-btn ui-btn-${variant} ${sizeCls} ${block ? "ui-btn-block" : ""} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="ui-spin" style={{ width: 14, height: 14 }} /> : icon}
      {children}
    </button>
  );
};

export type BadgeTone = "neutral" | "blue" | "green" | "amber" | "red";

export const Badge: React.FC<{
  tone?: BadgeTone;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ tone = "neutral", children, style }) => (
  <span className={`ui-badge ui-badge-${tone}`} style={style}>
    {children}
  </span>
);

export const Panel: React.FC<{
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  extra?: React.ReactNode;
  children: React.ReactNode;
  style?: React.CSSProperties;
  bodyStyle?: React.CSSProperties;
}> = ({ title, subtitle, extra, children, style, bodyStyle }) => (
  <div className="ui-panel" style={style}>
    {(title || extra) && (
      <div className="ui-panel-header">
        <div>
          {title && <h3 className="ui-panel-title">{title}</h3>}
          {subtitle && <p className="ui-panel-subtitle">{subtitle}</p>}
        </div>
        {extra && <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{extra}</div>}
      </div>
    )}
    <div className="ui-panel-body" style={bodyStyle}>
      {children}
    </div>
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  width?: number;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, width = 520, footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="ui-backdrop" onClick={onClose}>
      <div
        className="ui-modal"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="ui-modal-header">
          <h3 className="ui-modal-title">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--muted)",
              cursor: "pointer",
              padding: 4,
              display: "flex",
              borderRadius: 4,
            }}
          >
            <X size={18} />
          </button>
        </div>
        <div className="ui-modal-body">{children}</div>
        {footer && <div className="ui-modal-footer">{footer}</div>}
      </div>
    </div>
  );
};

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  width?: number;
  children: React.ReactNode;
}> = ({ open, onClose, title, width = 560, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="ui-drawer-backdrop" onClick={onClose}>
      <div
        className="ui-drawer"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="ui-modal-header">
          <h3 className="ui-modal-title">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--muted)",
              cursor: "pointer",
              padding: 4,
              display: "flex",
            }}
          >
            <X size={18} />
          </button>
        </div>
        <div className="ui-modal-body">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmText?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmText = "Confirm",
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) => (
  <Modal
    open={open}
    onClose={onCancel}
    title={title}
    width={420}
    footer={
      <>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>
          {confirmText}
        </Button>
      </>
    }
  >
    <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.6 }}>{description}</p>
  </Modal>
);

export const Alert: React.FC<{
  tone?: "info" | "success" | "warning" | "error";
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ tone = "info", title, children, action, style }) => {
  const icons = {
    info: <Info size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 1 }} />,
    success: <CheckCircle2 size={18} color="var(--success)" style={{ flexShrink: 0, marginTop: 1 }} />,
    warning: <AlertTriangle size={18} color="var(--warning)" style={{ flexShrink: 0, marginTop: 1 }} />,
    error: <AlertCircle size={18} color="var(--danger)" style={{ flexShrink: 0, marginTop: 1 }} />,
  };

  return (
    <div className={`ui-alert ui-alert-${tone}`} style={style}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10, flex: 1 }}>
        {icons[tone]}
        <div>
          {title && <div style={{ fontWeight: 700, marginBottom: 2 }}>{title}</div>}
          <div style={{ color: "var(--muted)", lineHeight: 1.5 }}>{children}</div>
        </div>
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
};

export const Tabs: React.FC<{
  items: { key: string; label: string; icon?: React.ReactNode }[];
  activeKey: string;
  onChange: (key: string) => void;
}> = ({ items, activeKey, onChange }) => (
  <div className="ui-tabs" role="tablist">
    {items.map((item) => (
      <button
        key={item.key}
        type="button"
        role="tab"
        aria-selected={activeKey === item.key}
        className={`ui-tab ${activeKey === item.key ? "is-active" : ""}`}
        onClick={() => onChange(item.key)}
      >
        {item.icon}
        {item.label}
      </button>
    ))}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  accent?: string;
}> = ({ label, value, sub, accent }) => (
  <div className="ui-panel" style={{ padding: "16px 18px" }}>
    <div
      style={{
        fontSize: 11,
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.55px",
        color: "var(--muted)",
        marginBottom: 6,
      }}
    >
      {label}
    </div>
    <div
      style={{
        fontSize: 22,
        fontWeight: 800,
        fontVariantNumeric: "tabular-nums",
        color: accent || "var(--ink)",
        lineHeight: 1.2,
      }}
    >
      {value}
    </div>
    {sub && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{sub}</div>}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description?: string;
}> = ({ title, description }) => (
  <div style={{ padding: "40px 20px", textAlign: "center", color: "var(--muted)" }}>
    <div style={{ fontWeight: 700, fontSize: 14.5, color: "var(--ink)", marginBottom: 4 }}>{title}</div>
    {description && <div style={{ fontSize: 13 }}>{description}</div>}
  </div>
);
