import { useCallback, useEffect, useRef, useState } from "react";
import { getApiErrorMessage } from "../services/api.js";
import { session } from "../services/session.js";

export default function useAdminResource(loader) {
  const epoch = session.read().epoch;
  const [state, setState] = useState({ data: null, loading: true, error: "", epoch });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => { setState({ data: null, loading: true, error: "", epoch }); setRevision(n => n + 1); }, [epoch]);
  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    setState({ data: null, loading: true, error: "", epoch });
    loader({ signal: controller.signal, authEpoch: epoch }).then(data => {
      if (current && session.read().epoch === epoch) setState({ data, loading: false, error: "", epoch });
    }).catch(error => {
      if (current && !controller.signal.aborted && session.read().epoch === epoch) setState({ data: null, loading: false, error: getApiErrorMessage(error), epoch });
    });
    return () => { current = false; controller.abort(); };
  }, [loader, revision, epoch]);
  return { ...(state.epoch === epoch ? state : { data: null, loading: true, error: "" }), refresh };
}

// Serialize writes within each management page. The shared Axios client never
// automatically repeats mutations after a refresh-token response.
export function useAdminMutation(onSuccess) {
  const lock = useRef(false);
  const mounted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function run(action) {
    if (lock.current || uncertain) return false;
    lock.current = true;
    const epoch = session.read().epoch;
    setBusy(true); setError("");
    try {
      await action({ authEpoch: epoch });
      if (mounted.current && session.read().epoch === epoch) onSuccess();
      return true;
    } catch (err) {
      if (mounted.current && session.read().epoch === epoch) {
        const ambiguous = Boolean((err?.request && !err?.response) || err?.response?.status >= 500);
        setUncertain(ambiguous);
        setError(getApiErrorMessage(err) + (ambiguous ? " Kết quả thao tác chưa chắc chắn; hãy đóng hộp thoại và tải lại danh sách trước khi thử lại." : ""));
      }
      return false;
    } finally { lock.current = false; if (mounted.current) setBusy(false); }
  }
  return { busy, error, uncertain, run, reset: () => { setError(""); setUncertain(false); } };
}
