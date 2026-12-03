import api from "./api.js";
import { reportType, reportParams } from "../utils/reports.js";
const path = type => `/api/accounts/admin/reports/${reportType(type)}/`;
export async function getReport(type, fields, options) {
  const { data } = await api.get(path(type), { ...options, params: reportParams(type, fields), timeout: 30000 });
  if (!data || !data.summary || !Array.isArray(data.rows)) throw new Error("Dữ liệu báo cáo không hợp lệ.");
  return data;
}
export async function exportReport(type, fields, options) {
  const response = await api.get(path(type), { ...options, params: { ...reportParams(type, fields), export: "csv" }, responseType: "blob", timeout: 30000 });
  if (!response.headers["content-type"]?.startsWith("text/csv")) throw new Error("Máy chủ không trả báo cáo CSV hợp lệ.");
  return response.data;
}
