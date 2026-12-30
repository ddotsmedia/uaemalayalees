import Link from 'next/link';
import type { ReactNode } from 'react';

// Shared Phase A components. Server-safe; use the design tokens in globals.css.

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

type ButtonProps = { children: ReactNode; href?: string; variant?: 'primary' | 'secondary' | 'accent'; className?: string };

export function Button({ children, href, variant = 'primary', className = '' }: ButtonProps) {
  const cls = `btn-${variant} px-5 py-2.5 text-sm ${className}`;
  return href ? <Link href={href} className={cls}>{children}</Link> : <button type="button" className={cls}>{children}</button>;
}

export function Tag({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'warning' | 'accent' }) {
  const tones = {
    default: 'bg-soft text-primary',
    warning: 'bg-warning-bg text-warning-text',
    accent: 'bg-accent text-accent-text',
  } as const;
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

// Emirate filter: chips that link to ?emirate=slug. The active chip is highlighted.
export function FilterChips({
  basePath,
  allLabel,
  items,
  active,
}: {
  basePath: string;
  allLabel: string;
  items: Array<{ slug: string; name: string }>;
  active?: string;
}) {
  const chip = (href: string, label: string, on: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={on ? 'true' : undefined}
      className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-medium ${
        on ? 'border-primary bg-primary text-white' : 'border-border bg-card text-text-secondary hover:text-primary'
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Filter" className="flex flex-wrap gap-2">
      {chip(basePath, allLabel, !active)}
      {items.map(i => chip(`${basePath}?emirate=${i.slug}`, i.name, active === i.slug))}
    </nav>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: { href: string; label: string } }) {
  return (
    <Card className="text-center py-8">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-text-secondary">{text}</p>
      {action && <div className="mt-4"><Button href={action.href} variant="secondary">{action.label}</Button></div>}
    </Card>
  );
}

export function PageHeader({ title, lead, actions }: { title: string; lead?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-deep md:text-3xl">{title}</h1>
        {lead && <p className="mt-1 text-text-secondary">{lead}</p>}
      </div>
      {actions}
    </header>
  );
}
