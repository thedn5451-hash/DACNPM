import { useContext } from "react";
import { CartContext } from "../context/cartContextValue.js";
export default function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart phải nằm trong CartProvider.");
  return value;
}
