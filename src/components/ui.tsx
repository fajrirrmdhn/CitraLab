import {
  useId,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../utils/format';

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'soft' | 'danger';
type ButtonSize = 'sm' | 'md' | 'icon' | 'icon-sm';

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent bg-accent text-app-bg shadow-[0_8px_24px_-12px_rgb(var(--c-accent)/0.8)] hover:brightness-110 active:brightness-95',
  secondary:
    'border border-app-border bg-app-panel2 text-app-text hover:border-app-border/80 hover:bg-app-panel2/70',
  ghost: 'border border-transparent text-app-muted hover:bg-app-panel2 hover:text-app-text',
  soft: 'border border-accent/20 bg-accent/10 text-accent hover:bg-accent/15',
  danger: 'border border-rose-500/25 bg-rose-500/10 text-rose-400 hover:bg-rose-500/15',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-[12px]',
  md: 'h-9 gap-2 px-3.5 text-[13px]',
  icon: 'h-9 w-9 justify-center p-0',
  'icon-sm': 'h-8 w-8 justify-center p-0',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex select-none items-center rounded-lg font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-45',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

export function Panel({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('panel', className)} {...props}>
      {children}
    </div>
  );
}

export interface PanelHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}

export function PanelHeader({ title, subtitle, icon: Icon, action, className }: PanelHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-3 border-b border-app-border/60 px-4 py-3', className)}>
      <div className="flex min-w-0 items-start gap-2.5">
        {Icon ? (
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-accent/15 bg-accent/10 text-accent">
            <Icon size={15} />
          </span>
        ) : null}
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold text-app-text">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-[11.5px] leading-snug text-app-muted">{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

export interface TabOption<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  hint?: string;
}

export interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  className,
  size = 'md',
  ariaLabel = 'Pilihan mode',
}: TabsProps<T>) {
  return (
    <div
      className={cn(
        'flex gap-1 overflow-x-auto rounded-xl border border-app-border/60 bg-app-panel2/70 p-1',
        className,
      )}
      role="tablist"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            title={option.hint}
            onClick={() => onChange(option.id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-lg font-semibold transition-all',
              size === 'sm' ? 'h-7 px-2.5 text-[11.5px]' : 'h-8 px-3 text-[12px]',
              active
                ? 'bg-app-panel text-app-text shadow-sm ring-1 ring-app-border/70'
                : 'text-app-muted hover:bg-app-panel/50 hover:text-app-text',
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Slider                                                              */
/* ------------------------------------------------------------------ */

export interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  unit?: string;
  format?: (value: number) => string;
  help?: string;
  disabled?: boolean;
  className?: string;
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  unit = '',
  format,
  help,
  disabled,
  className,
}: SliderFieldProps) {
  const id = useId();
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const display = format ? format(value) : value;
  const style = { '--range-progress': `${Math.max(0, Math.min(100, percent))}%` } as CSSProperties;

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[12px] font-medium text-app-text">
          {label}
        </label>
        <span className="mono rounded-md border border-app-border/60 bg-app-panel2 px-1.5 py-0.5 text-[11.5px] font-semibold text-accent">
          {display}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={style}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="flex justify-between text-[10px] text-app-faint">
        <span className="mono">{min}</span>
        {help ? <span className="text-center text-app-muted">{help}</span> : <span />}
        <span className="mono">{max}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Select                                                              */
/* ------------------------------------------------------------------ */

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SelectFieldProps<T extends string = string> {
  label?: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  help?: string;
  className?: string;
  disabled?: boolean;
}

export function SelectField<T extends string = string>({
  label,
  value,
  options,
  onChange,
  help,
  className,
  disabled,
}: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className={cn('space-y-1.5', className)}>
      {label ? (
        <label htmlFor={id} className="block text-[12px] font-medium text-app-text">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value as T)}
          className="h-9 w-full appearance-none rounded-lg border border-app-border bg-app-panel2 px-3 pr-8 text-[12.5px] font-medium text-app-text outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/15 disabled:opacity-50"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-app-muted"
        />
      </div>
      {help ? <p className="text-[10.5px] leading-snug text-app-muted">{help}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toggle                                                              */
/* ------------------------------------------------------------------ */

export interface ToggleFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  help?: string;
  className?: string;
  disabled?: boolean;
}

export function ToggleField({ label, checked, onChange, help, className, disabled }: ToggleFieldProps) {
  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-app-text">{label}</p>
        {help ? <p className="mt-0.5 text-[10.5px] leading-snug text-app-muted">{help}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50',
          checked ? 'border-accent/60 bg-accent/80' : 'border-app-border bg-app-panel2',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-[18px]' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badge & notes                                                       */
/* ------------------------------------------------------------------ */

type BadgeTone = 'accent' | 'mint' | 'neutral' | 'amber' | 'rose';

const badgeTones: Record<BadgeTone, string> = {
  accent: 'border-accent/25 bg-accent/10 text-accent',
  mint: 'border-mint/25 bg-mint/10 text-mint',
  neutral: 'border-app-border bg-app-panel2 text-app-muted',
  amber: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  rose: 'border-rose-400/25 bg-rose-400/10 text-rose-300',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

type NoteTone = 'info' | 'warn' | 'success';

const noteTones: Record<NoteTone, { className: string; icon: LucideIcon }> = {
  info: { className: 'border-accent/20 bg-accent/5 text-app-muted', icon: Info },
  warn: { className: 'border-amber-400/25 bg-amber-400/5 text-app-muted', icon: AlertTriangle },
  success: { className: 'border-mint/25 bg-mint/5 text-app-muted', icon: CheckCircle2 },
};

export function InfoNote({
  children,
  tone = 'info',
  className,
}: {
  children: ReactNode;
  tone?: NoteTone;
  className?: string;
}) {
  const { className: toneClass, icon: Icon } = noteTones[tone];
  return (
    <div className={cn('flex items-start gap-2 rounded-lg border px-2.5 py-2', toneClass, className)}>
      <Icon size={13} className="mt-0.5 shrink-0" />
      <div className="text-[11px] leading-relaxed">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

type StatTone = 'default' | 'accent' | 'mint' | 'amber' | 'rose';

const statTones: Record<StatTone, string> = {
  default: 'text-app-text',
  accent: 'text-accent',
  mint: 'text-mint',
  amber: 'text-amber-300',
  rose: 'text-rose-300',
};

export function StatCard({
  label,
  value,
  sub,
  tone = 'default',
  icon: Icon,
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: StatTone;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn('rounded-xl border border-app-border/60 bg-app-panel2/50 px-3 py-2.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-app-muted">{label}</p>
        {Icon ? <Icon size={13} className="text-app-faint" /> : null}
      </div>
      <p className={cn('mono mt-1 text-[15px] font-bold leading-tight', statTones[tone])}>{value}</p>
      {sub ? <p className="mt-0.5 text-[10.5px] leading-snug text-app-muted">{sub}</p> : null}
    </div>
  );
}

export function Spinner({ size = 14, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={cn('animate-spin', className)} />;
}
