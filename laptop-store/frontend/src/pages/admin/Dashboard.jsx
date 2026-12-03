import { Link } from "react-router-dom";
import useAuth from "../../hooks/useAuth.js";
import { hasAdminScope } from "../../utils/admin.js";
import { getReport } from "../../services/reportService.js";
import { defaultReportFilters } from "../../utils/reports.js";
import { SalesMetrics } from "./Reports.jsx";
import useAdminResource from "../../hooks/useAdminResource.js";
import { getDashboard } from "../../services/adminService.js";
import AdminResource from "../../components/admin/AdminResource.jsx";
import AdminToolbar from "../../components/admin/AdminToolbar.jsx";
import StatCard from "../../components/admin/StatCard.jsx";
const stats = [["products", "Sản phẩm"], ["models", "Mẫu laptop"], ["users", "Tài khoản"], ["stock", "Tồn kho"]];
const monthlyReport = options => getReport("sales", defaultReportFilters(), options);
function BusinessOverview() {
  const report = useAdminResource(monthlyReport);
  return <section className="admin-panel report-section"><h2>Kinh doanh tháng hiện tại</h2><p>Doanh thu theo ngày hoàn tất. Lợi nhuận gộp chỉ tính đơn đủ giá vốn.</p><AdminResource resource={report}>{report.data && <SalesMetrics summary={report.data.summary}/>}</AdminResource><button type="button" className="button button--outline" onClick={report.refresh} disabled={report.loading}>Tải lại số liệu kinh doanh</button> <Link to="/admin/reports">Mở báo cáo chi tiết</Link></section>;
}
export default function Dashboard() {
  const { user } = useAuth();
  const resource = useAdminResource(getDashboard);
  return <section><AdminToolbar title="Tổng quan" onRefresh={resource.refresh} disabled={resource.loading}/><AdminResource resource={resource}><div className="admin-stats">{stats.map(([key,title]) => <StatCard key={key} title={title} value={resource.data?.[key]}/>)}</div><section className="admin-panel"><h2>Hoạt động hệ thống</h2><p>Số liệu được tải trực tiếp từ máy chủ Django.</p></section></AdminResource>{hasAdminScope(user, "reports.read") && <BusinessOverview/>}</section>;
}
