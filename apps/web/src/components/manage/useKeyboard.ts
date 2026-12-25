import { useEffect, useState } from "react";

/** Height of a phone's on-screen keyboard, 0 when it is closed. What is fixed to the bottom would hide behind it. */
export function useKeyboard(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const measure = () => {
      const hidden = window.innerHeight - view.height - view.offsetTop;
      setHeight(view.scale === 1 && hidden > 120 ? Math.round(hidden) : 0);
    };
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  }, []);
  return height;
}
