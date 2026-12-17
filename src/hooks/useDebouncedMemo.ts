import { useEffect, useRef, useState, type DependencyList } from 'react';

export interface DebouncedMemoResult<T> {
  value: T;
  pending: boolean;
}

/**
 * Menunda komputasi berat (konvolusi, DCT, dll.) beberapa milidetik setelah
 * slider berhenti bergerak. Nilai lama tetap ditampilkan dengan indikator
 * "memproses" agar UI tidak terasa macet.
 */
export function useDebouncedMemo<T>(
  factory: () => T,
  deps: DependencyList,
  delay = 140,
): DebouncedMemoResult<T> {
  const [state, setState] = useState<DebouncedMemoResult<T>>(() => ({
    value: factory(),
    pending: false,
  }));
  const factoryRef = useRef(factory);
  factoryRef.current = factory;

  useEffect(() => {
    setState((previous) => ({ ...previous, pending: true }));
    const timeout = window.setTimeout(() => {
      const value = factoryRef.current();
      setState({ value, pending: false });
    }, delay);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
