import { useEffect, useMemo, useSyncExternalStore } from "react";
import { CartContext } from "./cartContextValue.js";
import { createCartStore } from "./cartStore.js";
import useAuth from "../hooks/useAuth.js";
import * as service from "../services/cartService.js";
import * as orders from "../services/orderService.js";
import { session } from "../services/session.js";
import { getApiErrorMessage } from "../services/api.js";
import { canCheckout, EMPTY_CART } from "../utils/cart.js";

const idle = { ...EMPTY_CART, loading: true, busy: false, verified: false, error: "", notice: null, guestCount: 0, guestItems: [], mergeError: "", checkoutUncertain: false };
const emptySubscribe = () => () => {};
const idleSnapshot = () => idle;
export default function CartProvider({ children }) {
  const auth = useAuth();
  const mode = auth.status === "authenticated" ? "account" : auth.status === "anonymous" ? "guest" : null;
  const epoch = session.read().epoch;
  const userId = auth.user?.id;
  const autoMerge = auth.source === "login";
  const store = useMemo(() => mode ? createCartStore({
    mode, epoch, autoMerge, isCurrent: () => session.read().epoch === epoch,
    storage: { getItem: key => window.localStorage.getItem(key), setItem: (key, value) => window.localStorage.setItem(key, value) }, service, orders, errorMessage: error => {
      const path = error?.config?.url || "";
      const data = error?.response?.data;
      if (error?.response?.status === 404 && path.startsWith("/api/cart") && (!data || typeof data === "string")) return "API giỏ hàng không tìm thấy (404). Kiểm tra route backend /api/cart trước khi thử lại.";
      return getApiErrorMessage(error);
    }
  }) : null, [mode, epoch, autoMerge]);
  const state = useSyncExternalStore(store?.subscribe ?? emptySubscribe, store?.getSnapshot ?? idleSnapshot);
  useEffect(() => {
    if (!store) return;
    store.start();
    const onStorage = e => { if (e.key === "guest_cart") store.refresh(); };
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener("storage", onStorage); store.stop(); };
  }, [store]);
  const quantity = mode === "guest" ? state.guestCount : state.items.reduce((n,i) => n + i.quantity, 0);
  const value = {
    ...state, mode, userId, ready: Boolean(store), totalQuantity: quantity, totalAmount: state.total,
    canCheckout: Boolean(store && state.verified && !state.busy && !state.checkoutUncertain && (mode === "guest" || !state.guestCount) && canCheckout(state)),
    refresh: store?.refresh, retryMerge: store?.retryMerge, addToCart: store?.addToCart,
    updateQuantity: store?.updateQuantity, removeItem: store?.removeItem, clearCart: store?.clearCart,
    placeOrder: store?.placeOrder, acknowledgeUncertain: store?.acknowledgeUncertain, dismissNotice: store?.dismissNotice
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
