export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastItem {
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

export function subscribeToasts(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const toast = {
  success: (text: string) => addToast("success", text),
  error: (text: string) => addToast("error", text, 4500),
  info: (text: string) => addToast("info", text),
  warning: (text: string) => addToast("warning", text, 4000),
};
