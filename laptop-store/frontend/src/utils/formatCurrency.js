export default function formatCurrency(value) {
  return Number.isFinite(value) ? new Intl.NumberFormat("vi-VN").format(value) + "₫" : "Giá chưa được cung cấp";
}
