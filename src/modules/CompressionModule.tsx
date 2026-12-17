import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDownUp,
  CheckCircle2,
  Download,
  Eye,
  FileArchive,
  Image as ImageIcon,
  Link2,
  RotateCcw,
  SlidersHorizontal,
  Table2,
} from 'lucide-react';
import {
  ZIGZAG_ORDER,
  dctCompress,
  prepareCompressionImage,
  rleCompress,
  scaleQuantMatrix,
  type DctResult,
  type PreparedCompression,
  type RleResult,
} from '../algorithms/compression';
import { useDebouncedMemo } from '../hooks/useDebouncedMemo';
import { getTheory } from '../data/theoryContent';
import { downloadImageData } from '../utils/image';
import {
  cn,
  formatBytes,
  formatInteger,
  formatMs,
  formatNumber,
  formatPercent,
  formatPsnr,
  formatRatio,
} from '../utils/format';
import { ImageSourceCard } from '../components/ImageSourceCard';
import { ModuleHeader } from '../components/ModuleHeader';
import { ImageCanvas, type HoverPosition } from '../components/ImageCanvas';
import { KernelMatrix } from '../components/KernelMatrix';
import { TheoryPanel } from '../components/TheoryPanel';
import {
  Badge,
  Button,
  InfoNote,
  Panel,
  PanelHeader,
  SliderField,
  StatCard,
  Spinner,
} from '../components/ui';
import { chainResult, type ModuleProps } from './types';

interface CompressionComputation {
  prepared: PreparedCompression;
  quality: number;
  dct: DctResult;
  rle: RleResult;
}

const QUALITY_PRESETS = [95, 75, 50, 25, 10];

function samplePixel(image: ImageData, nx: number, ny: number): { x: number; y: number; value: number } {
  const x = Math.max(0, Math.min(image.width - 1, Math.floor(nx * image.width)));
  const y = Math.max(0, Math.min(image.height - 1, Math.floor(ny * image.height)));
  return { x, y, value: image.data[(y * image.width + x) * 4] };
}

function PanelCanvas({
  image,
  label,
  tone,
  onHover,
  children,
}: {
  image: ImageData;
  label: string;
  tone: 'neutral' | 'accent' | 'mint';
  onHover: (position: HoverPosition | null) => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-app-border/60 bg-app-panel2/40 p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
        <Badge tone={tone}>{label}</Badge>
        <span className="mono text-[10px] text-app-faint">
          {image.width}×{image.height}
        </span>
      </div>
      <div className="overflow-hidden rounded-lg border border-app-border/50 bg-black">
        <ImageCanvas image={image} alt={label} className="h-auto w-full" onHover={onHover} />
      </div>
      {children}
    </div>
  );
}

/**
 * Modul F (Bonus): perbandingan berdampingan kompresi lossy DCT + kuantisasi
 * (simulasi JPEG) dan lossless RLE pada citra grayscale yang sama.
 */
