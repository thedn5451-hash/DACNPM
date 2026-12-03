import { useState } from "react";
import useAdminResource, { useAdminMutation } from "../../hooks/useAdminResource.js";
import AdminToolbar from "./AdminToolbar.jsx";
import AdminResource from "./AdminResource.jsx";
import AdminForm from "./AdminForm.jsx";
import DataTable from "./DataTable.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";

export default function ResourceEditor({ title, loader, columns, writable, create = true, edit = true, deletable = true, canEdit = () => true, canDelete = () => true, Fields, save, remove, canAdd = () => true, deleteMessage = "Xóa bản ghi đã chọn?", searchText = row => JSON.stringify(row) }) {
  const resource = useAdminResource(loader);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const mutation = useAdminMutation(() => { setNotice("Đã cập nhật dữ liệu."); setDialog(null); resource.refresh(); });
  const open = (kind, row = null) => { mutation.reset(); setNotice(""); setDialog({ kind, row }); };
  const close = () => { if (!mutation.busy) { setDialog(null); if (mutation.uncertain) resource.refresh(); } };
  const data = resource.data;
  const rows = (data?.rows || []).filter(row => searchText(row).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const fullColumns = [...columns, { key:"actions", label:"Thao tác", render:row=> writable ? <div className="table-actions">{edit && canEdit(row) && <button type="button" onClick={()=>open("edit",row)}>Sửa</button>}{deletable && canDelete(row) && <button type="button" onClick={()=>open("delete",row)}>Xóa</button>}</div> : "Chỉ xem" }];
  return <section><AdminToolbar title={title} count={data ? `${rows.length}/${data.rows.length} bản ghi` : null} onRefresh={resource.refresh} onAdd={writable && create ? ()=>open("add") : undefined} addLabel="+ Thêm mới" disabled={resource.loading || mutation.busy || Boolean(dialog)} addDisabled={!data || !canAdd(data)}/>
    <label className="admin-search-label">Tìm trong danh sách<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nhập từ khóa…"/></label>
    {notice && <p role="status" className="admin-success">{notice}</p>}
    <AdminResource resource={resource}>{data && <DataTable rows={rows} columns={fullColumns} label={title}/>}</AdminResource>
    {dialog && data && (dialog.kind === "delete" ? <ConfirmDialog title="Xác nhận xóa" message={deleteMessage} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onConfirm={()=>mutation.run(options=>remove(dialog.row.id,options))}/> : <AdminForm title={`${dialog.kind === "add" ? "Thêm" : "Sửa"} – ${title}`} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onSave={fields=>mutation.run(options=>save(fields,dialog.row?.id,options))}><Fields data={data} item={dialog.row}/></AdminForm>)}
  </section>;
}
