import { useOutletContext } from "react-router-dom";
import CatalogPage from "./CatalogPage.jsx";
export default function LaptopList() {
  const cart = useOutletContext();
  return <CatalogPage cart={cart}/>;
}
