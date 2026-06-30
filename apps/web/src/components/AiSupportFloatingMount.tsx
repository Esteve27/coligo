'use client';

import { usePathname } from 'next/navigation';
import { AiSupportFloatingButton } from './AiSupportFloatingButton';

const HIDDEN_ROUTES = new Set(['/login', '/register']);

export default function AiSupportFloatingMount() {
  const pathname = usePathname() ?? '';

  if (HIDDEN_ROUTES.has(pathname)) {
    return null;
  }

  return <AiSupportFloatingButton />;
}
