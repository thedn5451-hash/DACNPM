import { statusLabel } from "../../utils/orders.js";
export default function OrderStatus({ status }) {
  const type = ["completed", "cancelled", "canceled", "shipping", "confirmed", "pending"].includes(status?.toLowerCase()) ? status.toLowerCase() : "unknown";
  return <span className={`react-order-status react-order-status--${type}`}>{statusLabel(status)}</span>;
}
