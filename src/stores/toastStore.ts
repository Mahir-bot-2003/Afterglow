import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error';

export type Toast = {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
};

type ToastState = {
  toasts: Toast[];
  push: (kind: ToastKind, title: string, message?: string) => void;
  dismiss: (id: number) => void;
};

let counter = 0;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (kind, title, message) => {
    const id = ++counter;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, kind, title, message }] }));
    window.setTimeout(
      () => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
      kind === 'error' ? 7600 : 4200
    );
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
}));

export function toastError(title: string, message?: string): void {
  useToastStore.getState().push('error', title, message);
}

export function toastSuccess(title: string, message?: string): void {
  useToastStore.getState().push('success', title, message);
}

export function toastInfo(title: string, message?: string): void {
  useToastStore.getState().push('info', title, message);
}
