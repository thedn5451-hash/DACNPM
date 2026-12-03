export default function AuthMessage({ error, success }) {
  return <>{error && <p className="auth-message auth-message--error" role="alert">{error}</p>}{success && <p className="auth-message auth-message--success" role="status">{success}</p>}</>;
}
