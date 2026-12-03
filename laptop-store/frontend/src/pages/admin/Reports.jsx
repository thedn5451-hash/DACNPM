import { useCallback, useState } from "react";
import useAdminResource from "../../hooks/useAdminResource.js";
import AdminResource from "../../components/admin/AdminResource.jsx";
import DataTable from "../../components/admin/DataTable.jsx";
import { getReport, exportReport } from "../../services/reportService.js";
import { defaultReportFilters, reportParams, reportMoney, barPercent } from "../../utils/reports.js";
import { getApiErrorMessage } from "../../services/api.js";
import { session } from "../../services/session.js";

const TYPES = [["sales", "Bán hàng & lợi nhuận"], ["purchases", "Nhập hàng"], ["stock", "Tồn kho & chậm luân chuyển"]];
const statusLabels = { pending: "Chờ xác nhận", confirmed: "Đã xác nhận", shipping: "Đang giao", completed: "Hoàn thành", cancelled: "Đã hủy", paid: "Đã thanh toán", unpaid: "Chưa thanh toán", online: "Online", pos: "Tại quầy" };
const formatCount = v => v == null ? "—" : new Intl.NumberFormat("vi-VN").format(v);
const col = (key, label, format) => ({ key, label, ...(format ? { render: r => format(r[key]) } : {}) });
const monetary = (key, label) => col(key, label, reportMoney);
const SALES = [col("id", "Mã đơn"), col("date", "Ngày hoàn tất"), col("channel", "Kênh", v => statusLabels[v] || v), col("method", "Thanh toán"), col("units", "SL"), monetary("subtotal", "Tạm tính"), monetary("discount", "Giảm"), monetary("revenue", "Doanh thu"), monetary("cost", "Giá vốn"), monetary("profit", "LN gộp"), col("coupon", "Mã giảm")];
const PURCHASES = [col("receipt", "Phiếu"), col("date", "Ngày nhận"), col("supplier", "Nhà cung cấp"), col("sku", "SKU"), col("quantity", "SL"), monetary("unit_cost", "Giá nhập"), monetary("value", "Thành tiền")];
const STOCK = [col("sku", "SKU"), col("name", "Tên"), col("category", "Danh mục"), col("active", "SKU hoạt động", v => v ? "Có" : "Không"), col("on_hand", "Thực tế"), col("reserved", "Đã giữ"), col("available", "Có thể bán"), col("opening", "Chưa phân lô"), col("reorder", "Mức đặt lại"), col("low", "Sắp hết", v => v ? "Có" : "—"), col("inconsistent", "Đối soát", v => v ? "Cần kiểm tra" : "Khớp")];
const TOP = [col("sku", "SKU lúc bán"), col("name", "Tên lúc bán"), col("quantity", "Số máy"), monetary("gross", "Giá trị trước giảm")];
const PROMO = [col("code", "Mã"), col("promotion", "Chương trình (tên hiện tại)"), col("orders", "Đơn hoàn tất"), monetary("discount", "Đã giảm"), monetary("revenue", "Doanh thu sau giảm")];
const PAYMENT = [col("method", "Phương thức"), col("status", "Trạng thái", v => statusLabels[v] || v), col("orders", "Số đơn"), monetary("value", "Giá trị đơn")];
const SLOW = [col("sku", "SKU"), col("batch", "Lô"), col("received", "Ngày nhập"), col("days", "Số ngày"), col("threshold", "Ngưỡng"), col("remaining", "Còn lại")];

