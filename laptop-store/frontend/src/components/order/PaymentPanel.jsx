import { useRef, useState, useEffect } from "react";
import { paymentAction } from "../../services/orderService.js";
import { getApiErrorMessage } from "../../services/api.js";
import { session } from "../../services/session.js";
export default function PaymentPanel({id,onRefresh}) {
  const [busy,setBusy]=useState(false), [data,setData]=useState(null), [error,setError]=useState("");
  const lock=useRef(false), mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  async function run(action) {
    if(lock.current)return;lock.current=true;setBusy(true);setError("");setData(null);
    const epoch=session.read().epoch;
    try {
      const result=await paymentAction(id,action,{authEpoch:epoch});
      if(mounted.current&&session.read().epoch===epoch){setData(result);if(result.status==="paid")onRefresh();}
    }catch(e){if(mounted.current&&session.read().epoch===epoch)setError(getApiErrorMessage(e));}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
  }
  return <article className="react-order-items"><h2>Thanh toán PayOS</h2><p>Không chuyển khoản hai lần. Chỉ hệ thống xác nhận thanh toán sau khi đối soát với PayOS; việc quay lại từ trang thanh toán không tự đánh dấu đã trả tiền.</p><div className="react-payment-actions"><button type="button" className="button button--primary" disabled={busy} onClick={()=>run("link")}>Lấy liên kết thanh toán</button><button type="button" className="button button--outline" disabled={busy} onClick={()=>run("status")}>Kiểm tra thanh toán</button></div>{busy&&<p>Đang kết nối PayOS…</p>}{error&&<p role="alert" className="react-cart-warning">{error}</p>}{data&&<><p>Trạng thái cổng thanh toán: {data.provider_status||"Chưa tạo liên kết"}</p>{data.checkout_url&&<a className="button button--primary" href={data.checkout_url} rel="noreferrer">Mở trang PayOS</a>}</>}</article>;
}
