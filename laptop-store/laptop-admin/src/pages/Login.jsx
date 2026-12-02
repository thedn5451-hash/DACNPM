
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import {
  Monitor,
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight
} from "lucide-react";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  function handleLogin(e) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Vui lòng nhập đầy đủ thông tin!");
      return;
    }

    if (
      email.trim().toLowerCase() === "admin@example.com" &&
      password === "admin123"
    ) {
      sessionStorage.setItem("adminLoggedIn", "true");

      navigate("/", { replace: true });
    } else {
      setError("Email hoặc mật khẩu không chính xác!");
    }
  }

  if (sessionStorage.getItem("adminLoggedIn") === "true") {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="login-page">

      <header className="login-header">
        <div className="login-logo">
          <Monitor size={32} />

          <h2>LaptopStore</h2>
        </div>

        <span>ADMIN PORTAL</span>
      </header>

      <main className="login-main">

        <section className="login-left">

          <div className="login-form-container">

            <div className="login-icon">
              <ShieldCheck size={32} />
            </div>

            <h1>Đăng nhập</h1>

            <div className="login-title-line"></div>

            <form onSubmit={handleLogin}>

              <div className="login-form-group">
                <label htmlFor="login-email">
                  Địa chỉ email
                </label>

                <div className="login-input">
                  <Mail size={20} />

                  <input
                    id="login-email"
                    type="email"
                    placeholder="admin@example.com"
                    value={email}
                    autoComplete="username"
                    onChange={e => {
                      setEmail(e.target.value);
                      setError("");
                    }}
                    required
                  />
                </div>
              </div>

              <div className="login-form-group">
                <label htmlFor="login-password">
                  Mật khẩu
                </label>

                <div className="login-input">
                  <Lock size={20} />

                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Nhập mật khẩu"
                    value={password}
                    autoComplete="current-password"
                    onChange={e => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    required
                  />

                  <button
                    type="button"
                    className="toggle-password"
                    aria-label={
                      showPassword
                        ? "Ẩn mật khẩu"
                        : "Hiện mật khẩu"
                    }
                    onClick={() =>
                      setShowPassword(!showPassword)
                    }
                  >
                    {showPassword
                      ? <EyeOff size={20} />
                      : <Eye size={20} />
                    }
                  </button>
                </div>
              </div>

              {error && (
                <div className="login-error" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="login-submit"
              >
                Đăng nhập
                <ArrowRight size={20} />
              </button>

            </form>

            <div className="login-copyright">
              © {new Date().getFullYear()} LaptopStore
            </div>

          </div>
        </section>

        <section className="login-right">

          <div className="login-illustration">

            <svg
              viewBox="0 0 400 400"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <circle
                cx="200"
                cy="200"
                r="175"
                fill="#fee2e2"
              />

              <rect
                x="55"
                y="65"
                width="290"
                height="270"
                rx="20"
                fill="#ffffff"
                stroke="#fecaca"
                strokeWidth="2"
              />

              <rect
                x="80"
                y="90"
                width="120"
                height="12"
                rx="6"
                fill="#b91c1c"
              />

              <rect
                x="80"
                y="125"
                width="110"
                height="70"
                rx="10"
                fill="#fecaca"
              />

              <rect
                x="210"
                y="125"
                width="110"
                height="70"
                rx="10"
                fill="#dbeafe"
              />

              <rect
                x="95"
                y="142"
                width="40"
                height="8"
                rx="4"
                fill="#dc2626"
              />

              <rect
                x="95"
                y="162"
                width="75"
                height="12"
                rx="5"
                fill="#e57373"
              />

              <rect
                x="225"
                y="142"
                width="40"
                height="8"
                rx="4"
                fill="#2563eb"
              />

              <rect
                x="225"
                y="162"
                width="75"
                height="12"
                rx="5"
                fill="#6495ed"
              />

              {[230, 260, 290].map(y => (
                <line
                  key={y}
                  x1="80"
                  y1={y}
                  x2="320"
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="2"
                />
              ))}

              <path
                d="M85 290 L125 255 L165 270
                   L205 230 L245 245 L310 210"
                fill="none"
                stroke="#dc2626"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              <rect
                x="275"
                y="280"
                width="100"
                height="80"
                rx="15"
                fill="#b91c1c"
              />

              <path
                d="M300 280 V260
                   A25 25 0 0 1 350 260 V280"
                stroke="#b91c1c"
                strokeWidth="10"
                fill="none"
              />

              <circle
                cx="325"
                cy="310"
                r="8"
                fill="#ffffff"
              />

              <rect
                x="321"
                y="310"
                width="8"
                height="22"
                rx="4"
                fill="#ffffff"
              />
            </svg>

          </div>

          <h2>LaptopStore Admin</h2>

          <p>Hệ thống quản lý bán hàng trực tuyến</p>

        </section>

      </main>
    </div>
  );
}

export default Login;
