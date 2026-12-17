import { useMemo, useState } from 'react';
import { Eye, Filter, Layers, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  gaussianBlur,
  gaussianKernel2D,
  kernelSum,
  gradientSharpnessIndex,
  laplacianKernel,
  sharpenImage,
  sharpenKernel,
  type HighPassVariant,
  type KernelSize,
} from '../algorithms/filters';
import { useDebouncedMemo } from '../hooks/useDebouncedMemo';
import { getTheory } from '../data/theoryContent';
import { formatMs, formatNumber } from '../utils/format';
import { ImageSourceCard } from '../components/ImageSourceCard';
import { ModuleHeader } from '../components/ModuleHeader';
import { ImageCompare } from '../components/ImageCompare';
import { KernelMatrix } from '../components/KernelMatrix';
import { TheoryPanel } from '../components/TheoryPanel';
import {
  Badge,
  InfoNote,
  Panel,
  PanelHeader,
  SliderField,
  StatCard,
  Tabs,
} from '../components/ui';
import { chainResult, type ModuleProps } from './types';

type FilterMethod = 'gaussian' | 'highpass';
type HighPassView = 'sharpened' | 'edge';

interface FilterComputation {
  kind: FilterMethod;
  gaussian?: ImageData;
  sharpened?: ImageData;
  edgeMap?: ImageData;
  edgeMeanAbs: number;
  edgeMaxAbs: number;
  timeMs: number;
}

const METHOD_OPTIONS: { id: FilterMethod; label: string }[] = [
  { id: 'gaussian', label: 'Low-Pass Gaussian' },
  { id: 'highpass', label: 'High-Pass Sharpening' },
];

const SIZE_OPTIONS: { id: string; label: string }[] = [
  { id: '3', label: '3×3' },
  { id: '5', label: '5×5' },
  { id: '7', label: '7×7' },
];

const VARIANT_OPTIONS: { id: HighPassVariant; label: string }[] = [
  { id: '4', label: '4-Neighbor' },
  { id: '8', label: '8-Neighbor' },
];

