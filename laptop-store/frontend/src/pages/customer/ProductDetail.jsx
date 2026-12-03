import { Link, useNavigate, useOutletContext, useParams, useLocation } from "react-router-dom";
import useProductDetail from "../../hooks/useProductDetail.js";
import Breadcrumb from "../../components/customer/Breadcrumb.jsx";
import ProductGallery from "../../components/product/ProductGallery.jsx";
import ProductReviews from "../../components/review/ProductReviews.jsx";
import ProductInfo from "../../components/product/ProductInfo.jsx";
import LoadingSkeleton from "../../components/common/LoadingSkeleton.jsx";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import { resolveVariant, variantId, initialVariantIndex } from "../../utils/catalog.js";

function DetailContent({ product, cart }) {
  const navigate = useNavigate();
  const location = useLocation();
  const index = initialVariantIndex(product);
  function setIndex(i) {
    const id = variantId(product.variants[i]);
    if (id && id !== product.id) navigate(`/laptops/${encodeURIComponent(id)}`, { replace: true, state: location.state });
  }
  const variant = product.variants[index];
  const selected = resolveVariant(product, variant);
  const validVariant = !product.variants.length || (Boolean(variantId(variant)) && variantId(variant) === product.id);
  return <div className="react-detail-grid"><ProductGallery key={`${product.id}:${index}`} images={selected.images} name={selected.name}/><ProductInfo product={product} selected={selected} selectedIndex={index} onVariantChange={setIndex} validVariant={validVariant} cart={cart}/></div>;
}
export default function ProductDetail() {
  const { id } = useParams();
  const cart = useOutletContext();
  const location = useLocation();
  const back = typeof location.state?.catalogPath === "string" && /^\/(?:laptops|search)(?:\?|$)/.test(location.state.catalogPath) ? location.state.catalogPath : "/laptops";
  const { product, loading, error, retry, notFound } = useProductDetail(id);
  return <section className="react-detail page-width"><Breadcrumb items={[{ label: "Laptop", to: "/laptops" }, { label: product?.name || "Chi tiết laptop" }]}/><Link className="text-link" to={back}>← Quay lại danh sách</Link>
    {loading && <LoadingSkeleton message="Đang tải chi tiết sản phẩm…"/>}
    {error && <ErrorMessage title={notFound ? "Laptop không còn hiển thị" : "Không tải được thông tin laptop."} message={error} onRetry={notFound ? undefined : retry}/>}
    {product && <><DetailContent key={product.id} product={product} cart={cart}/><ProductReviews key={product.id} productId={product.id}/></>}
  </section>;
}
