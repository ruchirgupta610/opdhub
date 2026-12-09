import React, { useId, useState } from "react";
import { ChevronDown, Eye, EyeOff } from "lucide-react";

interface BaseFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

interface InputProps
  extends BaseFieldProps,
    Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix" | "size"> {
  onValueChange?: (val: string) => void;
}

export const FloatingInput: React.FC<InputProps> = ({
  label,
  required,
  error,
  hint,
  prefix,
  suffix,
  disabled,
  compact = false,
  className = "",
  value,
  defaultValue,
  onChange,
  onValueChange,
  type = "text",
  placeholder,
  ...rest
}) => {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const hasValue =
    (value !== undefined && value !== null && String(value).length > 0) ||
    (defaultValue !== undefined && defaultValue !== null && String(defaultValue).length > 0);
  const alwaysFloat = type === "date" || type === "time" || type === "datetime-local";
  const floated = alwaysFloat || focused || hasValue;

  return (
    <div
      className={`ui-field ${floated ? "is-floated" : ""} ${prefix ? "has-prefix" : ""} ${
        suffix ? "has-suffix" : ""
      } ${error ? "has-error" : ""} ${disabled ? "is-disabled" : ""} ${compact ? "is-compact" : ""} ${className}`}
    >
      <div className="ui-field-box">
        {prefix && <span className="ui-field-prefix">{prefix}</span>}
        <input
          id={id}
          type={type}
          value={value}
          defaultValue={defaultValue}
          disabled={disabled}
          placeholder={placeholder || " "}
          className="ui-field-control"
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          onChange={(e) => {
            onChange?.(e);
            onValueChange?.(e.target.value);
          }}
          {...rest}
        />
        <label htmlFor={id} className="ui-field-label">
          {label}
          {required && <span className="ui-field-req">*</span>}
        </label>
        {suffix && <span className="ui-field-suffix">{suffix}</span>}
      </div>
      {error ? (
        <div className="ui-field-error">{error}</div>
      ) : hint ? (
        <div className="ui-field-hint">{hint}</div>
      ) : null}
    </div>
  );
};

export const FloatingPassword: React.FC<Omit<InputProps, "type" | "suffix">> = (props) => {
  const [visible, setVisible] = useState(false);
  return (
    <FloatingInput
      {...props}
      type={visible ? "text" : "password"}
      suffix={
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          style={{
            background: "transparent",
            border: "none",
            color: "var(--subtle)",
            cursor: "pointer",
            display: "flex",
            padding: 4,
          }}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      }
    />
  );
};

interface SelectOption {
  value: string | number;
  label: string;
}

interface SelectProps
  extends BaseFieldProps,
    Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "prefix" | "size"> {
  options: SelectOption[];
  placeholder?: string;
  onValueChange?: (val: string) => void;
}

export const FloatingSelect: React.FC<SelectProps> = ({
  label,
  required,
  error,
  hint,
  prefix,
  disabled,
  compact = false,
  className = "",
  options,
  value,
  placeholder,
  onChange,
  onValueChange,
  ...rest
}) => {
  const id = useId();
  const [focused, setFocused] = useState(false);

  return (
    <div
      className={`ui-field is-floated ${prefix ? "has-prefix" : ""} has-suffix ${
        error ? "has-error" : ""
      } ${disabled ? "is-disabled" : ""} ${compact ? "is-compact" : ""} ${focused ? "is-focused" : ""} ${className}`}
    >
      <div className="ui-field-box">
        {prefix && <span className="ui-field-prefix">{prefix}</span>}
        <select
          id={id}
          value={value}
          disabled={disabled}
          className="ui-field-control"
          style={{ paddingRight: 32, cursor: disabled ? "not-allowed" : "pointer" }}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          onChange={(e) => {
            onChange?.(e);
            onValueChange?.(e.target.value);
          }}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={String(opt.value)} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <label htmlFor={id} className="ui-field-label">
          {label}
          {required && <span className="ui-field-req">*</span>}
        </label>
        <span className="ui-field-suffix" style={{ pointerEvents: "none" }}>
          <ChevronDown size={15} />
        </span>
      </div>
      {error ? (
        <div className="ui-field-error">{error}</div>
      ) : hint ? (
        <div className="ui-field-hint">{hint}</div>
      ) : null}
    </div>
  );
};

interface TextareaProps
  extends BaseFieldProps,
    Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "prefix"> {
  onValueChange?: (val: string) => void;
}

export const FloatingTextarea: React.FC<TextareaProps> = ({
  label,
  required,
  error,
  hint,
  prefix: _prefix,
  disabled,
  compact: _compact = false,
  className = "",
  value,
  defaultValue,
  placeholder,
  onChange,
  onValueChange,
  ...rest
}) => {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const hasValue =
    (value !== undefined && value !== null && String(value).length > 0) ||
    (defaultValue !== undefined && defaultValue !== null && String(defaultValue).length > 0);
  const floated = focused || hasValue;

  return (
    <div
      className={`ui-field is-textarea ${floated ? "is-floated" : ""} ${
        error ? "has-error" : ""
      } ${disabled ? "is-disabled" : ""} ${className}`}
    >
      <div className="ui-field-box">
        <textarea
          id={id}
          value={value}
          defaultValue={defaultValue}
          disabled={disabled}
          placeholder={placeholder || " "}
          className="ui-field-control"
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          onChange={(e) => {
            onChange?.(e);
            onValueChange?.(e.target.value);
          }}
          {...rest}
        />
        <label htmlFor={id} className="ui-field-label">
          {label}
          {required && <span className="ui-field-req">*</span>}
        </label>
      </div>
      {error ? (
        <div className="ui-field-error">{error}</div>
      ) : hint ? (
        <div className="ui-field-hint">{hint}</div>
      ) : null}
    </div>
  );
};

export const SwitchField: React.FC<{
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}> = ({ label, checked, onChange, disabled }) => (
  <div
    className="ui-switch-row"
    onClick={() => !disabled && onChange(!checked)}
    role="switch"
    aria-checked={checked}
    tabIndex={0}
    onKeyDown={(e) => {
      if ((e.key === "Enter" || e.key === " ") && !disabled) {
        e.preventDefault();
        onChange(!checked);
      }
    }}
    style={{ opacity: disabled ? 0.6 : 1, cursor: disabled ? "not-allowed" : "pointer" }}
  >
    <span style={{ fontSize: 13.5, fontWeight: 500, color: "var(--ink)" }}>{label}</span>
    <span className={`ui-switch ${checked ? "is-checked" : ""}`}>
      <span className="ui-switch-thumb" />
    </span>
  </div>
);
