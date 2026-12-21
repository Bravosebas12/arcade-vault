import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthError } from "@/features/auth/model/auth";

/**
 * Submit state shared by the auth forms: one request at a time (even on a double click, before
 * React re-renders the disabled button), its error, and the focus on the field that caused it.
 * The task returns an error to show, null when done, or "leaving" to stay busy while the app navigates.
 */
export function useAuthSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<AuthError | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (error?.field) document.getElementById(`auth-${error.field}`)?.focus();
  }, [error]);

  const run = useCallback(async (task: () => Promise<AuthError | null | "leaving">) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    const result = await task();
    if (result === "leaving") return;
    busy.current = false;
    setPending(false);
    setError(result);
  }, []);

  return { pending, error, setError, run };
}
