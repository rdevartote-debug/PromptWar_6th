"use client";

import { useEffect, useState } from "react";
import { animate, useMotionValue } from "framer-motion";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
}

/**
 * Smoothly animates numeric transitions with tabular-num formatting.
 */
export function AnimatedNumber({ value, decimals = 0 }: AnimatedNumberProps) {
  const motionVal = useMotionValue(value);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(motionVal, value, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
  }, [motionVal, value]);

  return <>{decimals > 0 ? display.toFixed(decimals) : Math.round(display)}</>;
}
