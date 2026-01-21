import { useEffect } from "react";

export function useErrorTimeout(
  error: string | null,
  setError: (value: string | null) => void
) {
  useEffect(() => {
    if (!error) {
      return;
    }
    const timer = window.setTimeout(() => {
      setError(null);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [error, setError]);
}
