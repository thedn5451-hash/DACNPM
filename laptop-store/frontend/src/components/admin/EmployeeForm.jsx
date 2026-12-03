import AdminForm from "./AdminForm.jsx";
export default function EmployeeForm({ customer = false, ...props }) {
  return <AdminForm {...props} title={customer?"Tạo tài khoản khách hàng":"Tạo tài khoản nhân viên"} submitLabel={customer?"Tạo khách hàng":"Tạo nhân viên"}>
    <label>Tên đăng nhập<input name="username" autoComplete="off" required minLength={3} maxLength={150}/></label>
    <label>Email<input name="email" type="email" maxLength={254}/></label>
    <label>Họ<input name="last_name" maxLength={150}/></label>
    <label>Tên<input name="first_name" maxLength={150}/></label>
    <label>Mật khẩu<input name="password" type="password" autoComplete="new-password" required minLength={8}/></label>
    <p>Vai trò: {customer?"Khách hàng (Customer)":"Nhân viên (Employee)"}</p>
  </AdminForm>;
}
