import { useEffect, useId, useRef } from "react";
export default function AdminDialog({ title, busy, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} className="admin-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}><div className="admin-dialog__heading"><h2 id={titleId}>{title}</h2><button type="button" className="admin-dialog__close" aria-label="Đóng" disabled={busy} onClick={onClose}>×</button></div>{children}</dialog>;
}
