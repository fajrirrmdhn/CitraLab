import { useMemo, useState, type ReactNode } from 'react';
import {
  Binary,
  Calculator,
  Eye,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  Sun,
  Wand2,
} from 'lucide-react';
import {
  adaptiveThreshold,
  arithmeticOperation,
  binaryStats,
  globalThreshold,
  intensityOperation,
  logicalOperation,
  otsuThreshold,
  prepareSecondImage,
  type ArithmeticOp,
  type IntensityOp,
  type LogicMode,
  type LogicOp,
} from '../algorithms/pixel';
import { computeHistograms, histogramStats } from '../algorithms/histogram';
import { useDebouncedMemo } from '../hooks/useDebouncedMemo';
import { getTheory } from '../data/theoryContent';
import { cn, formatInteger, formatNumber, formatPercent } from '../utils/format';
import { ImageSourceCard } from '../components/ImageSourceCard';
import { ModuleHeader } from '../components/ModuleHeader';
import { ImageCompare } from '../components/ImageCompare';
import { TheoryPanel } from '../components/TheoryPanel';
import {
  Badge,
  Button,
  InfoNote,
  Panel,
  PanelHeader,
  SelectField,
  SliderField,
  StatCard,
  Tabs,
} from '../components/ui';
import { chainResult, type ModuleProps } from './types';

type PixelGroup = 'arithmetic' | 'logic' | 'intensity' | 'threshold';
type AddMode = 'clamp' | 'average' | 'alpha';
type SubtractMode = 'clamp' | 'absolute';
type MultiplyMode = 'image' | 'scalar';
type DivideScale = 'auto' | 'fixed';
type ThresholdMethod = 'global' | 'adaptive';

interface PixelComputation {
  image: ImageData;
  clipped: number;
  zeroDivisions: number;
  scale: number;
  whitePercent: number;
  changedPercent: number;
  resultUnique: number;
}

const GROUP_OPTIONS: { id: PixelGroup; label: string }[] = [
  { id: 'arithmetic', label: 'Aritmetika' },
  { id: 'logic', label: 'Logika' },
  { id: 'intensity', label: 'Intensitas' },
  { id: 'threshold', label: 'Ambang' },
];

const ARITH_OPTIONS: { value: ArithmeticOp; label: string }[] = [
  { value: 'add', label: 'Penjumlahan (A + B)' },
  { value: 'subtract', label: 'Pengurangan (A − B)' },
  { value: 'multiply', label: 'Perkalian (A × B / skalar)' },
  { value: 'divide', label: 'Pembagian (A ÷ B)' },
];

const ARITH_LABEL: Record<ArithmeticOp, string> = {
  add: 'Penjumlahan',
  subtract: 'Pengurangan',
  multiply: 'Perkalian',
  divide: 'Pembagian',
};

const LOGIC_LABEL: Record<LogicOp, string> = {
  and: 'AND',
  or: 'OR',
  xor: 'XOR',
  not: 'NOT',
};

const INTENSITY_LABEL: Record<IntensityOp, string> = {
  brightness: 'Brightness',
  contrast: 'Contrast',
  negative: 'Image Negative',
};

