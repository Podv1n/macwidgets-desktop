import { useEffect, useRef } from "react";

export function useDebounced<T>(value: T, fn: (v: T) => void, delay = 250) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = window.setTimeout(() => fn(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
}
