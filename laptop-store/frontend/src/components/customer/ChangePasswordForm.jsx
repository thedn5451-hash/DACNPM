import useAuth from "../../hooks/useAuth.js";
import useAuthForm from "../../hooks/useAuthForm.js";
import AuthMessage from "./AuthMessage.jsx";
import PasswordField from "./PasswordField.jsx";
export default function ChangePasswordForm() {
  const auth = useAuth();
  const form = useAuthForm();
  function handleSubmit(event) {
    event.preventDefault();
    const element = event.currentTarget;
    const data = Object.fromEntries(new FormData(element));
    form.submit(async () => {
      if (data.new_password.length < 8) throw new Error("Mật khẩu mới cần ít nhất 8 ký tự.");
      if (data.new_password !== data.confirm_password) throw new Error("Mật khẩu xác nhận không khớp.");
      const result = await auth.changePassword(data);
      element.reset();
      return result.message || "Đã đổi mật khẩu.";
    });
  }
  return <form className="auth-form" onSubmit={handleSubmit}>
    <fieldset disabled={form.busy}>
      <PasswordField label="Mật khẩu hiện tại" name="old_password" autoComplete="current-password"/>
      <PasswordField label="Mật khẩu mới" name="new_password" autoComplete="new-password" minLength={8}/>
      <PasswordField label="Xác nhận mật khẩu mới" name="confirm_password" autoComplete="new-password" minLength={8}/>
      <AuthMessage error={form.error} success={form.success}/>
      <button className="button button--outline" type="submit">{form.busy ? "Đang cập nhật…" : "Đổi mật khẩu"}</button>
    </fieldset>
  </form>;
}
