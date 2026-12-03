export default function AdminToolbar({ title, count, onRefresh, onAdd, addLabel, disabled, addDisabled = false }) {
  return <div className="admin-toolbar"><div><strong>{title}</strong>{count != null && <span>{count}</span>}</div><div className="admin-toolbar__actions"><button className="button button--outline" type="button" onClick={onRefresh} disabled={disabled}>Tải lại</button>{onAdd && <button className="button button--primary" type="button" disabled={disabled || addDisabled} onClick={onAdd}>{addLabel}</button>}</div></div>;
}
