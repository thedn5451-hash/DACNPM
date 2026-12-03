import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import useProducts from "../../hooks/useProducts.js";
import { fieldName, fieldLabel, normalizeOptions, validatePrice, readCatalogFilters, patchCatalogParams, SORT_VALUES } from "../../utils/catalog.js";
import formatCurrency from "../../utils/formatCurrency.js";
import Breadcrumb from "../../components/customer/Breadcrumb.jsx";
import FilterPanel from "../../components/product/FilterPanel.jsx";
import FilterChip from "../../components/product/FilterChip.jsx";
import SortSelect from "../../components/product/SortSelect.jsx";
import Pagination from "../../components/product/Pagination.jsx";
import ProductGrid from "../../components/product/ProductGrid.jsx";
import LoadingSkeleton from "../../components/common/LoadingSkeleton.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";

export default function CatalogPage({ cart, search = false, home = false, children }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = home ? "" : (params.get("q") || "").trim();
  const requestedSort = params.get("sort") || "relevance";
  const sort = home || !SORT_VALUES.includes(requestedSort) ? "relevance" : requestedSort;
  const filters = home ? {} : readCatalogFilters(params);
  const priceError = validatePrice(filters.min_price || "", filters.max_price || "");
  const data = useProducts({ query, filters, sort, enabled: !priceError });
  const [filterOpen, setFilterOpen] = useState(false);
  const filterButton = useRef(null);
  useEffect(() => {
    if (!filterOpen) return;
    const media = window.matchMedia("(max-width: 767px)");
    const panel = document.getElementById("catalog-filters");
    const trigger = filterButton.current;
    const oldOverflow = document.body.style.overflow;
    if (!media.matches) { setFilterOpen(false); return; }
    document.body.style.overflow = "hidden";
    panel?.querySelector(".filter-close")?.focus();
    function close(event) {
      if (event.key === "Escape") setFilterOpen(false);
      if (event.key === "Tab" && panel) {
        const controls = [...panel.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled)")].filter(el => el.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (first && last && ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last))) {
          event.preventDefault(); (event.shiftKey ? last : first).focus();
        }
      }
    }
    const resize = () => { if (!media.matches) setFilterOpen(false); };
    document.addEventListener("keydown", close);
    media.addEventListener("change", resize);
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener("keydown", close); media.removeEventListener("change", resize); if (media.matches) trigger?.focus(); };
  }, [filterOpen]);
  function change(patch) {
    const next = patchCatalogParams(home ? "" : params, patch);
    if (home) navigate(`/laptops${next.size ? `?${next}` : ""}`);
    else setParams(next);
  }
  function clear() {
    if (home) navigate("/laptops");
    else { const next = new URLSearchParams(); if (query) next.set("q", query); setParams(next); }
  }
  function chipLabel(name, value) {
    if (name === "min_price" || name === "max_price") return `${fieldLabel(name)}: ${validatePrice(value, "") ? value : formatCurrency(Number(value))}`;
    const field = data.filterFields.find(entry => fieldName(entry) === name) || name;
    const label = normalizeOptions(data.facets[name] || data.facets[`${name}s`]).find(option => option.value === value)?.label || value;
    return `${fieldLabel(field)}: ${label}`;
  }
  const title = home ? "Khám phá laptop" : search && query ? `Kết quả tìm kiếm: “${query}”` : "Danh sách laptop";
  return <>
    {children?.(data)}
    <section className="products-section react-catalog" id="products"><div className="page-width">
      {!home && <Breadcrumb items={[{ label: search && query ? "Laptop" : title, to: search && query ? "/laptops" : undefined }, ...(search && query ? [{ label: `Tìm kiếm: ${query}` }] : [])]}/>}
      <div className="section-heading product-heading"><div><span className="section-kicker">SẢN PHẨM</span><h2>{title}</h2></div><span className="stock-note">Dữ liệu từ hệ thống</span></div>
      <div className="catalog-layout">
        {filterOpen && <button className="react-filter-backdrop" type="button" aria-label="Đóng bộ lọc" onClick={() => setFilterOpen(false)}/>}
        <FilterPanel fields={data.filterFields} facets={data.facets} filters={filters} onChange={change} onClear={clear} open={filterOpen} onClose={() => setFilterOpen(false)}/>
        <div className="catalog-main" aria-busy={data.loading && !priceError}>
          <div className="catalog-toolbar"><div><button type="button" className="button button--outline mobile-filter-button" ref={filterButton} aria-controls="catalog-filters" aria-expanded={filterOpen} onClick={() => setFilterOpen(true)}>Bộ lọc</button><span role="status" aria-live="polite">{priceError ? "Khoảng giá không hợp lệ" : data.loading && !data.items.length ? "Đang tải dữ liệu" : data.error && !data.items.length ? "Không tải được dữ liệu" : data.count === null ? `${data.items.length} sản phẩm` : `${data.count} sản phẩm`}</span></div><SortSelect options={data.sortOptions} value={sort} onChange={value => change({ sort: value })}/></div>
          <div className="active-filters">{Object.entries(filters).flatMap(([name, values]) => (Array.isArray(values) ? values : [values]).map(value => <FilterChip key={`${name}:${value}`} label={chipLabel(name, value)} onRemove={() => change({ [name]: Array.isArray(values) ? values.filter(v => v !== value) : "" })}/>))}</div>
          {priceError ? <ErrorMessage title="Khoảng giá không hợp lệ" message={priceError}/> : <>
            {data.loading && !data.items.length && <LoadingSkeleton cards/>}
            {data.items.length > 0 && <ProductGrid products={data.items} {...cart}/>}
            {data.error && <ErrorMessage message={data.error} onRetry={data.retry}/>}
            {!data.loading && !data.error && !data.items.length && <EmptyState onAction={query && !Object.keys(filters).length ? () => navigate("/laptops") : clear} actionLabel={query && !Object.keys(filters).length ? "Xem tất cả laptop" : "Xóa bộ lọc"}/>}
            {data.items.length > 0 && <Pagination shown={data.items.length} count={data.count} hasMore={data.next} loading={data.loading} error={data.error} onLoadMore={data.loadMore}/>}
          </>}
        </div>
      </div>
    </div></section>
  </>;
}
