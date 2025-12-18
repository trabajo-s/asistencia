"use client";

import { useEffect, useRef } from "react";

export default function Toast({ msg }: { msg: string }) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const tRef = useRef<number | null>(null);

  useEffect(() => {
    const el = divRef.current;
    if (!el) return;

    if (!msg) {
      el.classList.remove("on");
      return;
    }

    el.textContent = msg;
    el.classList.add("on");

    if (tRef.current !== null) {
      clearTimeout(tRef.current);
    }

    tRef.current = window.setTimeout(() => {
      el.classList.remove("on");
    }, 1400);

    return () => {
      if (tRef.current !== null) {
        clearTimeout(tRef.current);
      }
    };
  }, [msg]);

  return <div ref={divRef} className="as-toast" />;
}
