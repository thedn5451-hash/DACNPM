import { useState } from "react";
import { getApiBase } from "../../config/env.js";

const fallback = "/images/product-placeholder.svg";
function imageUrl(src) {
  if (!src || typeof src !== "string") return fallback;
  try {
    const url = new URL(src, `${getApiBase()}/`);
    return ["http:", "https:"].includes(url.protocol) ? url.href : fallback;
  } catch { return fallback; }
}
function Image({ url, alt, className, eager }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  return <img className={`${className || ""} product-img${loaded ? " is-loaded" : ""}`} src={failed ? fallback : url} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onLoad={() => setLoaded(true)} onError={() => { if (!failed && url !== fallback) { setFailed(true); setLoaded(false); } else setLoaded(true); }} />;
}
export default function ProductImage({ src, ...props }) {
  const url = imageUrl(src);
  return <Image key={url} url={url} {...props} />;
}
