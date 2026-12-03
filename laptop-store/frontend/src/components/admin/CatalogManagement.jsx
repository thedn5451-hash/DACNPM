import { useState } from "react";
import useAuth from "../../hooks/useAuth.js";
import { hasAdminScope } from "../../utils/admin.js";
import useAdminResource, { useAdminMutation } from "../../hooks/useAdminResource.js";
import AdminToolbar from "./AdminToolbar.jsx";
import AdminResource from "./AdminResource.jsx";
import DataTable from "./DataTable.jsx";
import StatusBadge from "./StatusBadge.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";

export default function CatalogManagement({ title, unit, addLabel, loader, save, stop, columns, Form, formProps, canAdd }) {
  const { user } = useAuth();
  const writable = hasAdminScope(user, "catalog.write");
  const resource = useAdminResource(loader);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");
  const mutation = useAdminMutation(() => {
    setNotice(dialog?.kind === "stop" ? "Đã ngừng kinh doanh." : "Đã lưu dữ liệu.");
    setDialog(null); resource.refresh();
  });
  const open = (kind, item = null) => { mutation.reset(); setNotice(""); setDialog({ kind, item }); };
  const close = () => { if (!mutation.busy) { setDialog(null); if (mutation.uncertain) resource.refresh(); } };
  const data = resource.data;
  const tableColumns = [...columns,
    { key: "active", label: "Trạng thái", render: row => <StatusBadge active={row.is_active}/> },
    { key: "actions", label: "Thao tác", render: row => writable ? <div className="table-actions"><button type="button" disabled={mutation.busy} onClick={() => open("edit", row)}>Sửa</button><button type="button" disabled={mutation.busy || row.is_active === false} onClick={() => open("stop", row)}>Ngừng</button></div> : "Chỉ xem" }
  ];
  return <section>
    <AdminToolbar title={title} count={data ? `${data.rows.length} ${unit}` : null} onRefresh={() => { setNotice(""); resource.refresh(); }} onAdd={writable ? () => open("add") : undefined} addLabel={addLabel} disabled={resource.loading || mutation.busy || Boolean(dialog)} addDisabled={!data || !canAdd(data)}/>
    {notice && <p className="admin-success" role="status">{notice}</p>}
    <AdminResource resource={resource}>{data && <>{!canAdd(data) && <p className="admin-feedback">Cần có dữ liệu danh mục liên quan trước khi thêm mới.</p>}<DataTable rows={data.rows} columns={tableColumns} label={title}/></>}</AdminResource>
    {dialog && data && (dialog.kind === "stop" ? <ConfirmDialog title="Ngừng kinh doanh" message={`Ngừng kinh doanh ${dialog.item.name}? Bản ghi vẫn được giữ lại.`} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onConfirm={() => mutation.run(options => stop(dialog.item.id, options))}/> : <Form {...formProps(data)} item={dialog.item} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onSave={fields => mutation.run(options => save(fields, dialog.item?.id, options))}/>)}
  </section>;
}
