import ResourceEditor from "../../components/admin/ResourceEditor.jsx";
import { getRoles, getPermissions, saveAdminResource, deleteAdminResource } from "../../services/adminService.js";
import { selectedScopes } from "../../utils/admin.js";

async function loader(options) {
  const [rows, permissions] = await Promise.all([getRoles(options), getPermissions(options)]);
  return { rows, permissions };
}
function Fields({ data, item }) {
  return <><label>Tên vai trò<input name="name" maxLength={140} readOnly={item?.name === "Employee"} required defaultValue={item?.name || ""}/></label>
    <fieldset className="admin-checks"><legend>Quyền được cấp</legend>{data.permissions.map(permission=><label key={permission.code}><input type="checkbox" name={`scope:${permission.code}`} defaultChecked={item?.permissions?.includes(permission.code)}/><span>{permission.label} <small>({permission.code})</small></span></label>)}</fieldset>
    <p className="admin-feedback">Quyền ghi danh mục/khách hàng bao gồm quyền đọc. Quyền gán vai trò chỉ dành cho superuser. Employee là vai trò mặc định, không xóa hoặc đổi tên.</p></>;
}
const save = (fields,id,options)=>saveAdminResource("roles", {name:fields.name.trim(),permissions:selectedScopes(fields)},id,options);
const remove = (id,options)=>deleteAdminResource("roles",id,options);
const columns = [{key:"name",label:"Vai trò"},{key:"permissions",label:"Quyền",render:r=>r.permissions.join(", ")||"—"},{key:"member_count",label:"Số tài khoản"}];
export default function RoleManagement() {
  return <><p className="admin-feedback">Admin là superuser Django, không phải nhóm có thể gán từ màn hình này. Tạo vai trò tùy chỉnh để cấp quyền riêng cho nhân viên. Gán vai trò trong trang Tài khoản.</p><ResourceEditor title="Vai trò và quyền" loader={loader} columns={columns} writable Fields={Fields} save={save} remove={remove} canEdit={row=>row.name==="Employee"||!row.system} canDelete={row=>!row.system} deleteMessage="Xóa vai trò? Vai trò đang được gán sẽ không thể xóa."/></>;
}
