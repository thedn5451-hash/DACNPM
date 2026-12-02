import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";

export default function SearchBar({ query }) {
  const navigate = useNavigate();
  const location = useLocation();
  const input = useRef(null);
  const [value, setValue] = useState(query);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    function shortcut(event) {
      if (event.key === "Escape") setOpen(false);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setOpen(true); requestAnimationFrame(() => input.current?.focus());
      }
    }
    function dismiss(event) { if (!input.current?.closest("form")?.contains(event.target)) setOpen(false); }
    document.addEventListener("keydown", shortcut);
    document.addEventListener("pointerdown", dismiss);
    return () => { document.removeEventListener("keydown", shortcut); document.removeEventListener("pointerdown", dismiss); };
  }, []);
  function submit(event) {
    event.preventDefault();
    if (!open && window.matchMedia("(max-width: 767px)").matches) {
      setOpen(true);
      requestAnimationFrame(() => input.current?.focus());
      return;
    }
    const q = value.trim();
    // Không phát request khi gõ từng ký tự; Enter/nút tìm kiếm theo DOCX.
    const params = new URLSearchParams(["/search", "/laptops"].includes(location.pathname) ? location.search : "");
    params.delete("page");
    if (q) params.set("q", q); else params.delete("q");
    navigate(`${q ? "/search" : "/laptops"}${params.size ? `?${params}` : ""}`);
    setOpen(false);
  }
  return <form className={`header-search${open ? " is-open" : ""}`} role="search" onSubmit={submit}>
    <button className="search-icon search-submit" type="submit" aria-label="Tìm kiếm"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg></button>
    <input ref={input} type="search" maxLength={200} placeholder="Bạn cần tìm gì?" aria-label="Tìm sản phẩm" value={value} onChange={e => setValue(e.target.value)} onFocus={() => setOpen(true)} />
    <kbd>Ctrl K</kbd>
  </form>;
}
