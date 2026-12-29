import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion.js';

export function SkillBar({ label, value }) {
  const reducedMotion = useReducedMotion();
  const barRef = useRef(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (reducedMotion || !('IntersectionObserver' in window)) {
      setRevealed(true);
      return undefined;
    }

    const bar = barRef.current;
    if (!bar) return undefined;

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setRevealed(true);
      observer.disconnect();
    }, { threshold: 0.4 });

    observer.observe(bar);
    return () => observer.disconnect();
  }, [reducedMotion]);

  return (
    <div className="skill">
      <div className="skill-head">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="skill-bar" ref={barRef}>
        <div
          className="skill-fill"
          data-width={`${value}%`}
          style={{ width: revealed ? `${value}%` : '0%' }}
        />
      </div>
    </div>
  );
}
