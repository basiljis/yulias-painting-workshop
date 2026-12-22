import { useEffect, useState, type CSSProperties } from "react";

type Flake = { left: number; size: number; duration: number; delay: number; drift: number; opacity: number };

/** Новогодний снег поверх страницы. Не мешает нажатиям и не показывается тем, кто просил меньше движения. */
export function Snowfall() {
  const [flakes, setFlakes] = useState<Flake[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const count = window.innerWidth < 700 ? 22 : 46;
    setFlakes(Array.from({ length: count }, () => ({
      left: Math.random() * 100,
      size: 3 + Math.random() * 5,
      duration: 9 + Math.random() * 10,
      delay: Math.random() * 18,
      drift: Math.random() * 120 - 60,
      opacity: 0.45 + Math.random() * 0.5,
    })));
  }, []);

  if (!flakes.length) return null;
  return (
    <div className="snowfall" aria-hidden="true" data-testid="snowfall">
      {flakes.map((flake, index) => (
        <span key={index} style={{
          left: `${flake.left}%`, width: `${flake.size}px`, height: `${flake.size}px`, opacity: flake.opacity,
          animationDuration: `${flake.duration}s`, animationDelay: `-${flake.delay}s`, "--snow-drift": `${flake.drift}px`,
        } as CSSProperties} />
      ))}
    </div>
  );
}
