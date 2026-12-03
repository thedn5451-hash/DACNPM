import { Link } from "react-router-dom";

// Inspired by B's split authentication panel, using A's existing palette.
export default function AuthShell({ title, description, children }) {
  return <section className="auth-page page-width">
    <div className="auth-card">
      <aside className="auth-art" aria-hidden="true"><span className="account-logo">L</span><span className="account-art-spark">✳</span><p>Một tài khoản nhỏ,<br/>thật nhiều điều hay.</p></aside>
      <div className="auth-content">
        <Link to="/" className="auth-back">← Về trang chủ</Link>
        <span className="section-kicker">TÀI KHOẢN LAPTOPSTORE</span>
        <h1>{title}</h1><p>{description}</p>
        {children}
      </div>
    </div>
  </section>;
}
