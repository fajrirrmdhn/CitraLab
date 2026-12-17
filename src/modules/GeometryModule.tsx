import { useMemo, useState } from 'react';
import { Eye, Maximize2, Move, SlidersHorizontal } from 'lucide-react';
import {
  flipImage,
  rotateImage,
  scaleImage,
  translateImage,
  type FlipMode,
  type GeometryResult,
} from '../algorithms/geometry';
import { computeHistograms, histogramStats } from '../algorithms/histogram';
import type { InterpolationMode } from '../types';
import { useDebouncedMemo } from '../hooks/useDebouncedMemo';
import { getTheory } from '../data/theoryContent';
import { formatInteger, formatMs, formatNumber, formatPercent } from '../utils/format';
import { ImageSourceCard } from '../components/ImageSourceCard';
import { ModuleHeader } from '../components/ModuleHeader';
import { ImageCompare } from '../components/ImageCompare';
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

type GeometryMethod = 'translate' | 'rotate' | 'scale' | 'flip';

interface GeometryComputation extends GeometryResult {
  kind: GeometryMethod;
  timeMs: number;
}

const METHOD_OPTIONS: { id: GeometryMethod; label: string }[] = [
  { id: 'translate', label: 'Translasi' },
  { id: 'rotate', label: 'Rotasi' },
  { id: 'scale', label: 'Scaling' },
  { id: 'flip', label: 'Flipping' },
];

const THEORY_KEYS: Record<GeometryMethod, string> = {
  translate: 'geometry-translate',
  rotate: 'geometry-rotate',
  scale: 'geometry-scale',
  flip: 'geometry-flip',
};

const INTERPOLATION_OPTIONS: { value: InterpolationMode; label: string }[] = [
  { value: 'bilinear', label: 'Bilinear — halus (4 tetangga)' },
  { value: 'nearest', label: 'Nearest Neighbor — tajam & cepat' },
];

