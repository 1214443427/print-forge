import { useEffect, useState } from "react";

export function useSmoothReveal(total: number, streamed: boolean) {
  const [shown, setShown] = useState(streamed ? 0 : total);

  useEffect(() => {
    if (shown >= total) return;
    const animation = requestAnimationFrame(() => {
      const backlog = total - shown;
      setShown(Math.min(total, shown + Math.max(2, Math.ceil(backlog / 15))));
    });
    return () => cancelAnimationFrame(animation);
  }, [shown, total]);

  return shown;
}
