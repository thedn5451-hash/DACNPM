
import { useEffect, useState } from 'react'
import { UserRound, Mail, ShieldCheck, ArrowLeft, LogOut } from 'lucide-react'
import { getProfile } from '../services/api'
import './Profile.css'

function Profile({ onBack, onLogout }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const loadProfile = async () => {
      try {
        const response = await getProfile()
        if (active) {
          setUser(response.data)
        }
      } catch {
        if (active) {
          setError('Không thể tải thông tin tài khoản. Vui lòng đăng nhập lại.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [])

  return (
    <main className="profile-page">
      <div className="profile-container">
        <button className="profile-back" type="button" onClick={onBack}>
          <ArrowLeft size={20} />
          Quay lại trang chủ
        </button>

        <div className="profile-heading">
          <div className="profile-heading-icon">
            <UserRound size={30} />
          </div>
          <div>
            <h1>Tài khoản của tôi</h1>
            <p>Quản lý thông tin cá nhân tại LaptopStore.</p>
          </div>
        </div>

        {loading ? (
          <div className="profile-card">
            <p>Đang tải thông tin tài khoản...</p>
          </div>
        ) : error ? (
          <div className="profile-card">
            <p className="profile-error">{error}</p>
          </div>
        ) : (
          <div className="profile-card">
            <div className="profile-avatar">
              <UserRound size={42} />
            </div>

            <h2>{user?.username || 'Khách hàng'}</h2>
            <p className="profile-subtitle">Thành viên LaptopStore</p>

            <div className="profile-info">
              <div className="profile-info-row">
                <UserRound size={21} />
                <div>
                  <span>Tên đăng nhập</span>
                  <strong>{user?.username || 'Chưa cập nhật'}</strong>
                </div>
              </div>

              <div className="profile-info-row">
                <Mail size={21} />
                <div>
                  <span>Email</span>
                  <strong>{user?.email || 'Chưa cập nhật'}</strong>
                </div>
              </div>

              <div className="profile-info-row">
                <ShieldCheck size={21} />
                <div>
                  <span>Vai trò</span>
                  <strong>{user?.role || 'Khách hàng'}</strong>
                </div>
              </div>
            </div>

            <button
              className="profile-logout"
              type="button"
              onClick={onLogout}
            >
              <LogOut size={20} />
              Đăng xuất
            </button>
          </div>
        )}
      </div>
    </main>
  )
}

export default Profile
