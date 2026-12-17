import { useState, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  ListOrdered,
  Scale,
  Sigma,
} from 'lucide-react';
import type { TheoryEntry } from '../data/theoryContent';
import { cn } from '../utils/format';
import { Badge, Tabs } from './ui';

type TheoryTab = 'teori' | 'rumus' | 'langkah' | 'evaluasi' | 'analisis';

export interface TheoryPanelProps {
  entry: TheoryEntry;
  analysis?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

/**
 * Panel presentasi di bawah kanvas: teori, rumus, langkah algoritma,
 * kelebihan/kekurangan, dan interpretasi hasil yang sedang aktif.
 */
export function TheoryPanel({ entry, analysis, defaultOpen = true, className }: TheoryPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [tab, setTab] = useState<TheoryTab>('teori');

  return (
    <section className={cn('panel overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-accent/10 via-transparent to-mint/5 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent shadow-glow">
            <BookOpen size={17} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[13.5px] font-bold text-app-text">Teori, Rumus & Analisis</h3>
              <Badge tone="accent">Panel Presentasi</Badge>
            </div>
            <p className="mt-0.5 truncate text-[11.5px] text-app-muted">{entry.title}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-app-border/60 bg-app-panel2/70 px-2.5 text-[11px] font-semibold text-app-muted transition hover:text-app-text"
          aria-expanded={open}
        >
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          <span className="hidden sm:inline">{open ? 'Tutup' : 'Buka'}</span>
        </button>
      </div>

      {open ? (
        <div className="border-t border-app-border/60 p-3 sm:p-4">
          <Tabs<TheoryTab>
            size="sm"
            ariaLabel="Bagian teori"
            value={tab}
            onChange={setTab}
            options={[
              { id: 'teori', label: 'Teori', icon: <BookOpen size={12} /> },
              { id: 'rumus', label: 'Rumus', icon: <Sigma size={12} /> },
              { id: 'langkah', label: 'Langkah', icon: <ListOrdered size={12} /> },
              { id: 'evaluasi', label: 'Evaluasi', icon: <Scale size={12} /> },
              { id: 'analisis', label: 'Analisis', icon: <Activity size={12} /> },
            ]}
            className="w-fit max-w-full"
          />

          <div className="mt-4 animate-fade-up" key={tab}>
            {tab === 'teori' ? (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed text-app-text/90">{entry.summary}</p>
                {entry.tips && entry.tips.length > 0 ? (
                  <div className="rounded-xl border border-accent/15 bg-accent/5 p-3">
                    <p className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-accent">
                      <Lightbulb size={13} />
                      Poin untuk demonstrasi
                    </p>
                    <ul className="space-y-1.5">
                      {entry.tips.map((tip, index) => (
                        <li key={index} className="flex gap-2 text-[12px] leading-relaxed text-app-muted">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}

            {tab === 'rumus' ? (
              <div className="grid gap-2.5 lg:grid-cols-2">
                {entry.formulas.map((formula, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-app-border/60 bg-app-panel2/50 p-3"
                  >
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
                      {formula.label}
                    </p>
                    <pre className="formula overflow-x-auto whitespace-pre-wrap break-words font-mono text-[12px]">
                      {formula.expression}
                    </pre>
                    {formula.note ? (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-app-muted">{formula.note}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}

            {tab === 'langkah' ? (
              <ol className="grid gap-2 lg:grid-cols-2">
                {entry.steps.map((step, index) => (
                  <li
                    key={index}
                    className="flex gap-2.5 rounded-xl border border-app-border/50 bg-app-panel2/40 p-2.5"
                  >
                    <span className="mono flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent/10 text-[11px] font-bold text-accent">
                      {index + 1}
                    </span>
                    <p className="text-[12px] leading-relaxed text-app-text/90">{step}</p>
                  </li>
                ))}
              </ol>
            ) : null}

            {tab === 'evaluasi' ? (
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-mint/20 bg-mint/5 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-mint">
                    <CheckCircle2 size={14} />
                    Kelebihan
                  </p>
                  <ul className="space-y-1.5">
                    {entry.advantages.map((item, index) => (
                      <li key={index} className="flex gap-2 text-[12px] leading-relaxed text-app-muted">
                        <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-mint/80" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-amber-300">
                    <AlertTriangle size={14} />
                    Keterbatasan
                  </p>
                  <ul className="space-y-1.5">
                    {entry.limitations.map((item, index) => (
                      <li key={index} className="flex gap-2 text-[12px] leading-relaxed text-app-muted">
                        <AlertTriangle size={12} className="mt-0.5 shrink-0 text-amber-300/80" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}

            {tab === 'analisis' ? (
              <div className="space-y-3">
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold text-app-text">
                    <Activity size={13} className="text-accent" />
                    Interpretasi citra yang sedang aktif
                  </p>
                  {analysis ?? (
                    <p className="rounded-xl border border-app-border/60 bg-app-panel2/50 p-3 text-[12px] text-app-muted">
                      Pilih citra dan parameter untuk melihat analisis otomatis.
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
