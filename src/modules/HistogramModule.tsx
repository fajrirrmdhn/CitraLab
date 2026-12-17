import { useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  Eye,
  LineChart,
  RotateCcw,
  SlidersHorizontal,
  Table2,
} from 'lucide-react';
import {
  BUILT_IN_TARGETS,
  computeHistograms,
  getBuiltInTarget,
  histogramStats,
  matchHistogram,
  normalizeHistogram,
  stretchHistogram,
  type BuiltInTargetId,
  type Histograms,
  type MatchingResult,
  type StretchResult,
} from '../algorithms/histogram';
import { useDebouncedMemo } from '../hooks/useDebouncedMemo';
import { getTheory } from '../data/theoryContent';
import { cn, formatInteger, formatNumber } from '../utils/format';
import { ImageSourceCard } from '../components/ImageSourceCard';
import { ModuleHeader } from '../components/ModuleHeader';
import { ImageCompare } from '../components/ImageCompare';
import { HistogramChart } from '../components/HistogramChart';
import { CdfChart } from '../components/CdfChart';
import { TheoryPanel } from '../components/TheoryPanel';
import {
  Badge,
  InfoNote,
  Panel,
  PanelHeader,
  SelectField,
  SliderField,
  StatCard,
  Tabs,
  ToggleField,
} from '../components/ui';
import { chainResult, type ModuleProps } from './types';

type HistMethod = 'analysis' | 'stretching' | 'matching';
type HistView = 'gray' | 'rgb' | 'normalized';
type RgbMode = 'overlay' | 'separate';

interface HistComputation {
  kind: HistMethod;
  image: ImageData;
  stretch?: StretchResult;
  matching?: MatchingResult;
}

const METHOD_OPTIONS: { id: HistMethod; label: string }[] = [
  { id: 'analysis', label: 'Analisis' },
  { id: 'stretching', label: 'Stretching' },
  { id: 'matching', label: 'Matching' },
];

const THEORY_KEYS: Record<HistMethod, string> = {
  analysis: 'histogram-analysis',
  stretching: 'histogram-stretching',
  matching: 'histogram-matching',
};

const LUT_SAMPLES = Array.from({ length: 17 }, (_, index) => Math.min(255, index * 16));

function sumValues(values: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum;
}

