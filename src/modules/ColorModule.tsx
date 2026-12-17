import { useMemo, useState } from 'react';
import {
  Binary,
  CircleDot,
  Eye,
  Layers,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import { convertToHsv, convertToYCbCr, rgbToBinary, rgbToGrayscale, type ColorChannel } from '../algorithms/color';
import { computeHistograms, histogramStats } from '../algorithms/histogram';
import { binaryStats } from '../algorithms/pixel';
import type { GrayMode } from '../algorithms/color';
import { useDebouncedMemo } from '../hooks/useDebouncedMemo';
import { getTheory } from '../data/theoryContent';
import { formatInteger, formatNumber, formatPercent } from '../utils/format';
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
} from '../components/ui';
import { chainResult, type ModuleProps } from './types';

type ColorMethod = 'gray' | 'binary' | 'hsv' | 'ycbcr';

interface ColorComputation {
  kind: ColorMethod;
  result: ImageData;
  channels: ColorChannel[];
  stats: ReturnType<typeof convertToHsv>['stats'] | null;
}

const METHOD_OPTIONS: { id: ColorMethod; label: string }[] = [
  { id: 'gray', label: 'Grayscale' },
  { id: 'binary', label: 'Biner' },
  { id: 'hsv', label: 'HSV' },
  { id: 'ycbcr', label: 'YCbCr' },
];

const THEORY_KEYS: Record<ColorMethod, string> = {
  gray: 'color-grayscale',
  binary: 'color-binary',
  hsv: 'color-hsv',
  ycbcr: 'color-ycbcr',
};

