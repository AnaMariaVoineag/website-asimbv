import { createContext, useContext } from 'react';

export const AdminAuthContext = createContext(null);
export const useAdminAuth = () => useContext(AdminAuthContext);

export const ConfirmContext = createContext(() => Promise.resolve(false));
// confirm({ title, message, confirmLabel?, cancelLabel?, tone?, action? }) resolves true/false.
// tone: 'danger' | 'default' | 'success' | 'info'. With `action`, the dialog stays open (buttons locked,
// "working" label) while it runs; a thrown error closes the dialog and rejects the promise.
// With `cancelLabel: null` only the confirm button is shown (an information dialog).
export const useConfirm = () => useContext(ConfirmContext);

export const ToastContext = createContext(() => {});
// toast(message, kind?) where kind is 'success' (default) | 'error'.
export const useToast = () => useContext(ToastContext);
