
import { useState } from 'react'
import {
  X,
  Laptop,
  UserRound,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

import {
  loginUser,
  registerUser,
  getProfile,
} from '../services/api'

export default function AuthModal({
  onClose,
  onLoginSuccess,
}) {
  const [mode, setMode] = useState('login')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  })

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
    setError('')
  }

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setSuccess('')
    setShowPassword(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (loading) return

    setError('')
    setSuccess('')

    if (!form.username.trim() || !form.password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.')
      return
    }

    if (mode === 'register') {
      if (!form.email.trim()) {
        setError('Vui lòng nhập email.')
        return
      }

      if (form.password.length < 8) {
        setError('Mật khẩu cần có ít nhất 8 ký tự.')
        return
      }

      if (form.password !== form.confirmPassword) {
        setError('Mật khẩu xác nhận không khớp.')
        return
      }
    }

    setLoading(true)

    try {
      if (mode === 'register') {
        await registerUser({
          username: form.username.trim(),
          email: form.email.trim(),
          password: form.password,
        })

        setSuccess('Đăng ký thành công! Bây giờ b có thể đăng nhập.')
        setMode('login')
        setForm((current) => ({
          ...current,
          password: '',
          confirmPassword: '',
        }))
      } else {
        const response = await loginUser({
          username: form.username.trim(),
          password: form.password,
        })

        const access = response.data?.access
        const refresh = response.data?.refresh

        if (!access || !refresh) {
          throw new Error('API không trả về access và refresh token.')
        }

        localStorage.setItem('access_token', access)
        localStorage.setItem('refresh_token', refresh)

        let profile = {
          username: form.username.trim(),
        }

        try {
          const profileResponse = await getProfile()
          profile = profileResponse.data
        } catch {
          // Vẫn cho phép đăng nhập nếu API profile chưa sẵn sàng
        }

        onLoginSuccess(profile)
      }
    } catch (err) {
      const data = err.response?.data

      if (err.response?.status === 401) {
        setError('Tên đăng nhập hoặc mật khẩu không đúng.')
      } else if (data && typeof data === 'object') {
        const message = Object.entries(data)
          .map(([key, value]) => {
            const detail = Array.isArray(value)
              ? value.join(', ')
              : String(value)

            return key === 'detail'
              ? detail
              : `${key}: ${detail}`
          })
          .join(' | ')

        setError(message || 'Có lỗi xảy ra, vui lòng thử lại.')
      } else {
        setError(
          err.message === 'Network Error'
            ? 'Không kết nối được Django. Kiểm tra backend và CORS.'
            : err.message || 'Có lỗi xảy ra, vui lòng thử lại.'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="auth-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-label={
          mode === 'login'
            ? 'Đăng nhập LaptopStore'
            : 'Đăng ký LaptopStore'
        }
      >
        <button
          type="button"
          className="auth-close"
          onClick={onClose}
          aria-label="Đóng"
        >
          <X size={22} />
        </button>

        <div className="auth-logo">
          <Laptop size={29} />
        </div>

        <h2>
          {mode === 'login'
            ? 'Chào mừng trở lại!'
            : 'Tạo tài khoản LaptopStore'}
        </h2>

        <p className="auth-subtitle">
          {mode === 'login'
            ? 'Đăng nhập để tiếp tục trải nghiệm mua sắm.'
            : 'Đăng ký để bắt đầu hành trình cùng LaptopStore.'}
        </p>

        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => switchMode('login')}
          >
            Đăng nhập
          </button>

          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => switchMode('register')}
          >
            Đăng ký
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label className="auth-label">
            Tên đăng nhập
          </label>

          <div className="auth-input">
            <UserRound size={19} />
            <input
              type="text"
              autoComplete="username"
              placeholder="Nhập tên đăng nhập"
              value={form.username}
              onChange={(event) =>
                updateField('username', event.target.value)
              }
              required
            />
          </div>

          {mode === 'register' && (
            <>
              <label className="auth-label">
                Email
              </label>

              <div className="auth-input">
                <Mail size={19} />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="Nhập địa chỉ email"
                  value={form.email}
                  onChange={(event) =>
                    updateField('email', event.target.value)
                  }
                  required
                />
              </div>
            </>
          )}

          <label className="auth-label">
            Mật khẩu
          </label>

          <div className="auth-input">
            <LockKeyhole size={19} />

            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete={
                mode === 'login'
                  ? 'current-password'
                  : 'new-password'
              }
              placeholder="Nhập mật khẩu"
              value={form.password}
              onChange={(event) =>
                updateField('password', event.target.value)
              }
              required
            />

            <button
              type="button"
              className="auth-eye"
              onClick={() =>
                setShowPassword(!showPassword)
              }
              aria-label={
                showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
              }
            >
              {showPassword
                ? <EyeOff size={19} />
                : <Eye size={19} />}
            </button>
          </div>

          {mode === 'register' && (
            <>
              <label className="auth-label">
                Xác nhận mật khẩu
              </label>

              <div className="auth-input">
                <LockKeyhole size={19} />
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Nhập lại mật khẩu"
                  value={form.confirmPassword}
                  onChange={(event) =>
                    updateField(
                      'confirmPassword',
                      event.target.value
                    )
                  }
                  required
                />
              </div>
            </>
          )}

          {error && (
            <div className="auth-message error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="auth-message success">
              <CheckCircle2 size={18} />
              <span>{success}</span>
            </div>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : 'Tạo tài khoản'}

            {!loading && <ArrowRight size={19} />}
          </button>
        </form>

        <p className="auth-bottom">
          {mode === 'login'
            ? 'Chưa có tài khoản?'
            : 'Đã có tài khoản?'}

          <button
            type="button"
            onClick={() =>
              switchMode(
                mode === 'login' ? 'register' : 'login'
              )
            }
          >
            {mode === 'login'
              ? 'Đăng ký ngay'
              : 'Đăng nhập'}
          </button>
        </p>
      </div>
    </div>
  )
}
