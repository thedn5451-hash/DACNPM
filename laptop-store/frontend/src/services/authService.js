import api, { refreshAccess } from "./api.js";
import { session } from "./session.js";

const base = "/api/accounts/";
export async function loginUser({ username, password }) {
  try { return (await api.post(`${base}token/`, { username, password }, { skipAuth: true })).data; }
  catch (error) {
    if (error.response?.status === 401) throw new Error("Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản không được phép truy cập.");
    throw error;
  }
}
export async function registerUser({ username, email, password }) {
  return (await api.post(`${base}register/`, { username, email, password }, { skipAuth: true })).data;
}
export async function getProfile() {
  if (!session.read().access && session.read().refresh) await refreshAccess(session.read().epoch);
  const { data } = await api.get(`${base}profile/`);
  if (data?.id == null || typeof data.username !== "string") throw new Error("Hồ sơ tài khoản không hợp lệ.");
  return data;
}
export async function updateProfile({ first_name, last_name, email }) {
  return (await api.patch(`${base}profile/`, { first_name, last_name, email })).data;
}
export async function changePassword({ old_password, new_password }) {
  return (await api.post(`${base}change-password/`, { old_password, new_password })).data;
}
export async function revokeSession() {
  if (!session.read().refresh) return;
  // Verify/refresh access before sending the current refresh token to blacklist.
  await getProfile();
  const { refresh } = session.read();
  if (refresh) await api.post(`${base}logout/`, { refresh });
}
