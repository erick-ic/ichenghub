'use client';

import { useEffect, useRef } from 'react';
import { collectClientTrafficSignals } from '@/lib/client-analytics';

export default function ViewCounter({ id }: { id: string }) {
  const sentRef = useRef(false);

  useEffect(() => {
    if (sentRef.current) return;
    sentRef.current = true;

    const signals = collectClientTrafficSignals();
    fetch('/api/blog/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, signals }),
    }).catch(() => {});
  }, [id]);

  return null;
}