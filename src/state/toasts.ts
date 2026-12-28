import { Observable } from "./observable";

export interface Toast { id: number; message: string; actionLabel?: string; onAction?: () => void }

const DURATION_MS = 6000;
export const toast = new Observable<Toast | null>(null);
let sequence = 0;
let timer = 0;

export function dismissToast(): void {
  window.clearTimeout(timer);
  toast.set(null);
}

export function showToast(message: string, action?: { label: string; run: () => void }): void {
  window.clearTimeout(timer);
  sequence += 1;
  toast.set({ id: sequence, message, ...(action ? { actionLabel: action.label, onAction: action.run } : {}) });
  timer = window.setTimeout(dismissToast, DURATION_MS);
}
