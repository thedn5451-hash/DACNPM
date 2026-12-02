import { useEffect, useState } from "react";
import { getProducts } from "../services/productService.js";
import { getApiErrorMessage } from "../services/api.js";
import { mergeProducts } from "../utils/catalog.js";

const initial = { items: [], count: null, next: false, facets: {}, filterFields: [], sortOptions: [], loading: true, error: "", page: 1 };
export default function useProducts({ query = "", filters = {}, sort = "relevance", enabled = true }) {
  const filterKey = JSON.stringify(filters);
  const key = JSON.stringify([query, filterKey, sort, enabled]);
  const [request, setRequest] = useState({ key, page: 1, attempt: 0 });
  if (request.key !== key) setRequest({ key, page: 1, attempt: 0 });
  const page = request.key === key ? request.page : 1;
  const attempt = request.key === key ? request.attempt : 0;
  const [result, setResult] = useState({ key: "", ...initial });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let active = true;
    setResult(prev => ({ ...(page > 1 && prev.key === key ? prev : { ...initial, facets: prev.facets, filterFields: prev.filterFields, sortOptions: prev.sortOptions }), key, page, loading: true, error: "" }));
    getProducts({ query, filters: JSON.parse(filterKey), sort, page }, { signal: controller.signal })
      .then(data => {
        if (active) setResult(prev => ({ ...data, key, page, items: page > 1 && prev.key === key ? mergeProducts(prev.items, data.items) : data.items, loading: false, error: "" }));
      })
      .catch(error => {
        if (active && !controller.signal.aborted) setResult(prev => ({ ...prev, loading: false, error: getApiErrorMessage(error) }));
      });
    return () => { active = false; controller.abort(); };
  }, [key, query, filterKey, sort, page, attempt, enabled]);
  const current = result.key === key ? result : { ...initial, facets: result.facets, filterFields: result.filterFields, sortOptions: result.sortOptions };
  return {
    ...current,
    loadMore: () => { if (!current.loading && !current.error && current.next) setRequest({ key, page: page + 1, attempt: 0 }); },
    retry: () => setRequest({ key, page, attempt: attempt + 1 })
  };
}
