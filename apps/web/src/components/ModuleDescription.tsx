import { useEffect, useRef, useState } from 'react';

interface ModuleDescriptionProps {
  text: string;
}

/**
 * Описание модуля в карточке: помещается в две строки, а если текст обрезан —
 * над ним появляется подсказка с полным описанием (по наведению или фокусу).
 */
export function ModuleDescription({ text }: ModuleDescriptionProps) {
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    const element = textRef.current;

    if (element === null) {
      return;
    }

    // `scrollHeight` учитывает и скрытые `-webkit-line-clamp` строки.
    const measure = () => setTruncated(element.scrollHeight > element.clientHeight + 1);

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, [text]);

  return (
    <span
      className="module-card-description-wrap"
      data-tooltip={truncated ? text : undefined}
      tabIndex={truncated ? 0 : undefined}
    >
      <span className="module-card-description" ref={textRef}>
        {text}
      </span>
    </span>
  );
}
