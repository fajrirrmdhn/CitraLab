import { useCallback, useEffect, useState } from 'react';
import {
  Aperture,
  BarChart3,
  Calculator,
  FileArchive,
  Filter,
  Menu,
  Moon,
  Move,
  Palette,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { LoadedImage, ModuleId } from './types';
import { useTheme } from './theme';
import { loadedFromImageData, loadedFromSample } from './utils/image';
import { getDefaultSecondImage } from './utils/sampleImages';
import { cn } from './utils/format';
import { ColorModule } from './modules/ColorModule';
import { PixelModule } from './modules/PixelModule';
import { HistogramModule } from './modules/HistogramModule';
import { GeometryModule } from './modules/GeometryModule';
import { FilterModule } from './modules/FilterModule';
import { CompressionModule } from './modules/CompressionModule';

interface ModuleMeta {
  id: ModuleId;
  letter: string;
  title: string;
  short: string;
  description: string;
  icon: LucideIcon;
}

const MODULES: ModuleMeta[] = [
  {
    id: 'color',
    letter: 'A',
    title: 'Konversi Warna',
    short: 'Grayscale, Biner, HSV, YCbCr',
    description: 'Konversi ruang warna RGB ke grayscale, biner, HSV, dan YCbCr.',
    icon: Palette,
  },
  {
    id: 'pixel',
    letter: 'B',
    title: 'Operasi Piksel',
    short: 'Aritmetika, Logika, Intensitas, Ambang',
    description: 'Operasi aritmetika, logika, intensitas, dan thresholding.',
    icon: Calculator,
  },
  {
    id: 'histogram',
    letter: 'C',
    title: 'Histogram Citra',
    short: 'Analisis, Stretching, Matching',
    description: 'Analisis histogram, contrast stretching, dan histogram matching.',
    icon: BarChart3,
  },
  {
    id: 'geometry',
    letter: 'D',
    title: 'Transformasi Geometri',
    short: 'Translasi, Rotasi, Scaling, Flipping',
    description: 'Transformasi geometri dengan inverse mapping dan interpolasi.',
    icon: Move,
  },
  {
    id: 'filter',
    letter: 'E',
    title: 'Penapisan Spasial',
    short: 'Gaussian Low-Pass & Laplacian High-Pass',
    description: 'Fitur pilihan: Gaussian blur dan high-pass sharpening.',
    icon: Filter,
  },
  {
    id: 'compression',
    letter: 'F',
    title: 'Pemampatan Citra',
    short: 'DCT Lossy vs RLE Lossless',
    description: 'Bonus: perbandingan kompresi lossy DCT dan lossless RLE.',
    icon: FileArchive,
  },
];

const CLIENT_BADGE_TEXT = '100% Client-Side • Data Gambar Tidak Keluar dari Browser';
const STUDENT_INFO =
  'Aplikasi Web Tugas Mandiri Pengolahan Citra — NPM: 2517051041 (Fitur Pilihan: Penapisan Spasial & Bonus: Pemampatan Citra)';

function BrandMark() {
  return (
    <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-gradient-to-br from-accent/25 via-accent/10 to-mint/15 text-accent shadow-glow">
      <Aperture size={20} />
      <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-app-panel bg-mint" />
    </div>
  );
}

function SidebarContent({
  activeModule,
  onSelect,
}: {
  activeModule: ModuleId;
  onSelect: (id: ModuleId) => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-app-border/60 px-4 py-4">
        <BrandMark />
        <div className="min-w-0">
          <p className="text-[16px] font-bold leading-tight tracking-tight text-app-text">
            Citra<span className="text-accent">Lab</span>
          </p>
          <p className="mt-0.5 text-[10.5px] leading-snug text-app-muted">Laboratorium Pengolahan Citra Digital</p>
        </div>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-3" aria-label="Navigasi modul">
        <p className="label px-2 pb-2 text-[10px]">Modul Praktikum</p>
        <ul className="space-y-1">
          {MODULES.map((module) => {
            const active = module.id === activeModule;
            const Icon = module.icon;
            return (
              <li key={module.id}>
                <button
                  type="button"
                  onClick={() => onSelect(module.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group relative flex w-full items-start gap-2.5 rounded-xl border px-2.5 py-2.5 text-left transition-all',
                    active
                      ? 'border-accent/30 bg-gradient-to-r from-accent/15 via-accent/5 to-transparent shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]'
                      : 'border-transparent hover:border-app-border/60 hover:bg-app-panel2/60',
                  )}
                >
                  <span
                    className={cn(
                      'absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full transition-opacity',
                      active ? 'bg-accent opacity-100' : 'opacity-0',
                    )}
                  />
                  <span
                    className={cn(
                      'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors',
                      active
                        ? 'border-accent/30 bg-accent/15 text-accent'
                        : 'border-app-border/60 bg-app-panel2/60 text-app-muted group-hover:text-app-text',
                    )}
                  >
                    <Icon size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'mono rounded px-1 py-px text-[9.5px] font-bold',
                          active ? 'bg-accent/20 text-accent' : 'bg-app-panel2 text-app-muted',
                        )}
                      >
                        {module.letter}
                      </span>
                      <span
                        className={cn(
                          'truncate text-[12.5px] font-semibold',
                          active ? 'text-app-text' : 'text-app-text/85',
                        )}
                      >
                        {module.title}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[10.5px] text-app-muted">{module.short}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 rounded-xl border border-app-border/60 bg-app-panel2/40 p-3">
          <p className="flex items-center gap-1.5 text-[10.5px] font-semibold text-accent">
            <Sparkles size={12} />
            Fitur Pilihan & Bonus
          </p>
          <ul className="mt-2 space-y-1.5 text-[10.5px] leading-relaxed text-app-muted">
            <li className="flex gap-1.5">
              <span className="mono shrink-0 font-bold text-mint">E</span>
              Penapisan Spasial — dipilih karena NPM[9] = 1.
            </li>
            <li className="flex gap-1.5">
              <span className="mono shrink-0 font-bold text-mint">F</span>
              Pemampatan Citra — bonus perbandingan DCT vs RLE.
            </li>
          </ul>
        </div>
      </nav>

      <div className="space-y-2 border-t border-app-border/60 px-4 py-3">
        <p className="flex items-start gap-1.5 text-[10.5px] font-medium leading-snug text-mint">
          <ShieldCheck size={13} className="mt-px shrink-0" />
          <span>{CLIENT_BADGE_TEXT}</span>
        </p>
        <p className="text-[10px] leading-relaxed text-app-faint">
          NPM 2517051041 · Tugas Mandiri Pengolahan Citra Digital
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [activeModule, setActiveModule] = useState<ModuleId>('color');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [imageA, setImageA] = useState<LoadedImage>(() => loadedFromSample('spectrum'));
  const [imageB, setImageB] = useState<LoadedImage>(() =>
    loadedFromImageData(getDefaultSecondImage(), 'Bentuk Geometris — Varian 2'),
  );
  const [reference, setReference] = useState<LoadedImage>(() => loadedFromSample('lowcontrast'));

  const handleImageAChange = useCallback((image: LoadedImage) => setImageA(image), []);
  const handleImageBChange = useCallback((image: LoadedImage) => setImageB(image), []);
  const handleReferenceChange = useCallback((image: LoadedImage) => setReference(image), []);

  const handleSelectModule = useCallback((id: ModuleId) => {
    setActiveModule(id);
    setDrawerOpen(false);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeModule]);

  const activeMeta = MODULES.find((module) => module.id === activeModule) ?? MODULES[0];
  const ActiveIcon = activeMeta.icon;

  const moduleProps = {
    imageA,
    imageB,
    reference,
    onImageAChange: handleImageAChange,
    onImageBChange: handleImageBChange,
    onReferenceChange: handleReferenceChange,
  };

  return (
    <div className="min-h-screen text-app-text">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-app-border/60 bg-app-panel/70 backdrop-blur-xl lg:flex">
        <SidebarContent activeModule={activeModule} onSelect={handleSelectModule} />
      </aside>

      {/* Drawer mobile */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu modul">
          <button
            type="button"
            aria-label="Tutup menu"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] animate-fade-up flex-col border-r border-app-border bg-app-panel shadow-2xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-2.5 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-app-border/60 bg-app-panel2 text-app-muted transition hover:text-app-text"
            >
              <X size={15} />
            </button>
            <SidebarContent activeModule={activeModule} onSelect={handleSelectModule} />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-72">
        {/* Header sticky */}
        <header className="sticky top-0 z-30 border-b border-app-border/60 bg-app-bg/80 backdrop-blur-xl">
          <div className="mx-auto flex h-14 w-full max-w-[1500px] items-center justify-between gap-3 px-3 sm:px-5 lg:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu modul"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-border/60 bg-app-panel2/70 text-app-muted transition hover:text-app-text lg:hidden"
              >
                <Menu size={17} />
              </button>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent/10 text-accent">
                <ActiveIcon size={15} />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-app-text">
                  <span className="mono rounded bg-accent/10 px-1 text-[10px] font-bold text-accent">
                    {activeMeta.letter}
                  </span>
                  <span className="truncate">{activeMeta.title}</span>
                </p>
                <p className="hidden truncate text-[10.5px] text-app-muted sm:block">{activeMeta.description}</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-mint/25 bg-mint/10 px-2.5 py-1 text-[10.5px] font-semibold text-mint xl:inline-flex">
                <ShieldCheck size={12} />
                {CLIENT_BADGE_TEXT}
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
                title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-app-border/60 bg-app-panel2/70 text-app-muted transition hover:border-accent/40 hover:text-accent"
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>
        </header>

        {/* Mobile badge strip */}
        <div className="flex items-center gap-1.5 border-b border-app-border/50 bg-mint/[0.04] px-3 py-1.5 text-[10.5px] font-medium text-mint sm:px-5 xl:hidden">
          <ShieldCheck size={12} className="shrink-0" />
          <span className="truncate">{CLIENT_BADGE_TEXT}</span>
        </div>

        <main className="mx-auto w-full max-w-[1500px] px-3 py-5 sm:px-5 lg:px-6">
          <div key={activeModule} className="animate-fade-up">
            {activeModule === 'color' ? <ColorModule {...moduleProps} /> : null}
            {activeModule === 'pixel' ? <PixelModule {...moduleProps} /> : null}
            {activeModule === 'histogram' ? <HistogramModule {...moduleProps} /> : null}
            {activeModule === 'geometry' ? <GeometryModule {...moduleProps} /> : null}
            {activeModule === 'filter' ? <FilterModule {...moduleProps} /> : null}
            {activeModule === 'compression' ? <CompressionModule {...moduleProps} /> : null}
          </div>
        </main>

        <footer className="mt-4 border-t border-app-border/60 bg-app-panel/30">
          <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-2 px-3 py-5 sm:px-5 lg:flex-row lg:items-center lg:justify-between lg:px-6">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent/10 text-accent">
                <Aperture size={14} />
              </span>
              <div>
                <p className="text-[11.5px] font-semibold text-app-text">{STUDENT_INFO}</p>
                <p className="mt-0.5 text-[10.5px] text-app-muted">
                  Dibangun dengan React + TypeScript + Vite · seluruh algoritma ditulis manual tanpa pustaka computer
                  vision black-box.
                </p>
              </div>
            </div>
            <p className="flex items-center gap-1.5 text-[10.5px] font-medium text-mint">
              <ShieldCheck size={12} />
              {CLIENT_BADGE_TEXT}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
