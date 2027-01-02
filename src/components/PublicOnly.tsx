'use client';

import { usePathname } from 'next/navigation';

// The admin area has its own screen, without the public header and footer.
export default function PublicOnly({ children }: { children: React.ReactNode }) {
  const path = usePathname() || '';
  return path === '/admin' || path.startsWith('/admin/') || path === '/admin-login' ? null : <>{children}</>;
}
