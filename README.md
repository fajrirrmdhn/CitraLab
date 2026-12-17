# CitraLab — Laboratorium Pengolahan Citra Digital

Aplikasi web **Tugas Mandiri Pengolahan Citra** — **NPM: 2517051041**  
**Fitur Pilihan: Penapisan Spasial** & **Bonus: Pemampatan Citra (DCT Lossy + RLE Lossless)**

CitraLab adalah laboratorium interaktif pengolahan citra digital berbahasa Indonesia yang berjalan **100% di sisi klien (browser)**. Tidak ada backend, tidak ada API key, tidak ada permintaan gambar ke server luar, dan semua algoritma ditulis manual (tanpa pustaka computer vision black-box). Data gambar tidak pernah keluar dari browser.

## Fitur

| Modul | Isi |
| --- | --- |
| **A. Konversi Warna** | RGB → Grayscale (Luminance BT.601 & Average), Biner (threshold), HSV (gabungan pseudo-RGB + channel H/S/V), YCbCr (gabungan + channel Y/Cb/Cr) |
| **B. Operasi Piksel** | Aritmetika (tambah/kurang/kali/bagi dengan clamp, absolut, alpha blending, normalisasi citra B), Logika (AND/OR/NOT/XOR biner 0–255 dan bitwise 8-bit), Intensitas (brightness −150…+150, contrast 0.2–3.0, negatif), Threshold global + Otsu, Adaptive Threshold (integral image, blockSize ganjil 3–31, konstanta C −30…+30) |
| **C. Histogram Citra** | Histogram sebelum/sesudah (grayscale, RGB overlay atau 3 panel), probabilitas ternormalisasi (jumlah = 1,0000), Histogram Stretching (batas asli/hasil + pemotongan persentil 1%–99%, proteksi citra datar), Histogram Matching (unggah referensi atau target bawaan: Terang, Gelap, Kontras Tinggi/Bimodal, Flat/Seragam) dengan overlay CDF sumber/target/hasil dan tabel LUT |
| **D. Transformasi Geometri** | Inverse mapping interpolasi Nearest-Neighbor & Bilinear, Translasi, Rotasi −180°…+180° (pusat + opsi perluas kanvas), Scaling X/Y 0.25–3.0 (kunci rasio aspek), Flipping horizontal/vertikal/keduanya |
| **E. Penapisan Spasial (Fitur Pilihan)** | Gaussian 3×3/5×5/7×7, σ 0.5–3.0, matriks kernel ternormalisasi (jumlah = 1,0000), High-pass Laplacian 4/8-neighbor + kekuatan sharpening k, peta tepi mentah vs hasil sharpening, heatmap + matriks numerik, border replication |
| **F. Pemampatan Citra (Bonus)** | Perbandingan DCT lossy vs RLE lossless: 2D DCT ±128, tabel kuantisasi luminansi JPEG diskalakan kualitas 1–100, % koefisien nol, estimasi ukuran, rasio, MSE, PSNR, waktu, token RLE, dekompresi penuh (MSE = 0, PSNR = ∞) |

### Fitur UX

- 4 citra contoh prosedural (Gradasi Warna & Spektrum, Bentuk Geometris Biner, Foto Sintetik Bernoise, Pemandangan Kontras Rendah)
- Unggah PNG/JPG/WebP (klik atau drag & drop) untuk Citra A, Citra B, dan citra referensi; citra dengan sisi > 1200 px diperkecil otomatis
- Mode pratinjau **Side-by-Side**, **Slider**, dan **Zoom**
- **Pixel Inspector**: arahkan kursor untuk melihat koordinat, RGB, Gray, HSV, YCbCr citra asli vs hasil
- Unduh PNG, jadikan hasil sebagai input (chain), reset parameter
- Panel **Teori, Rumus & Analisis** per metode lengkap dengan analisis dinamis
- Tema gelap/terang, aksen cyan/emerald, responsif desktop/tablet/mobile

## Teknologi

React 18 · TypeScript 5 · Vite 5 · Tailwind CSS 3 · Lucide Icons. Seluruh algoritma berada di `src/algorithms/` dan dihitung langsung pada `ImageData`.

## Menjalankan Secara Lokal

Prasyarat: Node.js 18+ dan npm.

```bash
npm install
npm run dev       # server pengembangan (default http://localhost:5173)
npm run build     # type-check + build produksi ke folder dist/
npm run preview   # pratinjau hasil build produksi
```

## Deploy

Build bersifat statis: **Build Command** `npm run build`, **Output Directory** `dist`. `vite.config.ts` memakai `base: './'` sehingga aset tetap bekerja bila di-host pada sub-path (mis. GitHub Pages).

### Vercel

1. Impor repositori/folder proyek ke Vercel (atau jalankan `vercel` dari CLI).
2. Framework preset: **Vite** — Build Command `npm run build`, Output Directory `dist`.
3. Deploy. `vercel.json` sudah menyertakan rewrite SPA ke `index.html`.

### Netlify

1. Buat situs baru dari repositori, atau jalankan `npx netlify deploy --prod --dir=dist` setelah build.
2. Build command: `npm run build`; Publish directory: `dist`.
3. Tanpa konfigurasi tambahan (aplikasi satu halaman tanpa routing server).

## Struktur Proyek

```
src/
├── algorithms/     # color, pixel, histogram, geometry, filters, compression (murni TypeScript)
├── components/     # ImageCompare, ImageSourceCard, PixelInspector, HistogramChart, CdfChart, KernelMatrix, TheoryPanel, ui
├── data/           # theoryContent.ts — materi teori, rumus, langkah, evaluasi, analisis
├── hooks/          # useDebouncedMemo
├── modules/        # ColorModule, PixelModule, HistogramModule, GeometryModule, FilterModule, CompressionModule
├── utils/          # sampleImages.ts (citra prosedural), image.ts, format.ts
├── App.tsx         # kerangka aplikasi, navigasi, state citra global
└── theme.tsx       # pengelola tema gelap/terang
```

## Catatan Transparansi

- Ukuran terkompresi DCT adalah **estimasi simulasi** (header 64 byte + 1 byte DC per blok + koefisien AC non-nol + run nol / EOB, tanpa entropy coding), bukan file JPEG sesungguhnya.
- RLE dihitung nyata per pasangan `[nilai, panjang_run ≤ 255]` (2 byte per token); pada citra bertekstur RLE dapat membesar — hal ini ditampilkan apa adanya.
