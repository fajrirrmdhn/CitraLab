import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../utils/format';

export interface ModuleHeaderProps {
  letter: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  right?: ReactNode;
  className?: string;
}

export function ModuleHeader({ letter, title, subtitle, icon: Icon, right, className }: ModuleHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-4', className)}>
      <div className="flex min-w-0 items-start gap-3.5">
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-accent/25 bg-gradient-to-br from-accent/20 to-mint/10 text-accent shadow-glow">
          <Icon size={22} />
          <span className="mono absolute -bottom-2 -right-2 flex h-6 w-6 items-center justify-center rounded-lg border border-app-border bg-app-panel text-[11px] font-bold text-app-text shadow">
            {letter}
          </span>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label">Modul {letter}</span>
          </div>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-app-text sm:text-2xl">{title}</h1>
          <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-app-muted">{subtitle}</p>
        </div>
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}
