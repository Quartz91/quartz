import { useEffect, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion.js';

const TEXTS = ['全栈开发者', '用代码描绘幻想世界 ✨', 'Quartz'];

export function TypingText() {
  const reducedMotion = useReducedMotion();
  const [text, setText] = useState('');

  useEffect(() => {
    if (reducedMotion) {
      setText(TEXTS[0]);
      return undefined;
    }

    let textIndex = 0;
    let characterIndex = 0;
    let deleting = false;
    let timer = 0;
    let cancelled = false;

    function tick() {
      if (cancelled) return;
      const current = TEXTS[textIndex];

      if (!deleting) {
        characterIndex += 1;
        setText(current.slice(0, characterIndex));

        if (characterIndex === current.length) {
          deleting = true;
          timer = window.setTimeout(tick, 1600);
          return;
        }

        timer = window.setTimeout(tick, 80);
        return;
      }

      characterIndex -= 1;
      setText(current.slice(0, characterIndex));

      if (characterIndex === 0) {
        deleting = false;
        textIndex = (textIndex + 1) % TEXTS.length;
        timer = window.setTimeout(tick, 300);
        return;
      }

      timer = window.setTimeout(tick, 40);
    }

    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [reducedMotion]);

  return (
    <div className="typing" id="typing" data-initial={TEXTS[0]}>
      {text}
    </div>
  );
}
