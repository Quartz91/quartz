import { useMemo } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion.js';

export function Sakura() {
  const reducedMotion = useReducedMotion();
  const petals = useMemo(() => {
    if (reducedMotion) return [];

    const count = window.innerWidth <= 640 ? 12 : 18;
    return Array.from({ length: count }, (_, index) => {
      const size = 8 + Math.random() * 10;
      return {
        id: index,
        style: {
          left: `${Math.random() * 100}vw`,
          width: `${size}px`,
          height: `${size}px`,
          animationDuration: `${6 + Math.random() * 8}s`,
          animationDelay: `${Math.random() * 10}s`
        }
      };
    });
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return petals.map((petal) => (
    <div
      className="sakura"
      aria-hidden="true"
      style={petal.style}
      key={petal.id}
    />
  ));
}
