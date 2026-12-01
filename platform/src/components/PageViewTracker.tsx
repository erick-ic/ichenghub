'use client';

import { useEffect } from 'react';
import { useLocale } from 'next-intl';
import { trackPageViewOnce } from '@/lib/client-analytics';

interface PageViewTrackerProps {
  path?: string;
  resourceId?: string | null;
  resourceType?: string;
}

export default function PageViewTracker({
  path = '',
  resourceId = null,
  resourceType = 'PAGE',
}: PageViewTrackerProps) {
  const locale = useLocale();

  useEffect(() => {
    return trackPageViewOnce({
      path,
      locale,
      resourceId,
      resourceType,
    });
  }, [resourceId, resourceType, locale, path]);

  return null;
}
