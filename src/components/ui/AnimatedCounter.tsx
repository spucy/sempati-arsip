"use client";

import { animate } from "framer-motion";
import { useEffect, useState } from "react";

export function AnimatedCounter({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const controls = animate(0, target, {
      duration: 1.2,
      ease: "easeOut",
      onUpdate: (latest) => setValue(Math.round(latest)),
    });
    return () => controls.stop();
  }, [target]);

  return (
    <span className="tabular-nums font-bold tracking-tight text-[#0B4A8B]">
      {value.toLocaleString("id-ID")}
      {suffix}
    </span>
  );
}
