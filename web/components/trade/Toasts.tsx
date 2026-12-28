'use client';

import { dismiss, useToasts } from '@/lib/toast';

export function Toasts() {
  const items = useToasts();
  return (
    <div className="ts" aria-live="polite">
      {items.map((x) => (
        <button key={x.id} type="button" className="ts__i" data-tone={x.tone} onClick={() => dismiss(x.id)}>
          {x.text}
        </button>
      ))}
    </div>
  );
}
