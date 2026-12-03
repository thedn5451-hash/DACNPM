import AppRoutes from "./routes/AppRoutes.jsx";
import AuthProvider from "./context/AuthContext.jsx";
import CartProvider from "./context/CartContext.jsx";
import "./styles/auth.css";
import "./styles/commerce.css";

export default function App() {
  return <AuthProvider><CartProvider><AppRoutes /></CartProvider></AuthProvider>;
}
