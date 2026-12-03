export default function StatusBadge({ active }) {
  return <span className={`status-pill${active === false ? " off" : ""}`}>{active === true ? "Đang hoạt động" : active === false ? "Ngừng hoạt động" : "Chưa xác định"}</span>;
}
