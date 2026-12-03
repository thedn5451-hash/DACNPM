import useAuth from "../../hooks/useAuth.js";
import useAuthForm from "../../hooks/useAuthForm.js";
import AuthMessage from "./AuthMessage.jsx";
export default function ProfileForm({ user }) {
  const auth = useAuth();
  const form = useAuthForm();
  function handleSubmit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    form.submit(async () => (await auth.updateProfile(data)).message || "Đã cập nhật hồ sơ.");
  }
  return <form className="auth-form" onSubmit={handleSubmit}>
    <fieldset disabled={form.busy}>
      <div className="auth-field"><label htmlFor="profile-username">Tên đăng nhập</label><input id="profile-username" value={user.username} readOnly/></div>
      <div className="auth-field"><label htmlFor="profile-first-name">Tên</label><input id="profile-first-name" name="first_name" autoComplete="given-name" defaultValue={user.first_name || ""} maxLength={150}/></div>
      <div className="auth-field"><label htmlFor="profile-last-name">Họ</label><input id="profile-last-name" name="last_name" autoComplete="family-name" defaultValue={user.last_name || ""} maxLength={150}/></div>
      <div className="auth-field"><label htmlFor="profile-email">Email</label><input id="profile-email" name="email" type="email" autoComplete="email" defaultValue={user.email || ""} maxLength={254}/></div>
      <AuthMessage error={form.error} success={form.success}/>
      <button className="button button--primary" type="submit">{form.busy ? "Đang lưu…" : "Lưu hồ sơ"}</button>
    </fieldset>
  </form>;
}
