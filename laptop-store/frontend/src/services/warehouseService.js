import api from "./api.js";
import { adminId } from "../utils/admin.js";
const base = "/api/accounts/admin/";
const path = (resource, id, action) => `${base}${resource}/${id === undefined ? "" : `${adminId(id)}/`}${action ? `${action}/` : ""}`;
export async function warehouseList(resource, options, action) {
  const { data } = await api.get(path(resource, undefined, action), options);
  if (!Array.isArray(data)) throw new Error("Dữ liệu quản lý không đúng định dạng.");
  return data;
}
export async function warehouseSave(resource, body, id, options) {
  return (await (id === undefined ? api.post(path(resource), body, options) : api.patch(path(resource, id), body, options))).data;
}
export const warehouseDelete = (resource, id, options) => api.delete(path(resource, id), options);
export async function warehouseAction(resource, id, action, body, options) {
  return (await api.post(path(resource, id, action), body, options)).data;
}
