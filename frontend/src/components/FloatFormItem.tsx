import React, { useState } from "react";
import { Form, type FormItemProps } from "antd";

interface FloatFormItemProps extends FormItemProps {
  label: string;
  hasPrefix?: boolean;
  isTextarea?: boolean;
  alwaysFloat?: boolean;
  children: React.ReactNode;
}

export const FloatFormItem: React.FC<FloatFormItemProps> = ({
  label,
  name,
  rules,
  hasPrefix = false,
  isTextarea = false,
  alwaysFloat = false,
  className = "",
  children,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const form = Form.useFormInstance();
  const watchedValue = Form.useWatch(name, form);

  const hasValue =
    watchedValue !== undefined &&
    watchedValue !== null &&
    String(watchedValue).length > 0;

  const isRequired =
    rest.required ||
    (Array.isArray(rules) &&
      rules.some((r) => typeof r === "object" && r !== null && "required" in r && r.required));

  const isFloated = alwaysFloat || focused || hasValue;

  return (
    <div
      className={`float-field ${isFloated ? "is-floated" : ""} ${focused ? "is-focused" : ""} ${hasPrefix ? "has-prefix" : ""} ${isTextarea ? "is-textarea" : ""} ${className}`}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <Form.Item name={name} rules={rules} {...rest} label={undefined}>
        {children}
      </Form.Item>
      <label className="float-field-label">
        {label}
        {isRequired && <span className="float-field-req"> *</span>}
      </label>
    </div>
  );
};

export default FloatFormItem;
