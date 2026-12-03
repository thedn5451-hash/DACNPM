import AdminDialog from "./AdminDialog.jsx";
export default function ConfirmDialog({ title, message, busy, error, blocked = false, onClose, onConfirm }) {
  return <AdminDialog title={title} busy={busy} onClose={onClose}><p>{message}</p>{error && <p className="admin-error" role="alert">{error}</p>}<div className="admin-form__actions"><button className="button button--outline" type="button" disabled={busy} onClick={onClose}>Hủy</button><button className="button button--primary" type="button" disabled={busy || blocked} onClick={onConfirm}>{busy ? "Đang xử lý…" : "Xác nhận"}</button></div></AdminDialog>;
}
