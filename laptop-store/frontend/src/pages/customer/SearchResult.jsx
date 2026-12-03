import { Navigate, useLocation, useOutletContext } from "react-router-dom";
import CatalogPage from "./CatalogPage.jsx";
export default function SearchResult() {
  const cart = useOutletContext();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  if (!(params.get("q") || "").trim()) {
    params.delete("q");
    return <Navigate replace to={`/laptops${params.size ? `?${params}` : ""}`}/>;
  }
  return <CatalogPage cart={cart} search/>;
}
