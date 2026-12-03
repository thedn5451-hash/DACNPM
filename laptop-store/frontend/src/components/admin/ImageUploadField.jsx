import { useRef, useState } from "react";
import { uploadProductImage } from "../../services/adminService.js";
import { getApiErrorMessage } from "../../services/api.js";

export default function ImageUploadField({ multiple = false, initial, busy, onBusy }) {
  const [value, setValue] = useState(initial || "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const input = useRef(null);
  async function upload() {
    if (lock.current || busy) return;
    const file = input.current?.files?.[0];
    if (!file) { setError("Chọn một ảnh trước khi tải."); return; }
    if (multiple && value.split(/\r?\n/).filter(v => v.trim()).length >= 12) { setError("Đã đạt giới hạn 12 ảnh."); return; }
    lock.current = true; onBusy(true); setError(""); setNotice("");
    try {
      const url = await uploadProductImage(file);
      if (!multiple && url.length > 200) throw new Error("URL ảnh vượt giới hạn của mẫu laptop. Dùng URL ngắn hơn.");
      setValue(old => multiple ? [...new Set([...old.split(/\r?\n/).map(v => v.trim()).filter(Boolean), url])].join("\n") : url);
      setNotice("Ảnh đã tải lên. Nhấn Lưu để liên kết ảnh với sản phẩm.");
      if (input.current) input.current.value = "";
    } catch (e) { setError(getApiErrorMessage(e)); }
    finally { lock.current = false; onBusy(false); }
  }
  return <div className="admin-image-upload"><label>{multiple ? "Ảnh riêng biến thể (tối đa 12 URL, mỗi dòng một URL)" : "URL hình ảnh"}{multiple ? <textarea name="image_urls" rows={4} value={value} onChange={e=>setValue(e.target.value)}/> : <input name="image_url" type="url" maxLength={200} value={value} onChange={e=>setValue(e.target.value)} placeholder="https://…"/>}</label>
    <label>Ảnh JPEG / PNG / WebP (≤ 5 MB)<input ref={input} type="file" accept="image/jpeg,image/png,image/webp"/></label>
    <button type="button" className="button button--outline" disabled={busy} onClick={upload}>{busy ? "Đang xử lý…" : "Tải ảnh lên Cloudinary"}</button>
    {error && <p role="alert" className="admin-error">{error}</p>}{notice && <p role="status" className="admin-success">{notice}</p>}
    <small>Ảnh đầu tiên là ảnh chính. Xóa URL để gỡ liên kết, không xóa file trên Cloudinary.</small></div>;
}
