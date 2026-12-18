import { useEffect, useRef, useState } from 'react';

import { STATUS_COLOR } from './agentStatus.js';
import { type EdgeItem, edgeState } from './edgeStore.js';

/**
 * Tara HQ: when you are zoomed in, agents that need you can be off screen.
 * A small arrow at the screen edge points at each one, with its name; a click
 * flies the camera there.
 */
export function EdgeArrows({ onShow }: { onShow: (id: number) => void }) {
  const [items, setItems] = useState<EdgeItem[]>([]);
  const nodes = useRef(new Map<number, HTMLButtonElement>());
  useEffect(() => {
    let frame = 0;
    let key = '';
    const tick = (): void => {
      if (edgeState.key !== key) {
        key = edgeState.key;
        setItems(edgeState.items);
      }
      for (const item of edgeState.items) {
        const node = nodes.current.get(item.id);
        if (!node) continue;
        node.style.transform = `translate(${item.x}px, ${item.y}px) translate(-50%, -50%)`;
        const arrow = node.firstElementChild as HTMLElement | null;
        if (arrow) arrow.style.transform = `rotate(${item.angle}rad)`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  if (items.length === 0) return null;
  return (
    <div className="office-edge-arrows" aria-label="Agents off screen">
      {items.map((item) => (
        <button
          key={item.id}
          ref={(node) => {
            if (node) nodes.current.set(item.id, node);
            else nodes.current.delete(item.id);
          }}
          title={`Go to ${item.name}`}
          onClick={() => onShow(item.id)}
          style={{ borderColor: STATUS_COLOR[item.status] ?? undefined }}
        >
          <span aria-hidden>➜</span>
          {item.name}
        </button>
      ))}
    </div>
  );
}
