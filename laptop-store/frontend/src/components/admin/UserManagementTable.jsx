import { useState } from "react";
import useAdminResource, { useAdminMutation } from "../../hooks/useAdminResource.js";
import { getUsers, getRoles, createEmployee, createCustomer, updateUser, setUserActive } from "../../services/adminService.js";
import { isEmployeeRow, canToggleUser, hasAdminScope, assignedRoleNames, isStaffRoleName } from "../../utils/admin.js";
import useAuth from "../../hooks/useAuth.js";
import DataTable from "./DataTable.jsx";
import StatusBadge from "./StatusBadge.jsx";
import AdminToolbar from "./AdminToolbar.jsx";
import AdminResource from "./AdminResource.jsx";
import EmployeeForm from "./EmployeeForm.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import AdminForm from "./AdminForm.jsx";

async function adminLoader(options) {
  const [rows, roles] = await Promise.all([getUsers(options),getRoles(options)]);
  return {rows,roles};
}
const customerLoader = async options => ({rows:await getUsers(options),roles:[]});
function UserFields({item,roles,admin}) {
  return <><p>Tài khoản: <strong>{item.username}</strong></p><label>Email<input name="email" type="email" maxLength={254} defaultValue={item.email || ""}/></label><label>Họ<input name="last_name" maxLength={150} defaultValue={item.last_name || ""}/></label><label>Tên<input name="first_name" maxLength={150} defaultValue={item.first_name || ""}/></label>{admin && <fieldset className="admin-checks"><legend>Gán vai trò</legend>{roles.filter(r=>r.name==="Customer"||isStaffRoleName(r.name)).map(r=><label key={r.id}><input type="checkbox" name={`role:${r.name}`} defaultChecked={item.roles?.includes(r.name)}/><span>{r.name}</span></label>)}<p>Customer không kết hợp với vai trò nhân viên. Bỏ chọn Employee nếu muốn nhân viên chỉ có các quyền của vai trò tùy chỉnh. Bỏ chọn toàn bộ để bỏ quyền ứng dụng.</p></fieldset>}</>;
}
export default function UserManagementTable({ employeesOnly = false, customersOnly = false }) {
  const auth = useAuth();
  const admin = auth.user?.role === "Admin";
  const writable = hasAdminScope(auth.user,"accounts.write");
  const resource = useAdminResource(admin ? adminLoader : customerLoader);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const mutation = useAdminMutation(() => { setNotice("Đã cập nhật tài khoản."); setDialog(null); resource.refresh(); });
  const open = (kind, item = null) => { mutation.reset(); setNotice(""); setDialog({kind,item}); };
  const close = () => { if (!mutation.busy) { setDialog(null); if (mutation.uncertain) resource.refresh(); } };
  const rows = (resource.data?.rows || []).filter(row=> (!employeesOnly || isEmployeeRow(row)) && (!customersOnly || (!isEmployeeRow(row) && row.roles?.includes("Customer"))) && [row.username,row.first_name,row.last_name,row.email].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const title = employeesOnly ? "Nhân viên" : customersOnly ? "Khách hàng" : "Tài khoản";
  const columns = [
    {key:"username",label:"Tài khoản",render:row=><strong>{row.username}</strong>},
    {key:"full_name",label:"Họ tên",render:row=>`${row.first_name || ""} ${row.last_name || ""}`.trim() || "—"},
    {key:"email",label:"Email"},
    {key:"roles",label:"Vai trò",render:row=>row.is_superuser?"Admin":(row.roles || []).join(", ") || "Chưa phân vai trò"},
    {key:"active",label:"Trạng thái",render:row=><StatusBadge active={row.is_active}/>},
    {key:"actions",label:"Thao tác",render:row=>writable && canToggleUser(row) && String(row.id)!==String(auth.user?.id)?<div className="table-actions"><button type="button" onClick={()=>open("edit",row)}>Sửa{admin?" / Gán vai trò":""}</button><button type="button" onClick={()=>open("toggle",row)}>{row.is_active?"Vô hiệu":"Kích hoạt"}</button></div>:"—"}
  ];
  const allowCreate = writable && (customersOnly || (employeesOnly && admin));
  return <section><AdminToolbar title={title} count={resource.data?`${rows.length} tài khoản`:null} onRefresh={resource.refresh} onAdd={allowCreate?()=>open("add"):undefined} addLabel={customersOnly?"+ Tạo khách hàng":"+ Tạo nhân viên"} disabled={resource.loading||mutation.busy||Boolean(dialog)} addDisabled={!resource.data}/>
    <label className="admin-search-label">Tìm tài khoản<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {notice && <p role="status" className="admin-success">{notice}</p>}
    <AdminResource resource={resource}><DataTable rows={rows} columns={columns} label={title}/></AdminResource>
    {dialog?.kind==="add" && <EmployeeForm customer={customersOnly} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onSave={fields=>mutation.run(options=>(customersOnly?createCustomer:createEmployee)(fields,options))}/>}
    {dialog?.kind==="edit" && <AdminForm title="Cập nhật tài khoản" busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onSave={fields=>mutation.run(options=>updateUser(dialog.item.id,{email:fields.email,first_name:fields.first_name,last_name:fields.last_name,...(admin?{roles:assignedRoleNames(fields)}:{})},options))}><UserFields item={dialog.item} roles={resource.data?.roles||[]} admin={admin}/></AdminForm>}
    {dialog?.kind==="toggle" && <ConfirmDialog title={dialog.item.is_active?"Vô hiệu hóa tài khoản":"Kích hoạt tài khoản"} message={`${dialog.item.is_active?"Vô hiệu hóa":"Kích hoạt"} tài khoản ${dialog.item.username}?`} busy={mutation.busy} error={mutation.error} blocked={mutation.uncertain} onClose={close} onConfirm={()=>mutation.run(options=>setUserActive(dialog.item.id,!dialog.item.is_active,options))}/>}
  </section>;
}
