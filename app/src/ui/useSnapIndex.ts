import { useCallback, useRef, useState } from "react";

/** Tracks which full-height slide of a scroll-snap container is on screen. */
export function useSnapIndex(initial = 0) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initial);
  const frame = useRef(0);
  const onScroll = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el || el.clientHeight === 0) return;
      setIndex(Math.round(el.scrollTop / el.clientHeight));
    });
  }, []);
  const scrollTo = useCallback((i: number, smooth = true) => {
    const el = ref.current;
    if (el) el.scrollTo({ top: i * el.clientHeight, behavior: smooth ? "smooth" : "instant" });
  }, []);
  return { ref, index, onScroll, scrollTo };
}
