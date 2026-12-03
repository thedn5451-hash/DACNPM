import { useRef, useState } from "react";
import { getApiErrorMessage } from "../services/api.js";

export default function useAuthForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const lock = useRef(false);
  async function submit(action) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setSuccess("");
    try { const message = await action(); if (typeof message === "string") setSuccess(message); }
    catch (err) { setError(getApiErrorMessage(err)); }
    finally { lock.current = false; setBusy(false); }
  }
  return { busy, error, success, submit };
}