export function PixelModule({ imageA, imageB, onImageAChange, onImageBChange }: ModuleProps) {
  const [group, setGroup] = useState<PixelGroup>('arithmetic');

  // Parameter aritmetika
  const [arithOp, setArithOp] = useState<ArithmeticOp>('add');
  const [addMode, setAddMode] = useState<AddMode>('clamp');
  const [alpha, setAlpha] = useState(0.5);
  const [subtractMode, setSubtractMode] = useState<SubtractMode>('clamp');
  const [multiplyMode, setMultiplyMode] = useState<MultiplyMode>('image');
  const [scalar, setScalar] = useState(1.5);
  const [divideScale, setDivideScale] = useState<DivideScale>('auto');
  const [resizeMode, setResizeMode] = useState<'fit' | 'stretch'>('fit');

  // Parameter logika
  const [logicOp, setLogicOp] = useState<LogicOp>('and');
  const [logicMode, setLogicMode] = useState<LogicMode>('binary');
  const [logicThreshold, setLogicThreshold] = useState(128);

  // Parameter intensitas
  const [intensityOp, setIntensityOp] = useState<IntensityOp>('brightness');
  const [brightness, setBrightness] = useState(30);
  const [contrast, setContrast] = useState(1.5);

  // Parameter threshold
  const [thresholdMethod, setThresholdMethod] = useState<ThresholdMethod>('global');
  const [globalT, setGlobalT] = useState(128);
  const [blockSize, setBlockSize] = useState(15);
  const [adaptiveC, setAdaptiveC] = useState(5);

  const otsu = useMemo(() => otsuThreshold(imageA.imageData), [imageA]);

  const needsB = (() => {
    if (group === 'arithmetic') return !(arithOp === 'multiply' && multiplyMode === 'scalar');
    if (group === 'logic') return logicOp !== 'not';
    return false;
  })();
  const showB = group === 'arithmetic' || group === 'logic';
  const sizeMismatch =
    imageA.imageData.width !== imageB.imageData.width ||
    imageA.imageData.height !== imageB.imageData.height;

  const computed = useDebouncedMemo<PixelComputation>(() => {
    const a = imageA.imageData;
    const b = needsB
      ? prepareSecondImage(imageB.imageData, a.width, a.height, resizeMode)
      : null;

    if (group === 'arithmetic') {
      const result = arithmeticOperation(a, b, arithOp, {
        addMode,
        alpha,
        subtractMode,
        multiplyMode,
        scalar,
        divideScale,
      });
      const stats = histogramStats(computeHistograms(result.image).gray);
      return {
        image: result.image,
        clipped: result.clipped,
        zeroDivisions: result.zeroDivisions,
        scale: result.scale,
        whitePercent: 0,
        changedPercent: 0,
        resultUnique: stats.unique,
      };
    }

    if (group === 'logic') {
      const result = logicalOperation(a, b, logicOp, logicMode, logicThreshold);
      const stats = histogramStats(computeHistograms(result.image).gray);
      return {
        image: result.image,
        clipped: 0,
        zeroDivisions: 0,
        scale: 1,
        whitePercent: result.whitePercent,
        changedPercent: result.changedPercent,
        resultUnique: stats.unique,
      };
    }

    if (group === 'intensity') {
      const value = intensityOp === 'brightness' ? brightness : intensityOp === 'contrast' ? contrast : 0;
      const result = intensityOperation(a, intensityOp, value);
      const stats = histogramStats(computeHistograms(result.image).gray);
      return {
        image: result.image,
        clipped: result.clipped,
        zeroDivisions: 0,
        scale: 1,
        whitePercent: 0,
        changedPercent: 0,
        resultUnique: stats.unique,
      };
    }

    // Threshold
    if (thresholdMethod === 'global') {
      const image = globalThreshold(a, globalT);
      const stats = binaryStats(image);
      return {
        image,
        clipped: 0,
        zeroDivisions: 0,
        scale: 1,
        whitePercent: stats.whitePercent,
        changedPercent: 0,
        resultUnique: 2,
      };
    }
    const image = adaptiveThreshold(a, blockSize, adaptiveC);
    const stats = binaryStats(image);
    return {
      image,
      clipped: 0,
      zeroDivisions: 0,
      scale: 1,
      whitePercent: stats.whitePercent,
      changedPercent: 0,
      resultUnique: 2,
    };
  }, [
    imageA,
    imageB,
    group,
    arithOp,
    addMode,
    alpha,
    subtractMode,
    multiplyMode,
    scalar,
    divideScale,
    resizeMode,
    logicOp,
    logicMode,
    logicThreshold,
    intensityOp,
    brightness,
    contrast,
    thresholdMethod,
    globalT,
    blockSize,
    adaptiveC,
    needsB,
  ], 130);

  const { value, pending } = computed;
  const resultImage = value.image;

  const originalStats = useMemo(() => histogramStats(computeHistograms(imageA.imageData).gray), [imageA]);
  const resultStats = useMemo(() => histogramStats(computeHistograms(resultImage).gray), [resultImage]);

  const methodLabel =
    group === 'arithmetic'
      ? ARITH_LABEL[arithOp]
      : group === 'logic'
        ? `Logika ${LOGIC_LABEL[logicOp]}`
        : group === 'intensity'
          ? INTENSITY_LABEL[intensityOp]
          : thresholdMethod === 'global'
            ? `Global Threshold T=${globalT}`
            : 'Adaptive Threshold';

  const theoryKey =
    group === 'arithmetic'
      ? `pixel-${arithOp}`
      : group === 'logic'
        ? 'pixel-logic'
        : group === 'intensity'
          ? `pixel-${intensityOp}`
          : thresholdMethod === 'global'
            ? 'pixel-threshold-global'
            : 'pixel-threshold-adaptive';

  const handleReset = () => {
    setArithOp('add');
    setAddMode('clamp');
    setAlpha(0.5);
    setSubtractMode('clamp');
    setMultiplyMode('image');
    setScalar(1.5);
    setDivideScale('auto');
    setResizeMode('fit');
    setLogicOp('and');
    setLogicMode('binary');
    setLogicThreshold(128);
    setIntensityOp('brightness');
    setBrightness(30);
    setContrast(1.5);
    setThresholdMethod('global');
    setGlobalT(128);
    setBlockSize(15);
    setAdaptiveC(5);
  };

  const totalChannels = imageA.imageData.width * imageA.imageData.height * 3;
  const clippedPercent = totalChannels > 0 ? (value.clipped / totalChannels) * 100 : 0;

  /* ----------------------------- Analisis ----------------------------- */
  let analysis: ReactNode;
  if (group === 'arithmetic') {
    analysis = (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Rata-rata A" value={formatNumber(originalStats.mean, 1)} />
          <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} tone="accent" />
          <StatCard label="Kanal Ter-clip" value={formatInteger(value.clipped)} sub={formatPercent(clippedPercent)} tone={value.clipped > 0 ? 'amber' : 'mint'} />
          {arithOp === 'divide' ? (
            <StatCard label="Pembagian Nol" value={formatInteger(value.zeroDivisions)} sub={`Skala ×${formatNumber(value.scale, 2)}`} tone={value.zeroDivisions > 0 ? 'amber' : 'default'} />
          ) : (
            <StatCard label="Rentang Hasil" value={`${resultStats.min}–${resultStats.max}`} sub={`σ = ${formatNumber(resultStats.stdDev, 1)}`} />
          )}
        </div>
        <InfoNote tone={arithOp === 'divide' && value.zeroDivisions > 0 ? 'warn' : 'info'}>
          {arithOp === 'add'
            ? `Mode ${addMode === 'clamp' ? 'clamping (A + B)' : addMode === 'average' ? 'rata-rata (A + B)/2' : `alpha blend α=${alpha.toFixed(2)}`} diterapkan. ${formatInteger(value.clipped)} kanal ter-clip dari ${formatInteger(totalChannels)} kanal — area yang ter-clip kehilangan detail.`
            : arithOp === 'subtract'
              ? `Mode ${subtractMode === 'clamp' ? 'clamping max(A − B, 0)' : 'absolut |A − B|'} diterapkan. Rata-rata hasil ${formatNumber(resultStats.mean, 1)} (asli ${formatNumber(originalStats.mean, 1)}).`
              : arithOp === 'multiply'
                ? multiplyMode === 'scalar'
                  ? `Perkalian skalar k = ${scalar.toFixed(2)}. ${formatInteger(value.clipped)} kanal ter-clip; perhatikan area terang yang menjadi putih datar.`
                  : 'Perkalian ternormalisasi (A × B) / 255. Nilai 255 pada B bersifat netral; area B yang gelap menggelapkan A.'
                : `Pembagian memakai proteksi max(B, 1) di ${formatInteger(value.zeroDivisions)} kejadian nol. Mode ${divideScale === 'auto' ? `auto memakai persentil ke-99 rasio (skala ×${formatNumber(value.scale, 2)})` : 'skala tetap ×64'}.`}
          {resultStats.stdDev < 0.5 ? ' Hasil tampak seragam (satu warna datar).' : ''}
        </InfoNote>
      </div>
    );
  } else if (group === 'logic') {
    analysis = (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Operator" value={LOGIC_LABEL[logicOp]} tone="accent" sub={logicMode === 'binary' ? 'Biner 0/255' : 'Bitwise 8-bit'} />
          <StatCard label="Piksel Putih" value={formatPercent(value.whitePercent)} tone="mint" />
          <StatCard label="Berubah vs A" value={formatPercent(value.changedPercent)} tone="amber" />
          <StatCard label="Threshold" value={logicMode === 'binary' ? logicThreshold : '—'} sub={logicMode === 'binary' ? 'Luminance > T' : 'Tanpa threshold'} />
        </div>
        <InfoNote>
          {logicOp === 'not'
            ? `NOT hanya memakai Citra A (${logicMode === 'binary' ? 'biner luminance' : 'bitwise 8-bit per kanal'}); Citra B diabaikan.`
            : `Mode ${logicMode === 'binary' ? `biner dengan T = ${logicThreshold}` : 'bitwise 8-bit'} diterapkan pada A dan B. ${formatPercent(value.whitePercent)} piksel hasil berwarna putih dan ${formatPercent(value.changedPercent)} piksel berbeda dari Citra A.`}
          {logicMode === 'bitwise' ? ' Operasi bitwise pada citra berwarna dapat menghasilkan warna yang tidak alami.' : ''}
        </InfoNote>
      </div>
    );
  } else if (group === 'intensity') {
    analysis = (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Rata-rata Asli" value={formatNumber(originalStats.mean, 1)} />
          <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} tone="accent" />
          <StatCard label="Kanal Ter-clip" value={formatInteger(value.clipped)} sub={formatPercent(clippedPercent)} tone={value.clipped > 0 ? 'amber' : 'mint'} />
          <StatCard label="Rentang Hasil" value={`${resultStats.min}–${resultStats.max}`} sub={`σ = ${formatNumber(resultStats.stdDev, 1)}`} />
        </div>
        <InfoNote>
          {intensityOp === 'brightness'
            ? `Brightness b = ${brightness >= 0 ? '+' : ''}${brightness}: seluruh intensitas digeser ${brightness >= 0 ? 'ke kanan' : 'ke kiri'} pada histogram.`
            : intensityOp === 'contrast'
              ? `Kontras c = ${contrast.toFixed(2)}: jarak intensitas terhadap pivot 128 dikali ${contrast.toFixed(2)}. ${contrast > 1 ? 'Kontras naik, risiko clipping meningkat.' : 'Kontras turun, citra tampak lebih pucat.'}`
              : 'Image negative (255 − I): area terang menjadi gelap dan sebaliknya, tanpa clipping.'}{' '}
          Rata-rata hasil <strong>{formatNumber(resultStats.mean, 1)}</strong> dengan simpangan baku{' '}
          <strong>{formatNumber(resultStats.stdDev, 1)}</strong>.
          {resultStats.stdDev < 0.5 ? ' Citra tampak seragam (satu warna datar).' : ''}
        </InfoNote>
      </div>
    );
  } else {
    analysis = (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Metode" value={thresholdMethod === 'global' ? 'Global' : 'Adaptive'} tone="accent" sub={thresholdMethod === 'global' ? `T = ${globalT}` : `${blockSize}×${blockSize}, C = ${adaptiveC}`} />
          <StatCard label="Piksel Putih" value={formatPercent(value.whitePercent)} tone="mint" />
          <StatCard label="Piksel Hitam" value={formatPercent(100 - value.whitePercent)} />
          <StatCard label="Otsu Otomatis" value={`T* = ${otsu.threshold}`} tone="amber" sub={otsu.valid ? 'Variansi antar-kelas maksimum' : 'Citra hampir seragam'} />
        </div>
        <InfoNote tone={!otsu.valid && thresholdMethod === 'global' ? 'warn' : 'info'}>
          {thresholdMethod === 'global'
            ? `Threshold global T = ${globalT} membagi luminance menjadi hitam (≤ T) dan putih (> T). Otsu memilih T* = ${otsu.threshold}${otsu.valid ? ' dari lembah histogram' : ' (fallback 127 karena variansi antar-kelas nol)'}. ${formatPercent(value.whitePercent)} piksel menjadi putih.`
            : `Adaptive threshold memakai rata-rata lokal ${blockSize}×${blockSize} dari integral image dikurangi C = ${adaptiveC}. Aturannya g > mean − C → putih. ${formatPercent(value.whitePercent)} piksel menjadi putih.`}
        </InfoNote>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ModuleHeader
        letter="B"
        title="Operasi Piksel"
        subtitle="Aritmetika, logika, intensitas, dan thresholding. Semua operasi memproses kanal R, G, B secara langsung dengan clamping dan proteksi pembagian nol."
        icon={Calculator}
        right={<Badge tone="accent">4 Kelompok Operasi</Badge>}
      />

      <div className={cn('grid gap-3', showB ? 'md:grid-cols-2' : 'max-w-2xl')}>
        <ImageSourceCard
          label="Citra A"
          image={imageA}
          onChange={onImageAChange}
          description="Citra utama untuk seluruh operasi."
        />
        {showB ? (
          <ImageSourceCard
            label="Citra B"
            image={imageB}
            onChange={onImageBChange}
            description="Citra kedua untuk aritmetika & logika (otomatis disesuaikan ukurannya)."
          />
        ) : null}
      </div>

      {showB && !needsB ? (
        <InfoNote className="max-w-2xl">
          Operasi <strong>{group === 'logic' ? 'NOT' : 'perkalian skalar'}</strong> hanya membutuhkan Citra A — Citra B
          saat ini diabaikan.
        </InfoNote>
      ) : null}

      {showB && needsB && sizeMismatch ? (
        <InfoNote className="max-w-2xl" tone="warn">
          Ukuran Citra B ({imageB.imageData.width}×{imageB.imageData.height}) berbeda dari Citra A (
          {imageA.imageData.width}×{imageA.imageData.height}). Citra B otomatis disesuaikan dengan mode{' '}
          <strong>{resizeMode === 'fit' ? 'Fit (contain + letterbox)' : 'Stretch (regangan)'}</strong>.
        </InfoNote>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Panel className="min-w-0 self-start">
          <PanelHeader
            icon={SlidersHorizontal}
            title="Kontrol Operasi"
            subtitle="Pilih kelompok operasi dan atur parameternya."
            action={
              <Button size="sm" variant="ghost" onClick={handleReset} title="Reset semua parameter">
                <RotateCcw size={12} />
                Reset
              </Button>
            }
          />
          <div className="space-y-3.5 p-4">
            <Tabs<PixelGroup>
              size="sm"
              ariaLabel="Kelompok operasi piksel"
              value={group}
              onChange={setGroup}
              options={GROUP_OPTIONS}
              className="w-full"
            />

            {group === 'arithmetic' ? (
              <>
                <SelectField<ArithmeticOp>
                  label="Operasi aritmetika"
                  value={arithOp}
                  onChange={setArithOp}
                  options={ARITH_OPTIONS}
                />
                {arithOp === 'add' ? (
                  <>
                    <SelectField<AddMode>
                      label="Mode penjumlahan"
                      value={addMode}
                      onChange={setAddMode}
                      options={[
                        { value: 'clamp', label: 'Clamping A + B (0–255)' },
                        { value: 'average', label: 'Rata-rata (A + B) / 2' },
                        { value: 'alpha', label: 'Alpha blend α·A + (1−α)·B' },
                      ]}
                    />
                    {addMode === 'alpha' ? (
                      <SliderField label="Alpha (α)" value={alpha} min={0} max={1} step={0.05} onChange={setAlpha} format={(v) => v.toFixed(2)} />
                    ) : null}
                  </>
                ) : null}
                {arithOp === 'subtract' ? (
                  <SelectField<SubtractMode>
                    label="Mode pengurangan"
                    value={subtractMode}
                    onChange={setSubtractMode}
                    options={[
                      { value: 'clamp', label: 'Clamping max(A − B, 0)' },
                      { value: 'absolute', label: 'Nilai absolut |A − B|' },
                    ]}
                  />
                ) : null}
                {arithOp === 'multiply' ? (
                  <>
                    <SelectField<MultiplyMode>
                      label="Mode perkalian"
                      value={multiplyMode}
                      onChange={setMultiplyMode}
                      options={[
                        { value: 'image', label: 'Dua citra: (A × B) / 255' },
                        { value: 'scalar', label: 'Skalar: k × A' },
                      ]}
                    />
                    {multiplyMode === 'scalar' ? (
                      <SliderField label="Skalar k" value={scalar} min={0.1} max={4} step={0.05} onChange={setScalar} format={(v) => v.toFixed(2)} />
                    ) : null}
                  </>
                ) : null}
                {arithOp === 'divide' ? (
                  <SelectField<DivideScale>
                    label="Skala visual pembagian"
                    value={divideScale}
                    onChange={setDivideScale}
                    options={[
                      { value: 'auto', label: 'Auto — normalisasi persentil ke-99' },
                      { value: 'fixed', label: 'Tetap — rasio × 64' },
                    ]}
                    help="Pembagian nol diamankan dengan max(B, 1)."
                  />
                ) : null}
                <SelectField<'fit' | 'stretch'>
                  label="Penyesuaian ukuran Citra B"
                  value={resizeMode}
                  onChange={setResizeMode}
                  options={[
                    { value: 'fit', label: 'Fit — pertahankan rasio aspek (letterbox)' },
                    { value: 'stretch', label: 'Stretch — regangkan ke ukuran A' },
                  ]}
                  help={sizeMismatch ? 'Ukuran B berbeda, mode ini akan dipakai.' : 'Ukuran A dan B sama; mode belum berpengaruh.'}
                />
              </>
            ) : null}

            {group === 'logic' ? (
              <>
                <SelectField<LogicOp>
                  label="Operator logika"
                  value={logicOp}
                  onChange={setLogicOp}
                  options={[
                    { value: 'and', label: 'AND — irisan (keduanya putih)' },
                    { value: 'or', label: 'OR — gabungan (salah satu putih)' },
                    { value: 'xor', label: 'XOR — eksklusif (berbeda)' },
                    { value: 'not', label: 'NOT — komplemen Citra A' },
                  ]}
                  help={logicOp === 'not' ? 'NOT hanya memakai Citra A.' : undefined}
                />
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-app-text">Mode representasi</p>
                  <Tabs<LogicMode>
                    size="sm"
                    ariaLabel="Mode operasi logika"
                    value={logicMode}
                    onChange={setLogicMode}
                    options={[
                      { id: 'binary', label: 'Biner 0/255' },
                      { id: 'bitwise', label: 'Bitwise 8-bit' },
                    ]}
                    className="w-full"
                  />
                </div>
                {logicMode === 'binary' ? (
                  <SliderField label="Threshold binerisasi T" value={logicThreshold} min={0} max={255} step={1} onChange={setLogicThreshold} help="Luminance > T → putih" />
                ) : (
                  <InfoNote>Mode bitwise bekerja langsung pada 8 bit setiap kanal tanpa threshold.</InfoNote>
                )}
                {logicOp !== 'not' ? (
                  <SelectField<'fit' | 'stretch'>
                    label="Penyesuaian ukuran Citra B"
                    value={resizeMode}
                    onChange={setResizeMode}
                    options={[
                      { value: 'fit', label: 'Fit — pertahankan rasio aspek' },
                      { value: 'stretch', label: 'Stretch — regangkan' },
                    ]}
                  />
                ) : null}
              </>
            ) : null}

            {group === 'intensity' ? (
              <>
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-app-text">Operasi intensitas</p>
                  <Tabs<IntensityOp>
                    size="sm"
                    ariaLabel="Operasi intensitas"
                    value={intensityOp}
                    onChange={setIntensityOp}
                    options={[
                      { id: 'brightness', label: 'Brightness' },
                      { id: 'contrast', label: 'Contrast' },
                      { id: 'negative', label: 'Negative' },
                    ]}
                    className="w-full"
                  />
                </div>
                {intensityOp === 'brightness' ? (
                  <SliderField label="Brightness b" value={brightness} min={-150} max={150} step={1} onChange={setBrightness} help="I + b" />
                ) : null}
                {intensityOp === 'contrast' ? (
                  <SliderField label="Faktor kontras c" value={contrast} min={0.2} max={3} step={0.05} onChange={setContrast} format={(v) => v.toFixed(2)} unit="×" help="c·(I − 128) + 128" />
                ) : null}
                {intensityOp === 'negative' ? (
                  <InfoNote>Image negative tidak memiliki parameter: setiap kanal diubah menjadi 255 − I.</InfoNote>
                ) : null}
              </>
            ) : null}

            {group === 'threshold' ? (
              <>
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-app-text">Metode thresholding</p>
                  <Tabs<ThresholdMethod>
                    size="sm"
                    ariaLabel="Metode thresholding"
                    value={thresholdMethod}
                    onChange={setThresholdMethod}
                    options={[
                      { id: 'global', label: 'Global Threshold' },
                      { id: 'adaptive', label: 'Adaptive Threshold' },
                    ]}
                    className="w-full"
                  />
                </div>
                {thresholdMethod === 'global' ? (
                  <>
                    <SliderField label="Threshold manual T" value={globalT} min={0} max={255} step={1} onChange={setGlobalT} help="Y > T → putih" />
                    <div className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-amber-300">
                          <Wand2 size={13} />
                          Otsu otomatis
                        </span>
                        <span className="mono rounded-md border border-amber-400/25 bg-app-panel/60 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                          T* = {otsu.threshold}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[10.5px] leading-snug text-app-muted">
                        {otsu.valid
                          ? 'Memaksimalkan variansi antar-kelas dari histogram luminance.'
                          : 'Citra hampir seragam (variansi antar-kelas nol); Otsu memakai fallback 127.'}
                      </p>
                      <Button
                        size="sm"
                        variant="soft"
                        className="mt-2 w-full justify-center"
                        disabled={!otsu.valid}
                        onClick={() => setGlobalT(otsu.threshold)}
                      >
                        <Wand2 size={12} />
                        Gunakan Threshold Otsu
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <SliderField label="Ukuran jendela (blockSize)" value={blockSize} min={3} max={31} step={2} onChange={setBlockSize} unit="×" format={(v) => `${v}×${v}`} help="Rata-rata lokal k×k (ganjil)" />
                    <SliderField label="Konstanta C" value={adaptiveC} min={-30} max={30} step={1} onChange={setAdaptiveC} help="putih jika g > mean − C" />
                    <InfoNote>
                      Rata-rata lokal dihitung O(1) per piksel menggunakan <strong>integral image</strong>, sehingga
                      blockSize besar tetap cepat.
                    </InfoNote>
                  </>
                )}
              </>
            ) : null}

            <div className="formula text-[11.5px]">
              {group === 'arithmetic' && arithOp === 'add' ? 'C = clamp(A + B, 0, 255)' : null}
              {group === 'arithmetic' && arithOp === 'subtract' ? 'C = clamp(A − B, 0, 255)  atau  |A − B|' : null}
              {group === 'arithmetic' && arithOp === 'multiply' ? (multiplyMode === 'scalar' ? 'C = clamp(k · A, 0, 255)' : 'C = (A × B) / 255') : null}
              {group === 'arithmetic' && arithOp === 'divide' ? 'C = clamp((A / max(B, 1)) × skala, 0, 255)' : null}
              {group === 'logic' ? (logicMode === 'binary' ? `a = [Y > ${logicThreshold}],  c = a ${logicOp.toUpperCase()} b` : 'c = a bitwise-op b  (per kanal 8-bit)') : null}
              {group === 'intensity' && intensityOp === 'brightness' ? 'I′ = clamp(I + b, 0, 255)' : null}
              {group === 'intensity' && intensityOp === 'contrast' ? 'I′ = clamp(c · (I − 128) + 128, 0, 255)' : null}
              {group === 'intensity' && intensityOp === 'negative' ? 'I′ = 255 − I' : null}
              {group === 'threshold' && thresholdMethod === 'global' ? 'g = 255 jika Y > T, selain itu 0' : null}
              {group === 'threshold' && thresholdMethod === 'adaptive' ? 'g = 255 jika f(x,y) > mean(k×k) − C' : null}
            </div>
          </div>
        </Panel>

        <Panel className="min-w-0">
          <PanelHeader
            icon={Eye}
            title="Pratinjau & Perbandingan"
            subtitle="Hasil operasi piksel dibandingkan dengan Citra A."
            action={<Badge tone={pending ? 'amber' : 'mint'}>{pending ? 'Memproses' : 'Selesai'}</Badge>}
          />
          <div className="space-y-3 p-4">
            <ImageCompare
              original={imageA.imageData}
              result={resultImage}
              originalLabel="Citra A"
              resultLabel={`Hasil — ${methodLabel}`}
              downloadName={`citralab-${group}-${group === 'arithmetic' ? arithOp : group === 'logic' ? logicOp : group === 'intensity' ? intensityOp : thresholdMethod}`}
              pending={pending}
              onReset={handleReset}
              onChain={() => chainResult(imageA, resultImage, methodLabel, onImageAChange)}
            />

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {group === 'arithmetic' ? (
                <>
                  <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} tone="accent" icon={Calculator} />
                  <StatCard label="Kanal Ter-clip" value={formatInteger(value.clipped)} tone={value.clipped > 0 ? 'amber' : 'mint'} sub={formatPercent(clippedPercent)} />
                  {arithOp === 'divide' ? (
                    <StatCard label="Pembagian Nol" value={formatInteger(value.zeroDivisions)} tone={value.zeroDivisions > 0 ? 'amber' : 'default'} sub={`Skala ×${formatNumber(value.scale, 2)}`} />
                  ) : (
                    <StatCard label="Rentang Hasil" value={`${resultStats.min}–${resultStats.max}`} sub={`σ ${formatNumber(resultStats.stdDev, 1)}`} />
                  )}
                  <StatCard label="Nilai Unik" value={formatInteger(value.resultUnique)} sub={`Entropi ${formatNumber(resultStats.entropy, 2)} bit`} />
                </>
              ) : group === 'logic' ? (
                <>
                  <StatCard label="Operator" value={LOGIC_LABEL[logicOp]} tone="accent" icon={Binary} />
                  <StatCard label="Piksel Putih" value={formatPercent(value.whitePercent)} tone="mint" />
                  <StatCard label="Berubah vs A" value={formatPercent(value.changedPercent)} tone="amber" />
                  <StatCard label="Mode" value={logicMode === 'binary' ? 'Biner' : 'Bitwise'} sub={logicMode === 'binary' ? `T = ${logicThreshold}` : '8-bit'} />
                </>
              ) : group === 'intensity' ? (
                <>
                  <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} tone="accent" icon={Sun} />
                  <StatCard label="Rata-rata Asli" value={formatNumber(originalStats.mean, 1)} />
                  <StatCard label="Kanal Ter-clip" value={formatInteger(value.clipped)} tone={value.clipped > 0 ? 'amber' : 'mint'} sub={formatPercent(clippedPercent)} />
                  <StatCard label="Simpangan Baku" value={formatNumber(resultStats.stdDev, 1)} sub={`Asli ${formatNumber(originalStats.stdDev, 1)}`} />
                </>
              ) : (
                <>
                  <StatCard label="Piksel Putih" value={formatPercent(value.whitePercent)} tone="mint" icon={Scan} />
                  <StatCard label="Piksel Hitam" value={formatPercent(100 - value.whitePercent)} />
                  <StatCard label={thresholdMethod === 'global' ? 'Threshold T' : 'Jendela'} value={thresholdMethod === 'global' ? globalT : `${blockSize}×${blockSize}`} tone="accent" />
                  <StatCard label="Otsu T*" value={otsu.threshold} tone="amber" sub={otsu.valid ? 'Optimal' : 'Fallback'} />
                </>
              )}
            </div>
          </div>
        </Panel>
      </div>

      <TheoryPanel entry={getTheory(theoryKey)} analysis={analysis} />
    </div>
  );
}
