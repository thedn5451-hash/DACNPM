import { useEffect, useState } from "react";
import { session } from "../services/session.js";
import { getApiErrorMessage } from "../services/api.js";
import useAuth from "./useAuth.js";
const initial = { data: null, loading: true, error: "" };
export default function useOrderRequest(loader, key) {
  const { isAuthenticated, user } = useAuth();
  const epoch = session.read().epoch;
  const requestKey = JSON.stringify([key, user?.id, epoch]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ ...initial, key: "" });
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    const controller = new AbortController();
    setResult({ ...initial, key: requestKey });
    loader({ signal: controller.signal, authEpoch: epoch }).then(data => {
      if (active && session.read().epoch === epoch) setResult({ data, loading: false, error: "", key: requestKey });
    }).catch(error => {
      if (active && !controller.signal.aborted && session.read().epoch === epoch) setResult({ data: null, loading: false, error: getApiErrorMessage(error), key: requestKey });
    });
    return () => { active = false; controller.abort(); };
  }, [loader, requestKey, attempt, epoch, isAuthenticated]);
  return { ...(result.key === requestKey ? result : initial), retry: () => setAttempt(n => n + 1) };
}