function Metrics({ values }) {
  return <div className="admin-stats report-metrics">{values.map(([title, value]) => <article className="admin-stat" key={title}><span>{title}</span><strong>{value}</strong></article>)}</div>;
}
export function SalesMetrics({ summary: s }) {
  return <Metrics values={[["Doanh thu đơn hoàn tất", reportMoney(s.revenue)], ["Đơn hoàn tất", formatCount(s.completed_orders)], ["Máy đã bán", formatCount(s.units)], ["Tổng giảm giá", reportMoney(s.discount)], ["Lợi nhuận gộp xác định", reportMoney(s.known_profit)], ["Đơn đủ giá vốn", `${s.costed_orders}/${s.completed_orders}`], ["Doanh thu đủ giá vốn", reportMoney(s.costed_revenue)], ["Giá vốn của các đơn đủ dữ liệu", reportMoney(s.known_cost)]]}/>;
}
function Bars({ rows, field, label, money = true }) {
  const max = rows.reduce((m, r) => BigInt(r[field]) > m ? BigInt(r[field]) : m, 0n);
  return <div className="report-chart" role="group" aria-label={label}>{rows.length ? rows.map((r, i) => <div className="report-bar-row" key={r.id ?? r.period ?? i}><span>{r.period ?? r.label ?? r.sku}</span><div className="report-track" aria-hidden="true"><div className="report-fill" style={{width: `${barPercent(r[field], max)}%`}}/></div><strong>{money ? reportMoney(r[field]) : formatCount(r[field])}</strong></div>) : <p>Không có dữ liệu.</p>}</div>;
}
function Section({ title, children }) { return <section className="admin-panel report-section"><h2>{title}</h2>{children}</section>; }
function PagedTable({ rows, columns, label }) {
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(rows.length / 25) - 1), current = Math.min(page, last);
  return <><DataTable rows={rows.slice(current * 25, (current + 1) * 25)} columns={columns} label={label}/><div className="report-pagination"><span>{rows.length} dòng · Trang {current+1}/{last+1}</span><button type="button" disabled={current===0} onClick={()=>setPage(current-1)}>Trước</button><button type="button" disabled={current===last} onClick={()=>setPage(current+1)}>Sau</button></div></>;
}
function SalesReport({ data }) {
  const s = data.summary;
  return <><SalesMetrics summary={s}/><p className="admin-feedback">Doanh thu theo ngày hoàn tất (nhật ký Fulfill), không phải ngày đặt. {s.unknown_cost_orders} đơn trong kỳ chưa đủ giá vốn; {s.unknown_completion_date_all_time} đơn hoàn tất trong toàn bộ lịch sử chưa xác định ngày hoàn tất, không tính vào kỳ. Lợi nhuận gộp chỉ tính trên đơn đủ giá vốn; không phải lợi nhuận ròng.</p>
    <Section title="Doanh thu theo thời gian"><Bars rows={data.series} field="revenue" label="Doanh thu theo thời gian"/></Section>
    <Section title={`Trạng thái hiện tại của ${s.created_orders} đơn tạo trong kỳ`}><Bars rows={Object.entries(data.statuses).map(([k,v])=>({id:k,label:statusLabels[k],count:v}))} field="count" label="Trạng thái đơn" money={false}/></Section>
    <Section title="COD / PayOS – giá trị đơn tạo trong kỳ"><p>Không bao gồm đơn hủy. Đây không phải dòng tiền theo ngày nhận tiền; đơn COD cũ không có thời điểm thu tiền.</p><Metrics values={[["Giá trị đơn đã thanh toán",reportMoney(s.paid_order_value)],["Giá trị đơn chưa thanh toán",reportMoney(s.unpaid_order_value)]]}/><PagedTable rows={data.payments} columns={PAYMENT} label="Thanh toán"/></Section>
    <Section title="Sản phẩm bán chạy theo số máy"><Bars rows={data.top_products.slice(0,10)} field="quantity" label="10 sản phẩm bán chạy" money={false}/><PagedTable rows={data.top_products} columns={TOP} label="Sản phẩm bán chạy"/></Section>
    <Section title="Hiệu quả mã giảm giá trên đơn hoàn tất"><PagedTable rows={data.promotions} columns={PROMO} label="Khuyến mãi"/></Section>
    <Section title="Chi tiết đơn hoàn tất"><PagedTable rows={data.rows} columns={SALES} label="Báo cáo bán hàng"/></Section></>;
}
function PurchasesReport({ data }) {
  return <><Metrics values={[["Phiếu đã xác nhận", formatCount(data.summary.receipts)], ["Máy đã nhập", formatCount(data.summary.units)], ["Giá trị nhập", reportMoney(data.summary.total)]]}/><p>Chỉ tính phiếu Confirmed theo ngày nhận hàng, không tính nháp hoặc đã hủy.</p><Section title="Giá trị nhập theo thời gian"><Bars rows={data.series} field="value" label="Giá trị nhập"/></Section><Section title="Chi tiết nhập hàng"><PagedTable rows={data.rows} columns={PURCHASES} label="Báo cáo nhập hàng"/></Section></>;
}
function StockReport({ data }) {
  const s = data.summary;
  return <><Metrics values={[["SKU", formatCount(s.products)], ["Tồn thực tế", formatCount(s.on_hand)], ["Đã giữ", formatCount(s.reserved)], ["Có thể bán", formatCount(s.available)], ["SKU dưới hoặc bằng mức đặt lại", formatCount(s.low_stock)], ["Lô chậm luân chuyển", formatCount(s.slow_batches)], ["Giá vốn lô còn hàng", reportMoney(s.known_batch_value)], ["SKU cần đối soát", formatCount(s.inconsistent)]]}/><p>Ảnh chụp tồn hiện tại: {new Date(data.as_of).toLocaleString("vi-VN", {timeZone:"Asia/Ho_Chi_Minh"})}. Không áp dụng bộ lọc thời gian lịch sử. Có {s.missing_stock} SKU thiếu bản ghi kho và {s.unknown_policy_batches} lô chưa có chính sách chậm luân chuyển. Giá vốn lô không bao gồm tồn đầu kỳ chưa phân lô.</p><Section title="Tồn kho theo SKU"><PagedTable rows={data.rows} columns={STOCK} label="Tồn kho"/></Section><Section title="SKU cần nhập thêm"><PagedTable rows={data.rows.filter(r=>r.low)} columns={STOCK} label="Sắp hết hàng"/></Section><Section title="Lô chậm luân chuyển"><PagedTable rows={data.slow} columns={SLOW} label="Hàng chậm luân chuyển"/></Section></>;
}
function ReportResults({ type, fields }) {
  const loader = useCallback(options => getReport(type, fields, options), [type, fields]);
  const resource = useAdminResource(loader);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function download() {
    if (busy) return;
    setBusy(true); setError(""); const epoch = session.read().epoch;
    try {
      const blob = await exportReport(type, fields, {authEpoch:epoch});
      if (session.read().epoch !== epoch) return;
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = `laptopstore-${type}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch (err) { setError(getApiErrorMessage(err)); }
    finally { setBusy(false); }
  }
  return <><div className="report-actions"><button type="button" className="button button--outline" disabled={resource.loading} onClick={resource.refresh}>Tải lại</button><button type="button" className="button" disabled={resource.loading||!resource.data||busy} onClick={download}>{busy?"Đang xuất…":"Xuất CSV"}</button></div>{error && <p role="alert" className="admin-feedback">{error}</p>}<AdminResource resource={resource}>{resource.data && (type==="sales"?<SalesReport data={resource.data}/>:type==="purchases"?<PurchasesReport data={resource.data}/>:<StockReport data={resource.data}/>)}</AdminResource></>;
}
export default function Reports() {
  const [type, setType] = useState("sales");
  const [draft, setDraft] = useState(defaultReportFilters), [applied, setApplied] = useState(defaultReportFilters), [error,setError] = useState("");
  const change = (key,value)=>setDraft(old=>({...old,[key]:value}));
  function apply(e) { e.preventDefault(); try {reportParams(type,draft);setApplied({...draft});setError("");} catch(err){setError(err.message);} }
  return <section className="reports-page"><h1>Báo cáo thống kê</h1><div className="report-tabs" role="group" aria-label="Loại báo cáo">{TYPES.map(([key,label])=><button type="button" key={key} aria-pressed={type===key} onClick={()=>{setType(key);setError("");}}>{label}</button>)}</div>
    {type!=="stock"&&<form className="admin-panel report-filter" onSubmit={apply}><label>Từ ngày<input type="date" required value={draft.start} onChange={e=>change("start",e.target.value)}/></label><label>Đến ngày<input type="date" required value={draft.end} onChange={e=>change("end",e.target.value)}/></label><label>Nhóm<select value={draft.group} onChange={e=>change("group",e.target.value)}><option value="day">Ngày</option><option value="month">Tháng</option><option value="year">Năm</option></select></label>{type==="sales"&&<><label>Thanh toán<select value={draft.method} onChange={e=>change("method",e.target.value)}><option value="">Tất cả</option><option>COD</option><option>PAYOS</option></select></label><label>Kênh<select value={draft.channel} onChange={e=>change("channel",e.target.value)}><option value="">Tất cả</option><option value="online">Online</option><option value="pos">Tại quầy</option></select></label></>}<button type="submit" className="button">Áp dụng</button>{error&&<p role="alert">{error}</p>}</form>}
    {type!=="stock"&&<p className="report-period">Đang xem: {applied.start} – {applied.end} · giờ Việt Nam. {type==="sales"&&`${applied.method||"Mọi phương thức"} / ${applied.channel||"Mọi kênh"}`}</p>}
    <ReportResults key={`${type}:${JSON.stringify(applied)}`} type={type} fields={applied}/></section>;
}
