import { useEffect, useState } from "react";
import { getProductDetail } from "../services/productService.js";
import { getApiErrorMessage } from "../services/api.js";

export default function useProductDetail(id) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ id: null, loading: true, product: null, error: "" });
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setResult({ id, loading: true, product: null, error: "" });
    getProductDetail(id, { signal: controller.signal })
      .then(product => { if (active) setResult({ id, loading: false, product, error: "" }); })
      .catch(error => { if (active && !controller.signal.aborted) setResult({ id, loading: false, product: null, error: getApiErrorMessage(error), notFound: error.response?.status === 404 }); });
    return () => { active = false; controller.abort(); };
  }, [id, attempt]);
  return { ...(result.id === id ? result : { loading: true, product: null, error: "" }), retry: () => setAttempt(n => n + 1) };
}