export function FilterModule({ imageA, onImageAChange }: ModuleProps) {
  const [method, setMethod] = useState<FilterMethod>('gaussian');
  const [kernelSize, setKernelSize] = useState<KernelSize>(5);
  const [sigma, setSigma] = useState(1.0);
  const [variant, setVariant] = useState<HighPassVariant>('4');
  const [strength, setStrength] = useState(1.0);
  const [edgeView, setEdgeView] = useState<HighPassView>('sharpened');

  const gaussianMatrix = useMemo(() => gaussianKernel2D(kernelSize, sigma), [kernelSize, sigma]);
  const sharpeningMatrix = useMemo(() => sharpenKernel(variant, strength), [variant, strength]);
  const laplacianMatrix = useMemo(() => laplacianKernel(variant), [variant]);

  const computed = useDebouncedMemo<FilterComputation>(() => {
    const source = imageA.imageData;
    if (method === 'gaussian') {
      const result = gaussianBlur(source, kernelSize, sigma);
      return {
        kind: 'gaussian',
        gaussian: result.image,
        edgeMeanAbs: 0,
        edgeMaxAbs: 0,
        timeMs: result.timeMs,
      };
    }
    const result = sharpenImage(source, variant, strength);
    return {
      kind: 'highpass',
      sharpened: result.sharpened,
      edgeMap: result.edgeMap,
      edgeMeanAbs: result.edgeMeanAbs,
      edgeMaxAbs: result.edgeMaxAbs,
      timeMs: result.timeMs,
    };
  }, [imageA, method, kernelSize, sigma, variant, strength], 160);

  const { value, pending } = computed;
  const ready = value.kind === method;
  const resultImage =
    method === 'gaussian'
      ? ready && value.gaussian
        ? value.gaussian
        : imageA.imageData
      : ready
        ? edgeView === 'edge'
          ? value.edgeMap ?? imageA.imageData
          : value.sharpened ?? imageA.imageData
        : imageA.imageData;

  const gradientOriginal = useMemo(() => gradientSharpnessIndex(imageA.imageData), [imageA]);
  const gradientResult = useMemo(() => gradientSharpnessIndex(resultImage), [resultImage]);

  const methodLabel =
    method === 'gaussian'
      ? `Gaussian ${kernelSize}×${kernelSize} (σ=${sigma.toFixed(1)})`
      : edgeView === 'edge'
        ? 'Peta Tepi / High-Pass Mentah'
        : `Sharpening k=${strength.toFixed(1)} (${variant}-neighbor)`;

  const theoryKey = method === 'gaussian' ? 'filter-gaussian' : 'filter-highpass';

  const handleReset = () => {
    setKernelSize(5);
    setSigma(1.0);
    setVariant('4');
    setStrength(1.0);
    setEdgeView('sharpened');
  };

  const gradientDrop =
    gradientOriginal > 0 ? ((gradientOriginal - gradientResult) / gradientOriginal) * 100 : 0;
  const gradientRise =
    gradientOriginal > 0 ? ((gradientResult - gradientOriginal) / gradientOriginal) * 100 : 0;

  const analysis =
    method === 'gaussian' ? (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Kernel & Sigma" value={`${kernelSize}×${kernelSize} · σ=${sigma.toFixed(1)}`} tone="accent" sub={`Jumlah bobot = ${formatNumber(kernelSum(gaussianMatrix), 4)}`} />
          <StatCard label="Indeks Ketajaman Asli" value={formatNumber(gradientOriginal, 2)} sub="RMS gradien √mean(Δx²+Δy²)" />
          <StatCard label="Indeks Ketajaman Hasil" value={formatNumber(gradientResult, 2)} tone="mint" sub={`${gradientDrop >= 0 ? 'Turun' : 'Naik'} ${formatNumber(Math.abs(gradientDrop), 1)}%`} />
          <StatCard label="Waktu Komputasi" value={formatMs(ready ? value.timeMs : 0)} sub="Separable 2 pass 1D" />
        </div>
        <InfoNote>
          Gaussian menurunkan energi frekuensi tinggi: indeks ketajaman (RMS gradien) turun dari{' '}
          <strong>{formatNumber(gradientOriginal, 2)}</strong> menjadi <strong>{formatNumber(gradientResult, 2)}</strong>{' '}
          ({formatNumber(Math.abs(gradientDrop), 1)}%). Berbeda dari filter rata-rata yang memberi bobot sama pada
          semua tetangga, Gaussian memberi bobot menurun mulus secara radial sehingga respons frekuensinya halus,
          isotropik, dan minim artefak blok/ringing. Jumlah seluruh bobot kernel adalah{' '}
          <strong>{formatNumber(kernelSum(gaussianMatrix), 4)}</strong>, sehingga kecerahan rata-rata tidak bergeser.
          {gradientOriginal < 0.01 ? ' Citra asli datar (satu warna), sehingga indeks ketajaman nol.' : ''}
        </InfoNote>
      </div>
    ) : (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Kekuatan k" value={strength.toFixed(1)} tone="accent" sub={`Varian ${variant}-neighbor`} />
          <StatCard label="Mean |∇²f|" value={formatNumber(ready ? value.edgeMeanAbs : 0, 2)} sub="Rata-rata tepi mentah" />
          <StatCard label="Max |∇²f|" value={formatNumber(ready ? value.edgeMaxAbs : 0, 1)} tone="amber" sub="Tepi terkuat" />
          <StatCard label="Indeks Ketajaman" value={formatNumber(gradientResult, 2)} tone="mint" sub={edgeView === 'sharpened' ? `${gradientRise >= 0 ? 'Naik' : 'Turun'} ${formatNumber(Math.abs(gradientRise), 1)}% dari asli` : 'Tampilan peta tepi mentah'} />
        </div>
        <InfoNote tone="warn">
          {edgeView === 'edge'
            ? 'Peta tepi mentah = |∇²f| (nilai absolut Laplacian luminance). Tampilan ini tidak dipengaruhi slider k; gunakan untuk melihat tepi dan noise yang akan diperkuat.'
            : `Sharpening menambahkan k·∇²f ke citra asli (k = ${strength.toFixed(1)}). Pada mode sharpening, indeks ketajaman berubah dari ${formatNumber(gradientOriginal, 2)} menjadi ${formatNumber(gradientResult, 2)} (${gradientRise >= 0 ? '+' : ''}${formatNumber(gradientRise, 1)}%). Karena high-pass memperkuat semua frekuensi tinggi, noise pada area datar ikut menguat. Gunakan k terlalu besar akan menimbulkan halo/overshoot dan clipping.`}
        </InfoNote>
      </div>
    );

  return (
    <div className="space-y-5">
      <ModuleHeader
        letter="E"
        title="Penapisan Spasial"
        subtitle="Fitur pilihan (NPM[9] = 1): Low-Pass Gaussian untuk penghalusan dan High-Pass Laplacian untuk penajaman. Konvolusi 2D manual dengan border replicate + visualisasi matriks kernel."
        icon={Filter}
        right={<Badge tone="mint">Fitur Pilihan · NPM[9] = 1</Badge>}
      />

      <ImageSourceCard
        label="Citra A"
        image={imageA}
        onChange={onImageAChange}
        description="Coba citra Foto Sintetik Bernoise untuk melihat efek noise dan tepi."
        className="max-w-2xl"
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Panel className="min-w-0 self-start">
          <PanelHeader
            icon={SlidersHorizontal}
            title="Kontrol Penapisan"
            subtitle="Parameter kernel dan tampilan hasil."
          />
          <div className="space-y-3.5 p-4">
            <Tabs<FilterMethod>
              size="sm"
              ariaLabel="Jenis filter spasial"
              value={method}
              onChange={setMethod}
              options={METHOD_OPTIONS}
              className="w-full"
            />

            {method === 'gaussian' ? (
              <>
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-app-text">Ukuran kernel Gaussian</p>
                  <Tabs<string>
                    size="sm"
                    ariaLabel="Ukuran kernel Gaussian"
                    value={String(kernelSize)}
                    onChange={(next) => setKernelSize(Number(next) as KernelSize)}
                    options={SIZE_OPTIONS}
                    className="w-full"
                  />
                </div>
                <SliderField
                  label="Simpangan baku σ"
                  value={sigma}
                  min={0.5}
                  max={3}
                  step={0.1}
                  format={(v) => v.toFixed(1)}
                  onChange={setSigma}
                  help="Semakin besar σ, semakin lebar penghalusan"
                />
                <KernelMatrix
                  matrix={gaussianMatrix}
                  title={`Matriks Kernel Gaussian ${kernelSize}×${kernelSize}`}
                  caption="Bobot ternormalisasi · border replicate"
                  digits={4}
                />
                <InfoNote>
                  Kernel dihitung dari <strong>G₂(x,y) = G(x)·G(y)</strong> lalu dinormalisasi. Konvolusi dilakukan
                  sebagai dua pass 1D (horizontal lalu vertikal) yang ekuivalen secara matematis dengan konvolusi 2D.
                </InfoNote>
              </>
            ) : (
              <>
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-app-text">Varian kernel Laplacian</p>
                  <Tabs<HighPassVariant>
                    size="sm"
                    ariaLabel="Varian kernel Laplacian"
                    value={variant}
                    onChange={setVariant}
                    options={VARIANT_OPTIONS}
                    className="w-full"
                  />
                </div>
                <SliderField
                  label="Kekuatan sharpening k"
                  value={strength}
                  min={0.2}
                  max={3}
                  step={0.1}
                  format={(v) => v.toFixed(1)}
                  onChange={setStrength}
                  help="g = f + k · ∇²f"
                />
                <div className="space-y-3 rounded-xl border border-app-border/60 bg-app-panel2/40 p-3">
                  <KernelMatrix
                    matrix={sharpeningMatrix}
                    title={`Kernel Sharpening I + k·L (k=${strength.toFixed(1)})`}
                    caption="Dipakai untuk hasil sharpening"
                    digits={2}
                  />
                  <div className="h-px bg-app-border/60" />
                  <KernelMatrix
                    matrix={laplacianMatrix}
                    title={`Kernel Laplacian Mentah (${variant}-neighbor)`}
                    caption="Penghasil peta tepi |∇²f|"
                    digits={0}
                  />
                </div>
                <InfoNote>
                  Pada k = 1, kernel sharpening 4-neighbor menjadi <strong>[[0,−1,0],[−1,5,−1],[0,−1,0]]</strong> dan
                  8-neighbor menjadi <strong>[[−1,−1,−1],[−1,9,−1],[−1,−1,−1]]</strong>. Nilai absolut peta tepi
                  ditampilkan pada mode "Peta Tepi Mentah".
                </InfoNote>
              </>
            )}

            <div className="formula whitespace-pre-wrap text-[11.5px]">
              {method === 'gaussian'
                ? 'G₂(x,y) = exp(−(x²+y²)/(2σ²)) / ΣΣ\nJumlah bobot = 1.000'
                : '∇²f = Σ tetangga − 4f  (4-neighbor)  /  Σ 8 tetangga − 8f\nSharpening: g = clamp(f + k·∇²f, 0, 255)'}
            </div>
          </div>
        </Panel>

        <Panel className="min-w-0">
          <PanelHeader
            icon={Eye}
            title="Pratinjau & Perbandingan"
            subtitle="Bandingkan citra asli dengan hasil penapisan."
            action={<Badge tone={pending ? 'amber' : 'mint'}>{pending ? 'Memproses' : 'Selesai'}</Badge>}
          />
          <div className="space-y-3 p-4">
            {method === 'highpass' ? (
              <Tabs<HighPassView>
                size="sm"
                ariaLabel="Tampilan hasil high-pass"
                value={edgeView}
                onChange={setEdgeView}
                options={[
                  { id: 'sharpened', label: 'Hasil Sharpening', icon: <Sparkles size={12} /> },
                  { id: 'edge', label: 'Peta Tepi / High-Pass Mentah', icon: <Layers size={12} /> },
                ]}
                className="w-fit max-w-full"
              />
            ) : null}

            <ImageCompare
              original={imageA.imageData}
              result={resultImage}
              originalLabel="Citra Asli"
              resultLabel={`Hasil — ${methodLabel}`}
              downloadName={`citralab-${method}${method === 'highpass' ? `-${edgeView}` : ''}`}
              pending={pending}
              onReset={handleReset}
              onChain={() => chainResult(imageA, resultImage, methodLabel, onImageAChange)}
            />

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {method === 'gaussian' ? (
                <>
                  <StatCard label="Waktu" value={formatMs(ready ? value.timeMs : 0)} icon={Filter} />
                  <StatCard label="Kernel" value={`${kernelSize}×${kernelSize}`} tone="accent" sub={`σ = ${sigma.toFixed(1)}`} />
                  <StatCard label="Indeks Ketajaman" value={formatNumber(gradientResult, 2)} tone="mint" sub={`Asli ${formatNumber(gradientOriginal, 2)}`} />
                  <StatCard label="Jumlah Bobot" value={formatNumber(kernelSum(gaussianMatrix), 4)} sub="Ternormalisasi = 1" />
                </>
              ) : (
                <>
                  <StatCard label="Waktu" value={formatMs(ready ? value.timeMs : 0)} icon={Sparkles} />
                  <StatCard label="Mean |∇²f|" value={formatNumber(ready ? value.edgeMeanAbs : 0, 2)} tone="accent" />
                  <StatCard label="Max |∇²f|" value={formatNumber(ready ? value.edgeMaxAbs : 0, 1)} tone="amber" />
                  <StatCard label="Kekuatan k" value={strength.toFixed(1)} tone="mint" sub={`${variant}-neighbor`} />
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
