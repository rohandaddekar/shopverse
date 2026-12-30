import { useEffect, useEffectEvent, useRef } from "react";

// An invisible line at the end of the list. Calls onVisible when it comes
// near the screen, so the next products load before the user gets there.
export function LoadMoreTrigger({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // Always calls the newest onVisible, without restarting the effect.
  const handleVisible = useEffectEvent(onVisible);

  useEffect(() => {
    if (!ref.current) return;

    // Built into the browser: it tells us when an element enters the screen.
    // No scroll listener, which would run on every single scroll event.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) handleVisible();
      },
      // Count as visible already 600px below the bottom of the screen.
      { rootMargin: "0px 0px 600px 0px" },
    );
    observer.observe(ref.current);

    return () => observer.disconnect();
  }, []);

  return <div ref={ref} aria-hidden className="h-px" />;
}
