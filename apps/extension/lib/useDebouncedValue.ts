import { useEffect, useState } from 'react';

/**
 * Returns `value` once it has stayed unchanged for `delayMs`, resetting the
 * timer whenever the value changes. Used to avoid searching on every keystroke.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