function HistogramPanel({
  title,
  subtitle,
  histograms,
  normalized,
  view,
  rgbMode,
  highlight,
}: {
  title: string;
  subtitle?: string;
  histograms: Histograms;
  normalized: boolean;
  view: HistView;
  rgbMode: RgbMode;
  highlight?: boolean;
}) {
  const normGray = useMemo(() => normalizeHistogram(histograms.gray), [histograms]);
  const normR = useMemo(() => normalizeHistogram(histograms.r), [histograms]);
  const normG = useMemo(() => normalizeHistogram(histograms.g), [histograms]);
  const normB = useMemo(() => normalizeHistogram(histograms.b), [histograms]);

  const sumGray = normalized ? sumValues(normGray) : 1;
  const sumRgb = normalized
    ? Math.max(
        Math.abs(sumValues(normR) - 1),
        Math.abs(sumValues(normG) - 1),
        Math.abs(sumValues(normB) - 1),
      ) < 0.0001
      ? 1
      : (sumValues(normR) + sumValues(normG) + sumValues(normB)) / 3
    : 1;

  const graySeries = [
    {
      values: normalized ? normGray : histograms.gray,
      color: '#22d3ee',
      label: 'Grayscale',
    },
  ];

  const rgbSeries = [
    { values: normalized ? normR : histograms.r, color: '#f87171', label: 'Red' },
    { values: normalized ? normG : histograms.g, color: '#34d399', label: 'Green' },
    { values: normalized ? normB : histograms.b, color: '#60a5fa', label: 'Blue' },
  ];

  return (
    <div
      className={cn(
        'rounded-xl border p-3',
        highlight ? 'border-accent/25 bg-accent/[0.03]' : 'border-app-border/60 bg-app-panel2/40',
      )}
    >
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11.5px] font-semibold text-app-text">{title}</p>
          {subtitle ? <p className="mt-0.5 text-[10px] leading-snug text-app-muted">{subtitle}</p> : null}
        </div>
        {normalized ? (
          <Badge tone="accent">
            Σ {view === 'rgb' && rgbMode === 'overlay' ? 'per kanal' : 'p'} = {sumGray.toFixed(4)}
            {view === 'rgb' && rgbMode === 'overlay'
              ? ` (R/G/B ≈ ${sumRgb.toFixed(4)})`
              : ''}
          </Badge>
        ) : null}
      </div>

      {view === 'gray' || view === 'normalized' ? (
        <HistogramChart
          series={graySeries}
          normalized={normalized}
          height={view === 'normalized' ? 176 : 190}
          ariaLabel={`Histogram ${title}`}
        />
      ) : null}

      {view === 'rgb' && rgbMode === 'overlay' ? (
        <HistogramChart
          series={rgbSeries}
          normalized={normalized}
          height={190}
          ariaLabel={`Histogram RGB overlay ${title}`}
        />
      ) : null}

      {view === 'rgb' && rgbMode === 'separate' ? (
        <div className="space-y-2">
          {rgbSeries.map((series) => (
            <div key={series.label}>
              <p className="mb-0.5 text-[10px] font-semibold" style={{ color: series.color }}>
                {series.label}
              </p>
              <HistogramChart
                series={[series]}
                normalized={normalized}
                height={78}
                ariaLabel={`Histogram ${series.label} ${title}`}
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function HistogramModule({
  imageA,
  reference,
  onImageAChange,
  onReferenceChange,
}: ModuleProps) {
  const [method, setMethod] = useState<HistMethod>('analysis');
  const [view, setView] = useState<HistView>('gray');
  const [rgbMode, setRgbMode] = useState<RgbMode>('overlay');

  // Stretching
  const [usePercentile, setUsePercentile] = useState(false);
  const [lowPercent, setLowPercent] = useState(1);
  const [highPercent, setHighPercent] = useState(99);

  // Matching
  const [targetSource, setTargetSource] = useState<'builtin' | 'reference'>('builtin');
  const [builtInId, setBuiltInId] = useState<BuiltInTargetId>('bright');

  const showReference = method === 'matching' && targetSource === 'reference';

  const computed = useDebouncedMemo<HistComputation>(() => {
    const source = imageA.imageData;
    if (method === 'analysis') {
      return { kind: 'analysis', image: source };
    }
    if (method === 'stretching') {
      const stretch = stretchHistogram(source, {
        usePercentile,
        lowPercent: Math.min(lowPercent, highPercent - 1),
        highPercent: Math.max(highPercent, lowPercent + 1),
      });
      return { kind: 'stretching', image: stretch.image, stretch };
    }
    const matching = matchHistogram(
      source,
      targetSource === 'reference' ? reference.imageData : null,
      builtInId,
    );
    return { kind: 'matching', image: matching.image, matching };
  }, [
    imageA,
    reference,
    method,
    usePercentile,
    lowPercent,
    highPercent,
    targetSource,
    builtInId,
  ], 150);

  const { value, pending } = computed;
  const resultImage = value.image;
  const stretch = method === 'stretching' && value.kind === 'stretching' ? value.stretch : null;
  const matching = method === 'matching' && value.kind === 'matching' ? value.matching : null;

  const originalHistograms = useMemo(() => computeHistograms(imageA.imageData), [imageA]);
  const resultHistograms = useMemo(() => computeHistograms(resultImage), [resultImage]);
  const originalStats = useMemo(() => histogramStats(originalHistograms.gray), [originalHistograms]);
  const resultStats = useMemo(() => histogramStats(resultHistograms.gray), [resultHistograms]);

  const targetHistogram = useMemo(() => {
    if (method !== 'matching') return null;
    if (targetSource === 'reference') {
      return normalizeHistogram(computeHistograms(reference.imageData).gray);
    }
    return getBuiltInTarget(builtInId).weights;
  }, [method, targetSource, reference, builtInId]);

  const resultLabel =
    method === 'analysis'
      ? 'Citra Saat Ini'
      : method === 'stretching'
        ? 'Hasil Stretching'
        : 'Hasil Matching';

  const normalized = view === 'normalized';
  const builtInTarget = getBuiltInTarget(builtInId);

  const handleReset = () => {
    setUsePercentile(false);
    setLowPercent(1);
    setHighPercent(99);
    setTargetSource('builtin');
    setBuiltInId('bright');
  };

  let analysis: ReactNode;
  if (method === 'analysis') {
    analysis = (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Rata-rata" value={formatNumber(originalStats.mean, 2)} tone="accent" sub="μ dari histogram grayscale" />
          <StatCard label="Simpangan Baku" value={formatNumber(originalStats.stdDev, 2)} sub="Lebar sebaran intensitas" />
          <StatCard label="Rentang" value={`${originalStats.min}–${originalStats.max}`} sub={`${formatInteger(originalStats.unique)} nilai unik`} />
          <StatCard label="Entropi" value={`${formatNumber(originalStats.entropy, 2)} bit`} tone="mint" sub="Maksimum 8 bit" />
        </div>
        <InfoNote>
          Total piksel <strong>{formatInteger(originalStats.total)}</strong>. Pada tampilan Normalisasi, setiap bin
          berisi probabilitas p(r_k) = n_k / (M×N) dan jumlah seluruh bin ditampilkan <strong>Σ = 1.0000</strong>.
          Median intensitas {originalStats.median}, modus {originalStats.mode}.
          {originalStats.stdDev < 0.5 ? ' Histogram sangat sempit — citra hampir seragam (satu warna datar).' : ''}
        </InfoNote>
      </div>
    );
  } else if (method === 'stretching') {
    analysis = (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="r_min / r_max Asli" value={stretch ? `${stretch.sourceMin} / ${stretch.sourceMax}` : '—'} />
          <StatCard label="Batas Dipakai" value={stretch ? `${stretch.low} / ${stretch.high}` : '—'} tone="amber" sub={usePercentile ? `Persentil ${lowPercent}%–${highPercent}%` : 'Min–maks murni'} />
          <StatCard label="r_min / r_max Hasil" value={stretch ? `${stretch.resultMin} / ${stretch.resultMax}` : '—'} tone="accent" />
          <StatCard label="Piksel Ter-clip" value={stretch ? formatInteger(stretch.clippedLow + stretch.clippedHigh) : '—'} tone={stretch && stretch.clippedLow + stretch.clippedHigh > 0 ? 'amber' : 'mint'} sub={stretch ? `${formatInteger(stretch.clippedLow)} rendah · ${formatInteger(stretch.clippedHigh)} tinggi` : undefined} />
        </div>
        <InfoNote tone={stretch?.flat ? 'warn' : 'info'}>
          {stretch?.flat
            ? 'Citra datar: r_max = r_min sehingga rumus (r − r_min)/(r_max − r_min) tidak dapat diterapkan (proteksi pembagian nol). Citra dikembalikan tanpa perubahan.'
            : `Rumus s = (r − ${stretch?.low ?? 0}) / (${stretch?.high ?? 0} − ${stretch?.low ?? 0}) × 255. Rata-rata naik dari ${formatNumber(originalStats.mean, 1)} menjadi ${formatNumber(resultStats.mean, 1)}; simpangan baku berubah dari ${formatNumber(originalStats.stdDev, 1)} menjadi ${formatNumber(resultStats.stdDev, 1)}.${usePercentile ? ' Percentile clipping membuang outlier ekstrem di kedua ujung.' : ' Tanpa percentile clipping, outlier ekstrem dapat mempersempit peregangan.'}`}
        </InfoNote>
      </div>
    );
  } else {
    analysis = (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Target" value={matching?.targetName ?? '—'} tone="amber" />
          <StatCard label="Rata-rata Asli" value={formatNumber(originalStats.mean, 1)} />
          <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} tone="accent" />
          <StatCard label="Entropi Hasil" value={`${formatNumber(resultStats.entropy, 2)} bit`} tone="mint" sub={`Asli ${formatNumber(originalStats.entropy, 2)} bit`} />
        </div>
        <InfoNote>
          Kurva CDF hasil (hijau) berusaha mendekati CDF target (kuning). Pemetaan dilakukan per kanal R, G, B melalui
          LUT 256 entri; lihat tabel lookup ringkas di panel hasil. Rata-rata kecerahan bergeser dari{' '}
          <strong>{formatNumber(originalStats.mean, 1)}</strong> ke <strong>{formatNumber(resultStats.mean, 1)}</strong>.
          {resultStats.stdDev < 0.5 ? ' Hasil tampak seragam (satu warna datar).' : ''}
        </InfoNote>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ModuleHeader
        letter="C"
        title="Histogram Citra"
        subtitle="Analisis sebaran intensitas, regangkan kontras dengan Histogram Stretching, atau samakan distribusi dengan Histogram Matching."
        icon={BarChart3}
        right={<Badge tone="accent">Grafik Canvas HiDPI</Badge>}
      />

      <div className={cn('grid gap-3', showReference ? 'md:grid-cols-2' : 'max-w-2xl')}>
        <ImageSourceCard
          label="Citra A"
          image={imageA}
          onChange={onImageAChange}
          description="Citra sumber untuk analisis histogram."
        />
        {showReference ? (
          <ImageSourceCard
            label="Citra Referensi"
            image={reference}
            onChange={onReferenceChange}
            description="Histogram citra ini menjadi target distribusi."
          />
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Panel className="min-w-0 self-start">
          <PanelHeader
            icon={SlidersHorizontal}
            title="Kontrol Histogram"
            subtitle="Pilih metode dan atur parameter pemrosesan."
            action={
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-app-border/60 bg-app-panel2 px-2.5 text-[11px] font-semibold text-app-muted transition hover:text-app-text"
              >
                <RotateCcw size={12} />
                Reset
              </button>
            }
          />
          <div className="space-y-3.5 p-4">
            <Tabs<HistMethod>
              size="sm"
              ariaLabel="Metode histogram"
              value={method}
              onChange={setMethod}
              options={METHOD_OPTIONS}
              className="w-full"
            />

            {method === 'analysis' ? (
              <>
                <InfoNote>
                  Tab <strong>Analisis</strong> menampilkan histogram citra saat ini dalam tiga tampilan: Grayscale, RGB
                  (overlay atau 3 panel), dan Normalisasi probabilitas. Untuk melihat perubahan sebelum → sesudah,
                  pilih Stretching atau Matching.
                </InfoNote>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-app-border/50 bg-app-panel2/50 px-2.5 py-2">
                    <p className="label text-[9.5px]">Total piksel</p>
                    <p className="mono mt-0.5 text-[12px] font-semibold text-app-text">
                      {formatInteger(originalStats.total)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-app-border/50 bg-app-panel2/50 px-2.5 py-2">
                    <p className="label text-[9.5px]">Entropi</p>
                    <p className="mono mt-0.5 text-[12px] font-semibold text-accent">
                      {formatNumber(originalStats.entropy, 2)} bit
                    </p>
                  </div>
                </div>
              </>
            ) : null}

            {method === 'stretching' ? (
              <>
                <ToggleField
                  label="Percentile clipping"
                  checked={usePercentile}
                  onChange={setUsePercentile}
                  help="Ganti r_min/r_max dengan persentil agar outlier tidak mendominasi."
                />
                {usePercentile ? (
                  <>
                    <SliderField
                      label="Persentil bawah"
                      value={lowPercent}
                      min={0}
                      max={20}
                      step={1}
                      unit="%"
                      onChange={(next) => setLowPercent(Math.min(next, highPercent - 1))}
                    />
                    <SliderField
                      label="Persentil atas"
                      value={highPercent}
                      min={80}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={(next) => setHighPercent(Math.max(next, lowPercent + 1))}
                    />
                  </>
                ) : (
                  <InfoNote>
                    Mode min–maks murni: r_min dan r_max diambil dari intensitas terendah dan tertinggi citra.
                  </InfoNote>
                )}
                <div className="formula text-[11.5px]">
                  s = (r − r_min) / (r_max − r_min) × 255
                </div>
                {stretch ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-app-border/50 bg-app-panel2/50 px-2.5 py-2">
                      <p className="label text-[9.5px]">r_min–r_max asli</p>
                      <p className="mono mt-0.5 text-[12px] font-semibold text-app-text">
                        {stretch.sourceMin}–{stretch.sourceMax}
                      </p>
                    </div>
                    <div className="rounded-lg border border-accent/20 bg-accent/5 px-2.5 py-2">
                      <p className="label text-[9.5px]">r_min–r_max hasil</p>
                      <p className="mono mt-0.5 text-[12px] font-semibold text-accent">
                        {stretch.resultMin}–{stretch.resultMax}
                      </p>
                    </div>
                  </div>
                ) : null}
                {stretch?.flat ? (
                  <InfoNote tone="warn">
                    Citra datar (r_max = r_min). Peregangan dilewati untuk menghindari pembagian nol.
                  </InfoNote>
                ) : null}
              </>
            ) : null}

            {method === 'matching' ? (
              <>
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-app-text">Sumber target distribusi</p>
                  <Tabs<'builtin' | 'reference'>
                    size="sm"
                    ariaLabel="Sumber distribusi target"
                    value={targetSource}
                    onChange={setTargetSource}
                    options={[
                      { id: 'builtin', label: 'Distribusi Bawaan' },
                      { id: 'reference', label: 'Citra Referensi' },
                    ]}
                    className="w-full"
                  />
                </div>
                {targetSource === 'builtin' ? (
                  <SelectField<BuiltInTargetId>
                    label="Target distribusi bawaan"
                    value={builtInId}
                    onChange={setBuiltInId}
                    options={BUILT_IN_TARGETS.map((target) => ({ value: target.id, label: target.name }))}
                    help={builtInTarget.description}
                  />
                ) : (
                  <InfoNote>
                    Unggah atau pilih <strong>Citra Referensi</strong> pada kartu di atas. Histogram luminance citra
                    tersebut akan dijadikan target CDF.
                  </InfoNote>
                )}
                {targetHistogram ? (
                  <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.03] p-2.5">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-amber-300">Distribusi target (probabilitas)</p>
                      <span className="mono text-[10px] text-app-muted">Σ = 1.0000</span>
                    </div>
                    <HistogramChart
                      series={[{ values: targetHistogram, color: '#fbbf24', label: 'Target' }]}
                      normalized
                      height={108}
                      ariaLabel="Histogram distribusi target"
                    />
                    <p className="mt-1 text-[10px] text-app-muted">
                      Target: {targetSource === 'reference' ? reference.name : builtInTarget.name}
                    </p>
                  </div>
                ) : null}
                <div className="formula text-[11.5px]">
                  s_k = c_target⁻¹( c_source(r_k) )
                </div>
              </>
            ) : null}
          </div>
        </Panel>

        <Panel className="min-w-0">
          <PanelHeader
            icon={Eye}
            title="Pratinjau, Histogram & Analisis"
            subtitle="Semua grafik digambar di Canvas beresolusi tinggi (mendukung Retina/DPR)."
            action={<Badge tone={pending ? 'amber' : 'mint'}>{pending ? 'Memproses' : 'Selesai'}</Badge>}
          />
          <div className="space-y-4 p-4">
            <ImageCompare
              original={imageA.imageData}
              result={resultImage}
              originalLabel="Citra Asli"
              resultLabel={resultLabel}
              downloadName={`citralab-histogram-${method}`}
              pending={pending}
              onReset={handleReset}
              onChain={() => chainResult(imageA, resultImage, resultLabel, onImageAChange)}
            />

            <div className="border-t border-app-border/60 pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-app-text">
                    <BarChart3 size={14} className="text-accent" />
                    Histogram Sebelum vs Sesudah
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-app-muted">
                    {method === 'analysis'
                      ? 'Tab Analisis menampilkan citra yang sama; pilih Stretching/Matching untuk melihat perubahan.'
                      : 'Batang sebelum (kiri) dan sesudah (kanan) diperbarui otomatis.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Tabs<HistView>
                    size="sm"
                    ariaLabel="Jenis histogram"
                    value={view}
                    onChange={setView}
                    options={[
                      { id: 'gray', label: 'Grayscale' },
                      { id: 'rgb', label: 'RGB' },
                      { id: 'normalized', label: 'Normalisasi' },
                    ]}
                  />
                  {view === 'rgb' ? (
                    <Tabs<RgbMode>
                      size="sm"
                      ariaLabel="Tata letak histogram RGB"
                      value={rgbMode}
                      onChange={setRgbMode}
                      options={[
                        { id: 'overlay', label: 'Overlay' },
                        { id: 'separate', label: '3 Panel' },
                      ]}
                    />
                  ) : null}
                </div>
              </div>

              <div className="grid gap-3 lg:grid-cols-2">
                <HistogramPanel
                  title="Sebelum — Citra Asli"
                  subtitle={view === 'normalized' ? 'p(r_k) = n_k / (M×N)' : 'Frekuensi piksel per intensitas 0–255'}
                  histograms={originalHistograms}
                  normalized={normalized}
                  view={view}
                  rgbMode={rgbMode}
                />
                <HistogramPanel
                  title={`Sesudah — ${resultLabel}`}
                  subtitle={
                    method === 'analysis'
                      ? 'Belum ada transformasi pada tab Analisis'
                      : view === 'normalized'
                        ? 'Distribusi probabilitas hasil pemrosesan'
                        : 'Frekuensi piksel hasil pemrosesan'
                  }
                  histograms={resultHistograms}
                  normalized={normalized}
                  view={view}
                  rgbMode={rgbMode}
                  highlight
                />
              </div>
            </div>

            {matching ? (
              <div className="grid gap-3 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
                <div className="rounded-xl border border-app-border/60 bg-app-panel2/40 p-3">
                  <div className="mb-1 flex items-center gap-1.5">
                    <LineChart size={14} className="text-accent" />
                    <p className="text-[11.5px] font-semibold text-app-text">Overlay CDF Sumber vs Target vs Hasil</p>
                  </div>
                  <CdfChart
                    source={matching.sourceCdfGray}
                    target={matching.targetCdfGray}
                    result={matching.resultCdfGray}
                    height={230}
                  />
                  <p className="mt-1 text-[10px] text-app-muted">
                    Target: {matching.targetName}. CDF hasil ({formatNumber(matching.resultCdfGray[255], 4)}) diharapkan
                    mendekati CDF target.
                  </p>
                </div>

                <div className="rounded-xl border border-app-border/60 bg-app-panel2/40 p-3">
                  <div className="mb-2 flex items-center gap-1.5">
                    <Table2 size={14} className="text-accent" />
                    <p className="text-[11.5px] font-semibold text-app-text">Tabel Lookup (LUT) Ringkas</p>
                  </div>
                  <div className="max-h-[236px] overflow-auto rounded-lg border border-app-border/50">
                    <table className="w-full border-collapse text-left">
                      <thead className="sticky top-0 bg-app-panel text-[10px] uppercase tracking-wider text-app-muted">
                        <tr>
                          <th className="px-2.5 py-1.5 font-semibold">r_k</th>
                          <th className="px-2 py-1.5 font-semibold text-rose-300">LUT R</th>
                          <th className="px-2 py-1.5 font-semibold text-emerald-300">LUT G</th>
                          <th className="px-2 py-1.5 font-semibold text-sky-300">LUT B</th>
                        </tr>
                      </thead>
                      <tbody className="mono text-[11px] text-app-text">
                        {LUT_SAMPLES.map((sample, index) => (
                          <tr key={sample} className={index % 2 === 0 ? 'bg-app-panel2/40' : 'bg-transparent'}>
                            <td className="px-2.5 py-1 text-app-muted">{sample}</td>
                            <td className="px-2 py-1">{matching.lutR[sample]}</td>
                            <td className="px-2 py-1">{matching.lutG[sample]}</td>
                            <td className="px-2 py-1">{matching.lutB[sample]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-1.5 text-[10px] leading-snug text-app-muted">
                    Setiap intensitas sumber r_k dipetakan ke intensitas target melalui kuantil CDF terdekat.
                  </p>
                </div>
              </div>
            ) : null}

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Rata-rata Sebelum" value={formatNumber(originalStats.mean, 2)} icon={Activity} />
              <StatCard label="Rata-rata Sesudah" value={formatNumber(resultStats.mean, 2)} tone="accent" />
              <StatCard label="Simpangan Baku" value={formatNumber(resultStats.stdDev, 2)} sub={`Sebelum ${formatNumber(originalStats.stdDev, 2)}`} tone="mint" />
              <StatCard label="Entropi Sesudah" value={`${formatNumber(resultStats.entropy, 2)} bit`} sub={`Σp = 1.0000 · ${originalStats.unique} nilai unik asli`} />
            </div>
          </div>
        </Panel>
      </div>

      <TheoryPanel entry={getTheory(THEORY_KEYS[method])} analysis={analysis} />
    </div>
  );
}
