const DEFAULT_API_BASE = "http://127.0.0.1:8000";

export function normalizeApiBase(value) {
  const raw = String(value || DEFAULT_API_BASE).trim();
  const url = new URL(raw || DEFAULT_API_BASE);

  if (!["http:", "https:"].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error("VITE_API_BASE_URL phải là URL HTTP(S) hợp lệ, không chứa thông tin đăng nhập, query hoặc hash.");
  }

  // Tương thích với cấu hình cũ có /api ở cuối.
  const path = url.pathname.replace(/\/+$/, "").replace(/\/api$/, "");
  return `${url.origin}${path}`;
}

export function getApiBase() {
  return normalizeApiBase(
    import.meta.env?.VITE_API_BASE_URL ||
    globalThis.window?.LAPTOPIA_API_BASE ||
    DEFAULT_API_BASE
  );
}
