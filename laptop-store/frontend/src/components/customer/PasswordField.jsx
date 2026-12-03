import { useId, useState } from "react";
export default function PasswordField({ label, name, autoComplete, minLength }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div className="auth-field">
    <label htmlFor={id}>{label}</label>
    <div className="auth-password"><input id={id} name={name} type={visible ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} maxLength={256} required/><button type="button" aria-pressed={visible} aria-label={`${visible ? "Ẩn" : "Hiện"} ${label.toLowerCase()}`} onClick={() => setVisible(v => !v)}>{visible ? "Ẩn" : "Hiện"}</button></div>
  </div>;
}
