import useAuth from "../../hooks/useAuth.js";
import useAuthForm from "../../hooks/useAuthForm.js";
import PasswordField from "./PasswordField.jsx";
import AuthMessage from "./AuthMessage.jsx";
export default function LoginForm({ onSuccess, username = "" }) {
  const auth = useAuth();
  const form = useAuthForm();
  function handleSubmit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    form.submit(async () => {
      if (!data.username.trim()) throw new Error("Vui lòng nhập tên đăng nhập.");
      await auth.login({ username: data.username.trim(), password: data.password });
      onSuccess();
    });
  }
  return <form className="auth-form" onSubmit={handleSubmit}>
    <fieldset disabled={form.busy}>
      <div className="auth-field"><label htmlFor="login-username">Tên đăng nhập</label><input id="login-username" name="username" autoComplete="username" maxLength={150} defaultValue={username} required/></div>
      <PasswordField label="Mật khẩu" name="password" autoComplete="current-password"/>
      <AuthMessage error={form.error}/>
      <button className="button button--primary" type="submit">{form.busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
    </fieldset>
  </form>;
}