export function GeometryModule({ imageA, onImageAChange }: ModuleProps) {
  const [method, setMethod] = useState<GeometryMethod>('translate');
  const [interpolation, setInterpolation] = useState<InterpolationMode>('bilinear');

  // Translasi
  const [tx, setTx] = useState(60);
  const [ty, setTy] = useState(40);

  // Rotasi
  const [angle, setAngle] = useState(30);
  const [expand, setExpand] = useState(false);
  const [center, setCenter] = useState<'image' | 'origin'>('image');

  // Scaling
  const [scaleX, setScaleX] = useState(1.25);
  const [scaleY, setScaleY] = useState(1.25);
  const [lockAspect, setLockAspect] = useState(true);

  // Flipping
  const [flipMode, setFlipMode] = useState<FlipMode>('horizontal');

  const computed = useDebouncedMemo<GeometryComputation>(() => {
    const started = performance.now();
    const source = imageA.imageData;
    let result: GeometryResult;
    if (method === 'translate') {
      result = translateImage(source, tx, ty, interpolation);
    } else if (method === 'rotate') {
      result = rotateImage(source, { angle, expand, center, interpolation });
    } else if (method === 'scale') {
      result = scaleImage(source, scaleX, scaleY, interpolation);
    } else {
      result = flipImage(source, flipMode);
    }
    return { ...result, kind: method, timeMs: performance.now() - started };
  }, [imageA, method, interpolation, tx, ty, angle, expand, center, scaleX, scaleY, flipMode], 110);

  const { value, pending } = computed;
  const resultImage = value.image;

  const originalStats = useMemo(() => histogramStats(computeHistograms(imageA.imageData).gray), [imageA]);
  const resultStats = useMemo(() => histogramStats(computeHistograms(resultImage).gray), [resultImage]);

  const methodLabel =
    method === 'translate'
      ? `Translasi (${tx}, ${ty})`
      : method === 'rotate'
        ? `Rotasi ${angle}°`
        : method === 'scale'
          ? `Scaling ${scaleX.toFixed(2)}× / ${scaleY.toFixed(2)}×`
          : `Flipping ${flipMode === 'horizontal' ? 'Horizontal' : flipMode === 'vertical' ? 'Vertikal' : 'Horizontal + Vertikal'}`;

  const formula =
    method === 'translate'
      ? 'x = x′ − t_x,   y = y′ − t_y'
      : method === 'rotate'
        ? 'x = cos θ·(x′ − c_x) + sin θ·(y′ − c_y) + c_x\ny = −sin θ·(x′ − c_x) + cos θ·(y′ − c_y) + c_y'
        : method === 'scale'
          ? 'x = x′ / s_x,   y = y′ / s_y'
          : flipMode === 'horizontal'
            ? 'g(x, y) = f(W − 1 − x, y)'
            : flipMode === 'vertical'
              ? 'g(x, y) = f(x, H − 1 − y)'
              : 'g(x, y) = f(W − 1 − x, H − 1 − y)';

  const handleReset = () => {
    setInterpolation('bilinear');
    setTx(60);
    setTy(40);
    setAngle(30);
    setExpand(false);
    setCenter('image');
    setScaleX(1.25);
    setScaleY(1.25);
    setLockAspect(true);
    setFlipMode('horizontal');
  };

  const originalW = imageA.imageData.width;
  const originalH = imageA.imageData.height;
  const outputW = resultImage.width;
  const outputH = resultImage.height;

  const analysis = (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Ukuran Keluaran" value={`${outputW}×${outputH}`} tone="accent" sub={`Asli ${originalW}×${originalH}`} />
        <StatCard label="Area Terisi" value={formatPercent(value.filledPercent, 1)} tone={value.filledPercent > 99.9 ? 'mint' : 'amber'} sub="Sisanya diisi hitam (0,0,0)" />
        <StatCard label="Waktu Komputasi" value={formatMs(value.timeMs)} sub="Inverse mapping per piksel" />
        <StatCard label="Piksel Terisi" value={formatInteger(outputW * outputH * (value.filledPercent / 100))} sub={`Total ${formatInteger(outputW * outputH)} piksel`} />
      </div>
      <InfoNote tone={method !== 'flip' && value.filledPercent < 99.9 ? 'warn' : 'info'}>
        {method === 'translate'
          ? `Translasi (${tx}, ${ty}) px memakai inverse mapping sehingga tidak ada piksel berlubang. Area yang bergeser keluar kanvas (${formatPercent(100 - value.filledPercent, 1)}) diisi hitam. Interpolasi: ${interpolation === 'bilinear' ? 'bilinear' : 'nearest neighbor'}.`
          : method === 'rotate'
            ? `Rotasi ${angle}° terhadap ${center === 'image' ? 'pusat citra' : 'sudut kiri atas (0,0)'} ${expand ? 'dengan kanvas diperluas' : 'tanpa memperluas kanvas'}. ${formatPercent(100 - value.filledPercent, 1)} area kosong diisi hitam. Sudut positif = searah jarum jam pada layar.`
            : method === 'scale'
              ? `Scaling s_x = ${scaleX.toFixed(2)}, s_y = ${scaleY.toFixed(2)} ${lockAspect ? '(aspect ratio terkunci)' : '(bebas)'}. Ukuran berubah dari ${originalW}×${originalH} menjadi ${outputW}×${outputH}. ${interpolation === 'bilinear' ? 'Bilinear merata-rata 4 tetangga sehingga lebih halus.' : 'Nearest neighbor memilih piksel terdekat sehingga tepi tajam namun bergerigi saat diperbesar.'}`
              : `Flipping ${flipMode === 'horizontal' ? 'horizontal' : flipMode === 'vertical' ? 'vertikal' : 'horizontal + vertikal'} adalah permutasi piksel tanpa interpolasi, sehingga 100% lossless dan seluruh area terisi.`}{' '}
        Rata-rata kecerahan hasil <strong>{formatNumber(resultStats.mean, 1)}</strong> (asli{' '}
        <strong>{formatNumber(originalStats.mean, 1)}</strong>).
        {resultStats.stdDev < 0.5 ? ' Hasil tampak seragam (satu warna datar).' : ''}
      </InfoNote>
    </div>
  );

  return (
    <div className="space-y-5">
      <ModuleHeader
        letter="D"
        title="Transformasi Geometri"
        subtitle="Translasi, rotasi, scaling, dan flipping dengan inverse mapping (backward warping) agar tidak ada piksel berlubang. Pilih interpolasi nearest neighbor atau bilinear."
        icon={Move}
        right={<Badge tone="accent">Inverse Mapping</Badge>}
      />

      <ImageSourceCard
        label="Citra A"
        image={imageA}
        onChange={onImageAChange}
        description="Citra yang akan ditransformasi secara geometris."
        className="max-w-2xl"
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Panel className="min-w-0 self-start">
          <PanelHeader
            icon={SlidersHorizontal}
            title="Kontrol Transformasi"
            subtitle="Semua transformasi memakai koordinat kontinu + interpolasi."
          />
          <div className="space-y-3.5 p-4">
            <Tabs<GeometryMethod>
              size="sm"
              ariaLabel="Metode transformasi geometri"
              value={method}
              onChange={setMethod}
              options={METHOD_OPTIONS}
              className="w-full"
            />

            {method === 'translate' ? (
              <>
                <SliderField label="Translasi horizontal t_x" value={tx} min={-500} max={500} step={1} unit=" px" onChange={setTx} />
                <SliderField label="Translasi vertikal t_y" value={ty} min={-500} max={500} step={1} unit=" px" onChange={setTy} />
                <SelectField<InterpolationMode>
                  label="Interpolasi"
                  value={interpolation}
                  onChange={setInterpolation}
                  options={INTERPOLATION_OPTIONS}
                />
                <InfoNote>
                  Piksel tujuan (x′, y′) mengambil sumber (x′ − t_x, y′ − t_y). Pergeseran pecahan (misal 60,5 px) pada
                  mode bilinear akan dihitung dari empat tetangga.
                </InfoNote>
              </>
            ) : null}

            {method === 'rotate' ? (
              <>
                <SliderField label="Sudut rotasi θ" value={angle} min={-180} max={180} step={1} unit="°" onChange={setAngle} help="positif = searah jarum jam" />
                <SelectField<'image' | 'origin'>
                  label="Pusat rotasi"
                  value={center}
                  onChange={setCenter}
                  options={[
                    { value: 'image', label: 'Pusat citra (W/2, H/2)' },
                    { value: 'origin', label: 'Sudut kiri atas (0, 0)' },
                  ]}
                />
                <ToggleField
                  label="Perluas kanvas (expand)"
                  checked={expand}
                  onChange={setExpand}
                  help="Hitung bounding box empat sudut agar seluruh citra tetap terlihat."
                />
                <SelectField<InterpolationMode>
                  label="Interpolasi"
                  value={interpolation}
                  onChange={setInterpolation}
                  options={INTERPOLATION_OPTIONS}
                />
                <InfoNote>
                  Sudut 90° dengan nearest neighbor identik dengan rotasi lossless; sudut non-kelipatan 90° membutuhkan
                  interpolasi sehingga dapat sedikit menghaluskan detail.
                </InfoNote>
              </>
            ) : null}

            {method === 'scale' ? (
              <>
                <ToggleField
                  label="Kunci rasio aspek (s_x = s_y)"
                  checked={lockAspect}
                  onChange={(checked) => {
                    setLockAspect(checked);
                    if (checked) setScaleY(scaleX);
                  }}
                  help="Matikan untuk mendemonstrasikan distorsi (stretch)."
                />
                <SliderField
                  label="Skala horizontal s_x"
                  value={scaleX}
                  min={0.25}
                  max={3}
                  step={0.05}
                  unit="×"
                  format={(v) => v.toFixed(2)}
                  onChange={(next) => {
                    setScaleX(next);
                    if (lockAspect) setScaleY(next);
                  }}
                />
                <SliderField
                  label="Skala vertikal s_y"
                  value={scaleY}
                  min={0.25}
                  max={3}
                  step={0.05}
                  unit="×"
                  format={(v) => v.toFixed(2)}
                  disabled={lockAspect}
                  onChange={(next) => {
                    setScaleY(next);
                    if (lockAspect) setScaleX(next);
                  }}
                  help={lockAspect ? 'Terkunci mengikuti s_x' : undefined}
                />
                <SelectField<InterpolationMode>
                  label="Interpolasi"
                  value={interpolation}
                  onChange={setInterpolation}
                  options={INTERPOLATION_OPTIONS}
                />
                <InfoNote>
                  Ukuran keluaran = round(W × s_x) × round(H × s_y). Mode bilinear lebih halus saat pembesaran;
                  nearest neighbor memperlihatkan efek blok (pixelated).
                </InfoNote>
              </>
            ) : null}

            {method === 'flip' ? (
              <>
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-app-text">Mode pencerminan</p>
                  <Tabs<FlipMode>
                    size="sm"
                    ariaLabel="Mode flipping"
                    value={flipMode}
                    onChange={setFlipMode}
                    options={[
                      { id: 'horizontal', label: 'Horizontal' },
                      { id: 'vertical', label: 'Vertikal' },
                      { id: 'both', label: 'Keduanya' },
                    ]}
                    className="w-full"
                  />
                </div>
                <InfoNote>
                  Flipping adalah permutasi piksel murni tanpa interpolasi: kualitas 100% lossless dan tidak ada area
                  kosong. Horizontal = cermin kiri–kanan, vertikal = cermin atas–bawah.
                </InfoNote>
              </>
            ) : null}

            <div className="formula whitespace-pre-wrap text-[11.5px]">{formula}</div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg border border-app-border/50 bg-app-panel2/50 px-2.5 py-2">
                <p className="label text-[9.5px]">Ukuran asli</p>
                <p className="mono mt-0.5 font-semibold text-app-text">
                  {originalW}×{originalH}
                </p>
              </div>
              <div className="rounded-lg border border-accent/20 bg-accent/5 px-2.5 py-2">
                <p className="label text-[9.5px]">Ukuran keluaran</p>
                <p className="mono mt-0.5 font-semibold text-accent">
                  {outputW}×{outputH}
                </p>
              </div>
            </div>
          </div>
        </Panel>

        <Panel className="min-w-0">
          <PanelHeader
            icon={Eye}
            title="Pratinjau & Perbandingan"
            subtitle="Perhatikan area kosong berwarna hitam dan perbedaan interpolasi."
            action={<Badge tone={pending ? 'amber' : 'mint'}>{pending ? 'Memproses' : 'Selesai'}</Badge>}
          />
          <div className="space-y-3 p-4">
            <ImageCompare
              original={imageA.imageData}
              result={resultImage}
              originalLabel="Citra Asli"
              resultLabel={`Hasil — ${methodLabel}`}
              downloadName={`citralab-geometry-${method}`}
              pending={pending}
              onReset={handleReset}
              onChain={() => chainResult(imageA, resultImage, methodLabel, onImageAChange)}
            />
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Ukuran Keluaran" value={`${outputW}×${outputH}`} tone="accent" icon={Maximize2} sub={`Asli ${originalW}×${originalH}`} />
              <StatCard label="Area Terisi" value={formatPercent(value.filledPercent, 1)} tone={value.filledPercent > 99.9 ? 'mint' : 'amber'} sub="Sisanya hitam" />
              <StatCard label="Waktu" value={formatMs(value.timeMs)} sub={method === 'flip' ? 'Permutasi indeks' : `Inverse ${interpolation === 'bilinear' ? 'bilinear' : 'nearest'}`} />
              <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} sub={`Asli ${formatNumber(originalStats.mean, 1)}`} />
            </div>
          </div>
        </Panel>
      </div>

      <TheoryPanel entry={getTheory(THEORY_KEYS[method])} analysis={analysis} />
    </div>
  );
}
