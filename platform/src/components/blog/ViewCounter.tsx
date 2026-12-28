'use client';

import { useEffect, useRef } from 'react';
import { collectClientTrafficSignals } from '@/lib/client-analytics';

export default function ViewCounter({ id }: { id: string }) {
  const lastTrackedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastTrackedIdRef.current === id) return;
    lastTrackedIdRef.current = id;

    const signals = collectClientTrafficSignals();
    fetch('/api/blog/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, signals }),
    }).catch(() => {});
  }, [id]);

  return null;
}