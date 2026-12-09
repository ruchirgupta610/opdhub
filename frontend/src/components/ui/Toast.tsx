import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: number;
  type: ToastType;
  text: string;
}

type Listener = (items: ToastItem[]) => void;

let nextId = 1;
let items: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l([...items]);
}

function addToast(type: ToastType, text: string, durationMs = 3600) {
  const id = nextId++;
  items = [...items, { id, type, text }];
  emit();
  if (durationMs > 0) {
    setTimeout(() => removeToast(id), durationMs);
  }
}

export function removeToast(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

export const toast = {
  success: (text: string) => addToast("success", text),
  error: (text: string) => addToast("error", text, 4500),
  info: (text: string) => addToast("info", text),
  warning: (text: string) => addToast("warning", text, 4000),
};

export const ToastViewport: React.FC = () => {
  const [list, setList] = useState<ToastItem[]>([]);

  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);

  if (list.length === 0) return null;

  const iconFor = (type: ToastType) => {
    switch (type) {
      case "success":
        return <CheckCircle2 size={17} color="var(--success)" style={{ flexShrink: 0, marginTop: 1 }} />;
      case "error":
        return <AlertCircle size={17} color="var(--danger)" style={{ flexShrink: 0, marginTop: 1 }} />;
      case "warning":
        return <AlertTriangle size={17} color="var(--warning)" style={{ flexShrink: 0, marginTop: 1 }} />;
      default:
        return <Info size={17} color="var(--accent)" style={{ flexShrink: 0, marginTop: 1 }} />;
    }
  };

  return (
    <div className="ui-toast-stack no-print" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="ui-toast">
          {iconFor(t.type)}
          <span style={{ flex: 1, lineHeight: 1.4 }}>{t.text}</span>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            aria-label="Dismiss notification"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--muted)",
              cursor: "pointer",
              padding: 2,
              display: "flex",
            }}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};
