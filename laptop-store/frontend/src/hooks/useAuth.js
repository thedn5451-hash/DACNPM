import { useContext } from "react";
import { AuthContext } from "../context/authContextValue.js";
export default function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth phải nằm trong AuthProvider.");
  return auth;
}