export function ColorModule({
  imageA,
  onImageAChange,
}: ModuleProps) {
  const [method, setMethod] = useState<ColorMethod>('gray');
  const [grayMode, setGrayMode] = useState<GrayMode>('luminance');
  const [threshold, setThreshold] = useState(128);
  const [channelKey, setChannelKey] = useState('combined');

  const computed = useDebouncedMemo<ColorComputation>(() => {
    const source = imageA.imageData;
    if (method === 'gray') {
      return {
        kind: 'gray',
        result: rgbToGrayscale(source, grayMode),
        channels: [],
        stats: null,
      };
    }
    if (method === 'binary') {
      return {
        kind: 'binary',
        result: rgbToBinary(source, threshold),
        channels: [],
        stats: null,
      };
    }
    if (method === 'hsv') {
      const output = convertToHsv(source);
      return {
        kind: 'hsv',
        result: output.combined,
        channels: [
          { key: 'combined', label: 'Gabungan (Pseudo-RGB)', image: output.combined },
          ...output.channels,
        ],
        stats: output.stats,
      };
    }
    const output = convertToYCbCr(source);
    return {
      kind: 'ycbcr',
      result: output.combined,
      channels: [
        { key: 'combined', label: 'Gabungan (Pseudo-RGB)', image: output.combined },
        ...output.channels,
      ],
      stats: output.stats,
    };
  }, [imageA, method, grayMode, threshold], 70);

  const { value, pending } = computed;
  const channels = value.channels;
  const activeChannel = channels.find((channel) => channel.key === channelKey) ?? channels[0];
  const displayImage = activeChannel?.image ?? value.result;

  const originalStats = useMemo(() => histogramStats(computeHistograms(imageA.imageData).gray), [imageA]);
  const resultStats = useMemo(() => histogramStats(computeHistograms(displayImage).gray), [displayImage]);
  const whitePercent = useMemo(
    () => (value.kind === 'binary' ? binaryStats(displayImage).whitePercent : 0),
    [displayImage, value.kind],
  );

  const methodLabel =
    method === 'gray'
      ? grayMode === 'luminance'
        ? 'Grayscale Luminance'
        : 'Grayscale Average'
      : method === 'binary'
        ? 'Biner'
        : method === 'hsv'
          ? 'HSV'
          : 'YCbCr';

  const resultLabel = activeChannel ? activeChannel.label : methodLabel;
  const specificStats = value.kind === method ? value.stats : null;

  const handleReset = () => {
    setGrayMode('luminance');
    setThreshold(128);
    setChannelKey('combined');
  };

  const analysis =
    method === 'gray' ? (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Rata-rata Asli" value={formatNumber(originalStats.mean, 1)} sub="Luminance sebelum konversi" />
          <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} tone="accent" sub={grayMode === 'luminance' ? 'BT.601' : 'Average'} />
          <StatCard label="Rentang Hasil" value={`${resultStats.min}–${resultStats.max}`} sub={`Simpangan baku ${formatNumber(resultStats.stdDev, 1)}`} />
          <StatCard label="Nilai Unik" value={formatInteger(resultStats.unique)} sub={`Entropi ${formatNumber(resultStats.entropy, 2)} bit`} />
        </div>
        <InfoNote>
          Rumus <strong>{grayMode === 'luminance' ? 'Luminance BT.601' : 'Average'}</strong> menghasilkan rata-rata{' '}
          <strong>{formatNumber(resultStats.mean, 2)}</strong>. Karena bobot hijau paling besar (0,587), objek hijau
          tampak lebih terang pada mode Luminance. Rentang intensitas hasil {resultStats.min}–{resultStats.max}
          {resultStats.stdDev < 0.5 ? ' — citra ini hampir seragam (satu warna datar).' : '.'}
        </InfoNote>
      </div>
    ) : method === 'binary' ? (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Threshold T" value={threshold} tone="amber" sub="Luminance > T → putih" />
          <StatCard label="Piksel Putih" value={formatPercent(whitePercent)} tone="mint" sub={`${formatInteger(whitePercent * 0.01 * displayImage.width * displayImage.height)} piksel`} />
          <StatCard label="Piksel Hitam" value={formatPercent(100 - whitePercent)} sub={`${formatInteger((1 - whitePercent * 0.01) * displayImage.width * displayImage.height)} piksel`} />
          <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} tone="accent" sub="0 = hitam, 255 = putih" />
        </div>
        <InfoNote>
          Dengan T = <strong>{threshold}</strong>, {formatPercent(whitePercent)} piksel menjadi putih. Geser T untuk melihat
          trade-off antara kehilangan objek (T terlalu tinggi) dan latar ikut menjadi putih (T terlalu rendah).
          {resultStats.unique === 1 ? ' Citra asli tampak seragam pada threshold ini sehingga hasilnya hanya satu warna.' : ''}
        </InfoNote>
      </div>
    ) : method === 'hsv' ? (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Rata-rata Hue" value={`${formatNumber(specificStats?.meanHue ?? 0, 1)}°`} tone="accent" sub="Circular mean berbobot saturasi" />
          <StatCard label="Rata-rata S" value={formatNumber(specificStats?.meanSaturation ?? 0, 3)} tone="mint" sub="0 = abu-abu, 1 = murni" />
          <StatCard label="Rata-rata V" value={formatNumber(specificStats?.meanValue ?? 0, 3)} sub="Kecerahan maksimum kanal" />
          <StatCard label="Rata-rata Y" value={formatNumber(resultStats.mean, 1)} sub="Luminance tampilan hasil" />
        </div>
        <InfoNote>
          Hue bersifat melingkar (359° dan 1° berdekatan), sehingga rata-rata Hue dihitung dengan circular mean
          berbobot saturasi. Pseudo-RGB menyandikan H→R, S→G, V→B; gunakan tab channel untuk melihat masing-masing
          komponen sebagai grayscale. Nilai V rata-rata <strong>{formatNumber(specificStats?.meanValue ?? 0, 3)}</strong>{' '}
          dan S rata-rata <strong>{formatNumber(specificStats?.meanSaturation ?? 0, 3)}</strong>.
        </InfoNote>
      </div>
    ) : (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Rata-rata Y" value={formatNumber(specificStats?.meanY ?? 0, 1)} tone="accent" sub="Luminance BT.601" />
          <StatCard label="Rata-rata Cb" value={formatNumber(specificStats?.meanCb ?? 0, 1)} sub="Netral = 128" />
          <StatCard label="Rata-rata Cr" value={formatNumber(specificStats?.meanCr ?? 0, 1)} sub="Netral = 128" />
          <StatCard label="Rentang Y" value={`${resultStats.min}–${resultStats.max}`} tone="mint" sub={`Simpangan baku ${formatNumber(resultStats.stdDev, 1)}`} />
        </div>
        <InfoNote>
          Komponen chroma Cb dan Cr berpusat di 128. Rata-rata Cb = <strong>{formatNumber(specificStats?.meanCb ?? 0, 1)}</strong>{' '}
          dan Cr = <strong>{formatNumber(specificStats?.meanCr ?? 0, 1)}</strong> menunjukkan keseimbangan warna
          biru–kuning dan merah–hijau pada citra aktif.
        </InfoNote>
      </div>
    );

  return (
    <div className="space-y-5">
      <ModuleHeader
        letter="A"
        title="Konversi Warna"
        subtitle="Ubah citra RGB menjadi grayscale, biner, HSV, atau YCbCr. Semua konversi dihitung per piksel menggunakan matriks dan rumus standar."
        icon={Palette}
        right={<Badge tone="accent">4 Metode Konversi</Badge>}
      />

      <ImageSourceCard
        label="Citra A"
        image={imageA}
        onChange={onImageAChange}
        description="Citra sumber untuk konversi warna."
        className="max-w-2xl"
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Panel className="min-w-0 self-start">
          <PanelHeader
            icon={SlidersHorizontal}
            title="Kontrol Konversi"
            subtitle="Pilih metode lalu atur parameter."
          />
          <div className="space-y-3.5 p-4">
            <Tabs<ColorMethod>
              size="sm"
              ariaLabel="Metode konversi warna"
              value={method}
              onChange={(next) => {
                setMethod(next);
                if (next !== 'hsv' && next !== 'ycbcr') setChannelKey('combined');
              }}
              options={METHOD_OPTIONS}
              className="w-full"
            />

            {method === 'gray' ? (
              <>
                <SelectField<GrayMode>
                  label="Rumus konversi grayscale"
                  value={grayMode}
                  onChange={setGrayMode}
                  options={[
                    { value: 'luminance', label: 'Luminance BT.601 — 0.299R + 0.587G + 0.114B' },
                    { value: 'average', label: 'Average — (R + G + B) / 3' },
                  ]}
                  help="Luminance mempertimbangkan kepekaan mata terhadap warna hijau."
                />
                <div className="formula">
                  Y = {grayMode === 'luminance' ? '0.299·R + 0.587·G + 0.114·B' : '(R + G + B) / 3'}
                </div>
              </>
            ) : null}

            {method === 'binary' ? (
              <>
                <SliderField
                  label="Threshold T"
                  value={threshold}
                  min={0}
                  max={255}
                  step={1}
                  onChange={setThreshold}
                  help="Luminance > T menjadi putih"
                />
                <InfoNote>
                  Keluaran murni biner: <strong>0</strong> (hitam) atau <strong>255</strong> (putih). Threshold dihitung
                  pada luminance BT.601.
                </InfoNote>
              </>
            ) : null}

            {method === 'hsv' ? (
              <InfoNote>
                Pratinjau gabungan memakai <strong>pseudo-RGB</strong> (H→R, S→G, V→B). Tab channel menampilkan H, S, dan V
                sebagai citra grayscale agar mudah dianalisis.
              </InfoNote>
            ) : null}

            {method === 'ycbcr' ? (
              <InfoNote>
                Konversi memakai standar <strong>BT.601</strong>. Channel Y adalah luma, sedangkan Cb dan Cr adalah chroma
                dengan titik netral 128.
              </InfoNote>
            ) : null}

            <div className="grid grid-cols-2 gap-2 border-t border-app-border/60 pt-3 text-[11px] text-app-muted">
              <div className="rounded-lg border border-app-border/50 bg-app-panel2/50 px-2.5 py-2">
                <p className="label text-[9.5px]">Metode aktif</p>
                <p className="mt-0.5 font-semibold text-app-text">{methodLabel}</p>
              </div>
              <div className="rounded-lg border border-app-border/50 bg-app-panel2/50 px-2.5 py-2">
                <p className="label text-[9.5px]">Ukuran proses</p>
                <p className="mono mt-0.5 font-semibold text-app-text">
                  {imageA.imageData.width}×{imageA.imageData.height}
                </p>
              </div>
            </div>
          </div>
        </Panel>

        <Panel className="min-w-0">
          <PanelHeader
            icon={Eye}
            title="Pratinjau & Perbandingan"
            subtitle="Gunakan mode Side-by-Side, Slider, atau Zoom. Arahkan kursor untuk inspeksi piksel."
            action={<Badge tone={pending ? 'amber' : 'mint'}>{pending ? 'Memproses' : 'Selesai'}</Badge>}
          />
          <div className="space-y-3 p-4">
            {channels.length > 1 ? (
              <Tabs<string>
                size="sm"
                ariaLabel="Pilih channel tampilan"
                value={activeChannel?.key ?? 'combined'}
                onChange={setChannelKey}
                options={channels.map((channel) => ({ id: channel.key, label: channel.label }))}
                className="w-full"
              />
            ) : null}

            <ImageCompare
              original={imageA.imageData}
              result={displayImage}
              originalLabel="Citra Asli"
              resultLabel={`Hasil — ${resultLabel}`}
              downloadName={`citralab-${method}-${activeChannel?.key ?? 'hasil'}`}
              pending={pending}
              onReset={handleReset}
              onChain={() => chainResult(imageA, displayImage, resultLabel, onImageAChange)}
            />

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {method === 'binary' ? (
                <>
                  <StatCard label="Threshold" value={threshold} tone="amber" icon={Binary} />
                  <StatCard label="Piksel Putih" value={formatPercent(whitePercent)} tone="mint" />
                  <StatCard label="Piksel Hitam" value={formatPercent(100 - whitePercent)} />
                  <StatCard label="Nilai Unik" value={resultStats.unique} sub="Harus 1 atau 2" icon={Layers} />
                </>
              ) : method === 'hsv' ? (
                <>
                  <StatCard label="Mean Hue" value={`${formatNumber(specificStats?.meanHue ?? 0, 1)}°`} tone="accent" icon={CircleDot} />
                  <StatCard label="Mean S" value={formatNumber(specificStats?.meanSaturation ?? 0, 3)} tone="mint" />
                  <StatCard label="Mean V" value={formatNumber(specificStats?.meanValue ?? 0, 3)} />
                  <StatCard label="Mean Y" value={formatNumber(resultStats.mean, 1)} sub="Luminance tampilan" />
                </>
              ) : method === 'ycbcr' ? (
                <>
                  <StatCard label="Mean Y" value={formatNumber(specificStats?.meanY ?? 0, 1)} tone="accent" />
                  <StatCard label="Mean Cb" value={formatNumber(specificStats?.meanCb ?? 0, 1)} />
                  <StatCard label="Mean Cr" value={formatNumber(specificStats?.meanCr ?? 0, 1)} />
                  <StatCard label="Rentang Y" value={`${resultStats.min}–${resultStats.max}`} tone="mint" />
                </>
              ) : (
                <>
                  <StatCard label="Rata-rata Asli" value={formatNumber(originalStats.mean, 1)} />
                  <StatCard label="Rata-rata Hasil" value={formatNumber(resultStats.mean, 1)} tone="accent" />
                  <StatCard label="Rentang Hasil" value={`${resultStats.min}–${resultStats.max}`} sub={`σ = ${formatNumber(resultStats.stdDev, 1)}`} />
                  <StatCard label="Nilai Unik" value={resultStats.unique} sub={`Entropi ${formatNumber(resultStats.entropy, 2)} bit`} />
                </>
              )}
            </div>
          </div>
        </Panel>
      </div>

      <TheoryPanel entry={getTheory(THEORY_KEYS[method])} analysis={analysis} />
    </div>
  );
}
