import useAuth from "../../hooks/useAuth.js";
import useAuthForm from "../../hooks/useAuthForm.js";
import PasswordField from "./PasswordField.jsx";
import AuthMessage from "./AuthMessage.jsx";
export default function RegisterForm({ onSuccess }) {
  const auth = useAuth();
  const form = useAuthForm();
  function handleSubmit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    form.submit(async () => {
      if (!data.username.trim() || !data.email.trim()) throw new Error("Vui lòng nhập đầy đủ thông tin.");
      if (data.password.length < 8) throw new Error("Mật khẩu cần ít nhất 8 ký tự.");
      if (data.password !== data.confirm_password) throw new Error("Mật khẩu xác nhận không khớp.");
      await auth.register({ username: data.username.trim(), email: data.email.trim(), password: data.password });
      onSuccess(data.username.trim());
    });
  }
  return <form className="auth-form" onSubmit={handleSubmit}>
    <fieldset disabled={form.busy}>
      <div className="auth-field"><label htmlFor="register-username">Tên đăng nhập</label><input id="register-username" name="username" autoComplete="username" maxLength={150} required/></div>
      <div className="auth-field"><label htmlFor="register-email">Email</label><input id="register-email" name="email" type="email" autoComplete="email" maxLength={254} required/></div>
      <PasswordField label="Mật khẩu" name="password" autoComplete="new-password" minLength={8}/>
      <PasswordField label="Xác nhận mật khẩu" name="confirm_password" autoComplete="new-password" minLength={8}/>
      <AuthMessage error={form.error}/>
      <button className="button button--primary" type="submit">{form.busy ? "Đang đăng ký…" : "Tạo tài khoản"}</button>
    </fieldset>
  </form>;
}