export function CompressionModule({ imageA, onImageAChange }: ModuleProps) {
  const [quality, setQuality] = useState(75);
  const [hover, setHover] = useState<HoverPosition | null>(null);

  // Persiapan citra (grayscale, downscale ≤ 512, padding kelipatan 8) hanya
  // dihitung ulang saat Citra A berubah — tidak ikut berubah saat slider quality bergerak.
  const prepared = useMemo(() => prepareCompressionImage(imageA.imageData, 512), [imageA]);

  const computed = useDebouncedMemo<CompressionComputation>(() => {
    const dct = dctCompress(prepared.image, quality);
    const rle = rleCompress(prepared.image);
    return { prepared, quality, dct, rle };
  }, [prepared, quality], 160);

  const quantPreview = useMemo(() => scaleQuantMatrix(quality), [quality]);

  const { value, pending } = computed;
  const ready = value.prepared === prepared && value.quality === quality;

  const dct = value.dct;
  const rle = value.rle;
  const grayImage = prepared.image;
  const dctImage = ready ? dct.image : grayImage;
  const rleImage = ready ? rle.decoded : grayImage;

  const qualityChanged = !ready && value.quality !== quality;

  const handleReset = () => {
    setQuality(75);
    setHover(null);
  };

  // Posisi piksel untuk inspeksi 3 panel (default tengah citra).
  const nx = hover?.nx ?? 0.5;
  const ny = hover?.ny ?? 0.5;
  const grayPixel = samplePixel(grayImage, nx, ny);
  const dctPixel = samplePixel(dctImage, nx, ny);
  const rlePixel = samplePixel(rleImage, nx, ny);
  const diffDct = dctPixel.value - grayPixel.value;
  const diffRle = rlePixel.value - grayPixel.value;

  const rleExpanded = ready && rle.rleBytes > rle.originalBytes;
  const dctLargerThanRle = ready && dct.estimatedBytes < rle.rleBytes;
  const rleSavings = ready ? ((rle.originalBytes - rle.rleBytes) / rle.originalBytes) * 100 : 0;

  const methodLabel = `DCT Q${quality}`;

  /* ----------------------------- Analisis ----------------------------- */
  const analysis = (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Estimasi DCT"
          value={formatBytes(dct.estimatedBytes)}
          tone="accent"
          sub={`Rasio ${formatRatio(dct.compressionRatio)} · Q=${dct.quality}`}
        />
        <StatCard
          label="Ukuran RLE"
          value={formatBytes(rle.rleBytes)}
          tone={rleExpanded ? 'amber' : 'mint'}
          sub={`Rasio ${formatRatio(rle.compressionRatio)} · ${formatInteger(rle.tokenCount)} token`}
        />
        <StatCard
          label="Koefisien DCT Nol"
          value={formatPercent(dct.zeroPercent, 1)}
          sub={`${formatInteger(dct.nonzeroCoefficients)} non-nol dari ${formatInteger(dct.totalCoefficients)}`}
        />
        <StatCard
          label="Kualitas Rekonstruksi"
          value={`PSNR ${formatPsnr(dct.psnr)}`}
          sub={`MSE DCT ${formatNumber(dct.mse, 2)} · MSE RLE ${formatNumber(rle.mse, 2)}`}
        />
      </div>

      <InfoNote tone={rleExpanded ? 'warn' : 'info'}>
        <strong>Kesimpulan otomatis:</strong>{' '}
        {!ready
          ? 'Sedang menghitung ulang…'
          : rleExpanded
            ? `Pada citra ini RLE mengalami ekspansi data (${formatBytes(rle.rleBytes)} > ${formatBytes(rle.originalBytes)}, ${formatPercent(Math.abs(rleSavings), 1)} lebih besar) karena sedikit sekali piksel berurutan yang bernilai sama — setiap pergantian nilai membutuhkan token 2 byte. DCT tetap memampatkan menjadi ${formatBytes(dct.estimatedBytes)} (rasio ${formatRatio(dct.compressionRatio)}) dengan PSNR ${formatPsnr(dct.psnr)}. DCT ${dctLargerThanRle ? 'lebih kecil' : 'tidak lebih kecil'} daripada RLE di sini.`
            : `RLE lossless (MSE = 0, PSNR = ∞) memampatkan ${formatBytes(rle.originalBytes)} menjadi ${formatBytes(rle.rleBytes)} (rasio ${formatRatio(rle.compressionRatio)}), sedangkan estimasi DCT ${formatBytes(dct.estimatedBytes)} (rasio ${formatRatio(dct.compressionRatio)}) dengan PSNR ${formatPsnr(dct.psnr)}. ${dctLargerThanRle ? `DCT lebih kecil ${formatRatio(rle.rleBytes / Math.max(1, dct.estimatedBytes))} daripada RLE.` : `RLE lebih kecil ${formatRatio(dct.estimatedBytes / Math.max(1, rle.rleBytes))} daripada estimasi DCT pada citra ini.`} Bandingkan dengan citra bertekstur untuk melihat keunggulan DCT.`}
      </InfoNote>

      <InfoNote>
        <strong>Catatan transparansi:</strong> ukuran DCT adalah <em>estimasi simulasi</em> (header 64 byte + 1 byte DC per
        blok + 1 byte per koefisien AC non-nol + run nol + EOB pada urutan zig-zag), bukan ukuran file JPEG sungguhan
        karena tidak memodelkan Huffman coding, tabel kuantisasi chroma, atau subsampling 4:2:0. Ukuran RLE dihitung
        tepat 2 byte per token <span className="mono">[nilai, run ≤ 255]</span> dan hasil dekodenya diverifikasi
        identik dengan citra asli (MSE = {formatNumber(rle.mse, 2)}).
      </InfoNote>
    </div>
  );

  const compareRows: { label: string; dct: string; rle: string; hint?: string }[] = [
    {
      label: 'Jenis kompresi',
      dct: 'Lossy (DCT + kuantisasi)',
      rle: 'Lossless (Run-Length Encoding)',
    },
    {
      label: 'Ukuran citra asli (grayscale)',
      dct: formatBytes(dct.originalBytes),
      rle: formatBytes(rle.originalBytes),
      hint: `${formatInteger(dct.originalBytes)} piksel × 1 byte`,
    },
    {
      label: 'Ukuran terkompresi',
      dct: `${formatBytes(dct.estimatedBytes)} (estimasi)`,
      rle: formatBytes(rle.rleBytes),
    },
    {
      label: 'Rasio kompresi',
      dct: formatRatio(dct.compressionRatio),
      rle: formatRatio(rle.compressionRatio),
    },
    {
      label: 'MSE',
      dct: formatNumber(dct.mse, 3),
      rle: formatNumber(rle.mse, 3),
    },
    {
      label: 'PSNR',
      dct: formatPsnr(dct.psnr),
      rle: formatPsnr(rle.psnr),
    },
    {
      label: 'Waktu komputasi',
      dct: formatMs(dct.timeMs),
      rle: formatMs(rle.timeMs),
    },
  ];

  return (
    <div className="space-y-5">
      <ModuleHeader
        letter="F"
        title="Pemampatan Citra"
        subtitle="Bonus: perbandingan berdampingan kompresi lossy DCT 2D blok 8×8 + kuantisasi (simulasi JPEG) dengan kompresi lossless Run-Length Encoding, lengkap dengan metrik ukuran, rasio, MSE, dan PSNR."
        icon={FileArchive}
        right={<Badge tone="mint">Modul Bonus</Badge>}
      />

      <ImageSourceCard
        label="Citra A"
        image={imageA}
        onChange={onImageAChange}
        description="Citra sumber; otomatis dikonversi ke grayscale, maks. 512 px, padding kelipatan 8."
        className="max-w-2xl"
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Panel className="min-w-0 self-start">
          <PanelHeader
            icon={SlidersHorizontal}
            title="Kontrol Kompresi"
            subtitle="Atur Quality Factor DCT. RLE tidak memiliki parameter."
            action={
              <Button size="sm" variant="ghost" onClick={handleReset} title="Reset parameter">
                <RotateCcw size={12} />
                Reset
              </Button>
            }
          />
          <div className="space-y-3.5 p-4">
            <SliderField
              label="Quality Factor DCT (Q)"
              value={quality}
              min={1}
              max={100}
              step={1}
              onChange={setQuality}
              help="Q kecil → kuantisasi kasar"
            />
            <div className="flex flex-wrap gap-1.5">
              {QUALITY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuality(preset)}
                  className={cn(
                    'mono h-7 rounded-lg border px-2.5 text-[11px] font-semibold transition',
                    quality === preset
                      ? 'border-accent/50 bg-accent/15 text-accent'
                      : 'border-app-border/60 bg-app-panel2/60 text-app-muted hover:text-app-text',
                  )}
                >
                  Q={preset}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-semibold text-amber-300">Tabel Kuantisasi Luminance</p>
                <span className="mono rounded-md border border-amber-400/25 bg-app-panel/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  Q = {quality}
                </span>
              </div>
              <KernelMatrix
                matrix={quantPreview}
                digits={0}
                showSum={false}
                caption="Nilai kecil = detail halus dipertahankan; nilai besar = frekuensi tinggi banyak dibuang"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg border border-app-border/50 bg-app-panel2/50 px-2.5 py-2">
                <p className="label text-[9.5px]">Sumber</p>
                <p className="mono mt-0.5 font-semibold text-app-text">
                  {prepared.sourceWidth}×{prepared.sourceHeight}
                </p>
              </div>
              <div className="rounded-lg border border-accent/20 bg-accent/5 px-2.5 py-2">
                <p className="label text-[9.5px]">Siap proses</p>
                <p className="mono mt-0.5 font-semibold text-accent">
                  {prepared.processWidth}×{prepared.processHeight}
                </p>
              </div>
            </div>

            {prepared.resized || prepared.padded ? (
              <InfoNote>
                Persiapan internal: {prepared.resized ? 'downscale bilinear ke sisi maksimum 512 px' : 'tanpa downscale'}
                {', '}
                {prepared.padded
                  ? `padding replikasi tepi dari ${prepared.contentWidth}×${prepared.contentHeight} ke kelipatan 8`
                  : 'ukuran sudah kelipatan 8'}
                . Perbandingan DCT dan RLE memakai citra siap-proses yang sama (apple-to-apple).
              </InfoNote>
            ) : (
              <InfoNote>Ukuran citra sudah ≤ 512 px dan kelipatan 8 — tidak diperlukan downscale maupun padding.</InfoNote>
            )}

            <div className="formula text-[11.5px]">
              F_q(u,v) = round( F(u,v) / (Q_base(u,v) · S / 100) ){'\n'}
              S = 5000/Q (Q &lt; 50),  S = 200 − 2Q (Q ≥ 50)
            </div>
          </div>
        </Panel>

        <Panel className="min-w-0">
          <PanelHeader
            icon={Eye}
            title="Perbandingan Berdampingan"
            subtitle="Kiri: citra siap-proses (referensi) · Tengah: hasil DCT lossy · Kanan: hasil dekode RLE lossless. Arahkan kursor untuk inspeksi piksel."
            action={<Badge tone={pending ? 'amber' : 'mint'}>{pending ? 'Memproses' : 'Selesai'}</Badge>}
          />
          <div className="space-y-3 p-4">
            <div className="relative">
              {pending ? (
                <div className="absolute right-2 top-2 z-20 flex items-center gap-1.5 rounded-full border border-accent/25 bg-app-bg/85 px-2.5 py-1 text-[10.5px] font-medium text-accent shadow-lg backdrop-blur">
                  <Spinner size={11} />
                  {qualityChanged ? 'Menghitung ulang DCT…' : 'Memproses…'}
                </div>
              ) : null}

              <div className="grid gap-2.5 lg:grid-cols-3">
                <PanelCanvas image={grayImage} label="Citra Siap-Proses (Grayscale)" tone="neutral" onHover={setHover}>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-app-muted">Referensi kualitas (tanpa kompresi)</span>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      title="Unduh citra siap-proses (PNG)"
                      aria-label="Unduh citra siap-proses"
                      onClick={() => downloadImageData(grayImage, 'citralab-grayscale-siapproses')}
                    >
                      <Download size={13} />
                    </Button>
                  </div>
                </PanelCanvas>

                <PanelCanvas
                  image={dctImage}
                  label={`DCT Lossy — Q${quality}`}
                  tone="accent"
                  onHover={setHover}
                >
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-app-muted">Lossy · blok 8×8</span>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        title="Unduh hasil DCT (PNG)"
                        aria-label="Unduh hasil DCT"
                        onClick={() => downloadImageData(dctImage, `citralab-dct-q${quality}`)}
                      >
                        <Download size={13} />
                      </Button>
                      <Button
                        size="sm"
                        variant="soft"
                        title="Jadikan hasil DCT sebagai Citra A"
                        onClick={() => chainResult(imageA, dctImage, methodLabel, onImageAChange)}
                      >
                        <Link2 size={12} />
                        <span className="hidden xl:inline">Jadikan Input</span>
                      </Button>
                    </div>
                  </div>
                </PanelCanvas>

                <PanelCanvas
                  image={rleImage}
                  label="RLE Lossless — Dekode Penuh"
                  tone="mint"
                  onHover={setHover}
                >
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-app-muted">Identik dengan referensi (MSE = 0)</span>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      title="Unduh hasil dekode RLE (PNG)"
                      aria-label="Unduh hasil dekode RLE"
                      onClick={() => downloadImageData(rleImage, 'citralab-rle-decoded')}
                    >
                      <Download size={13} />
                    </Button>
                  </div>
                </PanelCanvas>
              </div>
            </div>

            {/* Inspeksi piksel 3 panel */}
            <div className="rounded-xl border border-app-border/60 bg-app-panel2/40 p-2.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-0.5">
                <span className="text-[11px] font-semibold text-app-text">Inspeksi Piksel (grayscale 0–255)</span>
                <span className="mono text-[10px] text-app-muted">
                  {hover ? 'Posisi kursor' : 'Piksel tengah — arahkan kursor ke salah satu citra'} · (x {grayPixel.x}, y{' '}
                  {grayPixel.y})
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-app-border/60 bg-app-panel2/60 px-2.5 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-app-muted">Siap-Proses</p>
                  <p className="mono mt-1 text-[15px] font-bold text-app-text">{grayPixel.value}</p>
                </div>
                <div className="rounded-lg border border-accent/30 bg-accent/5 px-2.5 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-app-muted">DCT Q{quality}</p>
                  <p className="mono mt-1 text-[15px] font-bold text-accent">
                    {dctPixel.value}
                    <span className="ml-1.5 text-[10.5px] font-medium text-app-muted">
                      Δ {diffDct > 0 ? '+' : ''}
                      {diffDct}
                    </span>
                  </p>
                </div>
                <div className="rounded-lg border border-mint/30 bg-mint/5 px-2.5 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-app-muted">RLE Dekode</p>
                  <p className="mono mt-1 text-[15px] font-bold text-mint">
                    {rlePixel.value}
                    <span className="ml-1.5 text-[10.5px] font-medium text-app-muted">
                      Δ {diffRle > 0 ? '+' : ''}
                      {diffRle}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Estimasi DCT"
                value={formatBytes(dct.estimatedBytes)}
                tone="accent"
                icon={ImageIcon}
                sub={`Rasio ${formatRatio(dct.compressionRatio)} · Q=${dct.quality}`}
              />
              <StatCard
                label="Ukuran RLE"
                value={formatBytes(rle.rleBytes)}
                tone={rleExpanded ? 'amber' : 'mint'}
                icon={FileArchive}
                sub={`Rasio ${formatRatio(rle.compressionRatio)} · ${formatInteger(rle.tokenCount)} token`}
              />
              <StatCard
                label="Koefisien Nol DCT"
                value={formatPercent(dct.zeroPercent, 1)}
                sub={`${formatInteger(dct.nonzeroCoefficients)} / ${formatInteger(dct.totalCoefficients)} non-nol`}
              />
              <StatCard
                label="PSNR DCT"
                value={formatPsnr(dct.psnr)}
                sub={`MSE ${formatNumber(dct.mse, 2)} · RLE PSNR ${formatPsnr(rle.psnr)}`}
              />
            </div>

            {/* Tabel perbandingan metrik */}
            <div className="border-t border-app-border/60 pt-4">
              <div className="mb-2 flex items-center gap-1.5">
                <Table2 size={14} className="text-accent" />
                <p className="text-[12.5px] font-semibold text-app-text">Tabel Perbandingan Metrik</p>
              </div>
              <div className="overflow-x-auto rounded-xl border border-app-border/60">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead className="bg-app-panel2/70 text-[10px] uppercase tracking-wider text-app-muted">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Metrik</th>
                      <th className="px-3 py-2 font-semibold text-accent">DCT Lossy (Q = {quality})</th>
                      <th className="px-3 py-2 font-semibold text-mint">RLE Lossless</th>
                    </tr>
                  </thead>
                  <tbody className="text-[11.5px] text-app-text">
                    {compareRows.map((row, index) => (
                      <tr
                        key={row.label}
                        className={cn(
                          'border-t border-app-border/40',
                          index % 2 === 0 ? 'bg-app-panel2/25' : 'bg-transparent',
                        )}
                      >
                        <td className="px-3 py-2 text-app-muted">
                          {row.label}
                          {row.hint ? (
                            <span className="mono mt-0.5 block text-[10px] text-app-faint">{row.hint}</span>
                          ) : null}
                        </td>
                        <td className="mono px-3 py-2 font-medium">{row.dct}</td>
                        <td className="mono px-3 py-2 font-medium">{row.rle}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
              {/* Token RLE contoh */}
              <div className="rounded-xl border border-app-border/60 bg-app-panel2/40 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ArrowDownUp size={14} className="text-mint" />
                    <p className="text-[11.5px] font-semibold text-app-text">Contoh Token RLE Pertama</p>
                  </div>
                  <span className="mono text-[10px] text-app-muted">2 byte / token</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {rle.sampleTokens.map((token, index) => (
                    <span
                      key={index}
                      className="mono inline-flex items-center gap-1 rounded-lg border border-mint/20 bg-mint/5 px-2 py-1 text-[10.5px] text-app-text"
                    >
                      <span className="font-bold text-mint">{token.value}</span>
                      <span className="text-app-faint">×</span>
                      <span>{token.count}</span>
                    </span>
                  ))}
                  {rle.sampleTokens.length === 0 ? (
                    <span className="text-[11px] text-app-muted">Tidak ada token.</span>
                  ) : null}
                </div>
                <p className="mt-2 text-[10.5px] leading-snug text-app-muted">
                  Setiap token menyimpan <span className="mono">[nilai, jumlah_run]</span>. Karena run dibatasi 255
                  (agar muat 1 byte), area datar yang sangat panjang dipecah menjadi beberapa token. Total{' '}
                  <strong>{formatInteger(rle.tokenCount)}</strong> token ={' '}
                  <strong>{formatInteger(rle.tokenCount * 2)}</strong> byte.
                </p>
              </div>

              {/* Pratinjau urutan zig-zag + kesimpulan */}
              <div className="rounded-xl border border-app-border/60 bg-app-panel2/40 p-3">
                <div className="mb-2 flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-accent" />
                  <p className="text-[11.5px] font-semibold text-app-text">Catatan Simulasi DCT</p>
                </div>
                <ul className="space-y-1.5 text-[11px] leading-relaxed text-app-muted">
                  <li>• {formatInteger(dct.blocks)} blok 8×8 diproses (DCT → kuantisasi → IDCT).</li>
                  <li>
                    • Pemindaian zig-zag ({ZIGZAG_ORDER.length} koefisien/blok) mengelompokkan koefisien nol frekuensi
                    tinggi agar hemat run.
                  </li>
                  <li>
                    • {formatPercent(dct.zeroPercent, 1)} koefisien menjadi nol setelah kuantisasi pada Q = {dct.quality}
                    {quality < 40
                      ? ' — artefak blok (blocking) biasanya mulai terlihat di sekitar tepi objek.'
                      : quality >= 85
                        ? ' — kualitas visual sangat dekat dengan aslinya.'
                        : ' — kompromi ukuran dan kualitas yang umum dipakai.'}
                  </li>
                  <li>• Estimasi ukuran DCT bukan file JPEG nyata (tanpa entropy coding Huffman).</li>
                </ul>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <TheoryPanel entry={getTheory('compression')} analysis={analysis} />
    </div>
  );
}
