/**
 * Konten teori untuk panel "Teori, Rumus & Analisis".
 * Ditulis dalam Bahasa Indonesia akademis yang mudah dipahami.
 */

export interface FormulaItem {
  label: string;
  expression: string;
  note?: string;
}

export interface TheoryEntry {
  title: string;
  summary: string;
  formulas: FormulaItem[];
  steps: string[];
  advantages: string[];
  limitations: string[];
  tips?: string[];
}

const ENTRIES: Record<string, TheoryEntry> = {
  /* ============================== MODUL A ============================== */
  'color-grayscale': {
    title: 'Konversi RGB ke Grayscale',
    summary:
      'Grayscale memampatkan tiga kanal warna (R, G, B) menjadi satu kanal intensitas. Rumus Luminance BT.601 memberi bobot terbesar pada hijau karena mata manusia paling peka terhadap panjang gelombang hijau, sedangkan rumus Average memberi bobot sama untuk ketiga kanal. Hasil grayscale menjadi masukan bagi hampir semua operasi lanjutan seperti thresholding, histogram, dan penapisan spasial.',
    formulas: [
      {
        label: 'Luminance BT.601',
        expression: 'Y = 0.299·R + 0.587·G + 0.114·B',
        note: 'Bobot berjumlah 1.000 sehingga rentang keluaran tetap 0–255.',
      },
      {
        label: 'Average (rata-rata)',
        expression: 'Y = (R + G + B) / 3',
        note: 'Lebih sederhana, tetapi warna biru dan merah dianggap sama terang dengan hijau.',
      },
    ],
    steps: [
      'Untuk setiap piksel (x, y), baca nilai R, G, dan B dari ImageData.',
      'Hitung Y memakai rumus Luminance atau Average sesuai pilihan.',
      'Bulatkan Y ke bilangan bulat 0–255.',
      'Tulis nilai Y yang sama ke kanal R, G, dan B citra keluaran.',
    ],
    advantages: [
      'Mengurangi ukuran data menjadi sepertiga tanpa kehilangan informasi struktur.',
      'Luminance BT.601 sesuai dengan persepsi kecerahan mata manusia.',
      'Menjadi fondasi operasi biner, histogram, dan filter.',
    ],
    limitations: [
      'Informasi warna (hue dan saturasi) hilang permanen.',
      'Dua warna berbeda dengan luminance sama akan tampak identik.',
      'Rumus Average dapat membuat objek hijau tampak lebih gelap dari aslinya.',
    ],
    tips: [
      'Gunakan citra spektrum untuk membandingkan Luminance vs Average: kanal hijau akan tampak paling terang pada mode Luminance.',
      'Perhatikan bahwa citra asli tetap utuh — grayscale hanya ditampilkan sebagai hasil pemrosesan.',
    ],
  },
  'color-binary': {
    title: 'RGB ke Biner (Thresholding)',
    summary:
      'Konversi biner mengubah citra menjadi hanya dua nilai: 0 (hitam) dan 255 (putih). Setiap piksel dibandingkan luminance-nya dengan ambang T. Operasi ini adalah bentuk segmentasi paling dasar: area terang menjadi objek (foreground) dan area gelap menjadi latar (background).',
    formulas: [
      {
        label: 'Aturan threshold',
        expression: 'g(x, y) = 255, jika Y(x, y) > T\n        0,   jika Y(x, y) ≤ T',
        note: 'Y adalah luminance BT.601, T adalah slider 0–255.',
      },
    ],
    steps: [
      'Hitung luminance setiap piksel.',
      'Bandingkan luminance dengan threshold T.',
      'Tulis 255 bila lebih besar dari T, atau 0 bila sebaliknya, ke ketiga kanal.',
    ],
    advantages: [
      'Menghasilkan citra dua nilai yang ringkas dan mudah dianalisis.',
      'Sangat cepat dan menjadi dasar operasi logika serta analisis bentuk.',
    ],
    limitations: [
      'Satu threshold global sulit bekerja pada citra dengan pencahayaan tidak merata.',
      'Nilai T yang salah dapat menghilangkan objek atau memasukkan bayangan sebagai objek.',
      'Citra datar (satu warna) akan menjadi seragam hitam atau putih.',
    ],
    tips: [
      'Geser slider T perlahan pada citra kontras rendah; perhatikan kapan bentuk utama mulai muncul.',
      'Bandingkan dengan Adaptive Thresholding di Modul B untuk melihat keunggulan rata-rata lokal.',
    ],
  },
  'color-hsv': {
    title: 'Konversi RGB ke HSV',
    summary:
      'HSV memisahkan warna menjadi tiga komponen yang lebih sesuai intuisi manusia: Hue (jenis warna, 0°–360°), Saturation (kemurnian warna, 0–1), dan Value (kecerahan, 0–1). Berbeda dari RGB yang mencampur ketiganya, perubahan pada satu komponen HSV tidak langsung merusak dua komponen lainnya. Pada aplikasi ini, pratinjau gabungan disandikan sebagai pseudo-RGB (H→R, S→G, V→B) agar ketiga komponen terlihat sekaligus.',
    formulas: [
      {
        label: 'Value',
        expression: 'V = max(R, G, B) / 255',
      },
      {
        label: 'Saturation',
        expression: 'S = (max − min) / max,  jika max ≠ 0\nS = 0,                 jika max = 0',
      },
      {
        label: 'Hue',
        expression:
          'Jika max = R: H = 60° · ((G − B) / Δ mod 6)\nJika max = G: H = 60° · ((B − R) / Δ + 2)\nJika max = B: H = 60° · ((R − G) / Δ + 4)\nΔ = max − min; jika Δ = 0 maka H = 0°',
        note: 'H dikembalikan ke rentang 0°–360°.',
      },
    ],
    steps: [
      'Normalisasi R, G, B ke rentang 0–1 lalu cari nilai maksimum dan minimum.',
      'Hitung V = max dan S = (max − min) / max.',
      'Tentukan H berdasarkan kanal mana yang menjadi maksimum.',
      'Untuk tampilan kanal: H dipetakan ke 0–255 dengan H/360 × 255, S dan V dikali 255.',
    ],
    advantages: [
      'Pemisahan hue–saturasi–value memudahkan segmentasi berbasis warna.',
      'Lebih intuitif untuk mengatur kecerahan tanpa mengubah hue.',
      'Banyak dipakai pada color picker dan pengolahan citra berbasis warna.',
    ],
    limitations: [
      'Hue tidak terdefinisi (0°) pada piksel abu-abu karena Δ = 0.',
      'Hue bersifat melingkar: 359° dan 1° sebenarnya berdekatan, sehingga rata-rata aritmetika hue bisa menyesatkan.',
      'Konversi bolak-balik dapat menimbulkan pembulatan kecil.',
    ],
    tips: [
      'Pada citra spektrum, Channel H akan tampak sebagai gradasi linier kiri–kanan, sedangkan Channel V bergradasi atas–bawah.',
      'Pseudo-RGB bukan citra asli: ini adalah cara visualisasi agar H, S, dan V tampil bersamaan.',
    ],
  },
  'color-ycbcr': {
    title: 'Konversi RGB ke YCbCr',
    summary:
      'YCbCr memisahkan komponen luminance (Y) dari dua komponen chrominance (Cb = biru–kuning, Cr = merah–hijau). Standar BT.601 dipakai pada video definisi standar dan JPEG. Karena mata manusia lebih sensitif terhadap kecerahan daripada warna, komponen chroma dapat dikompresi atau disubsampling tanpa penurunan kualitas yang terasa.',
    formulas: [
      {
        label: 'Luminance (Y)',
        expression: 'Y = 0.299·R + 0.587·G + 0.114·B',
      },
      {
        label: 'Chrominance (Cb, Cr)',
        expression:
          'Cb = 128 − 0.168736·R − 0.331264·G + 0.500·B\nCr = 128 + 0.500·R − 0.418688·G − 0.081312·B',
        note: 'Nilai Cb dan Cr berpusat di 128; rentang teoretis 16–240 pada implementasi video.',
      },
    ],
    steps: [
      'Baca nilai R, G, B setiap piksel.',
      'Hitung Y, Cb, dan Cr dengan matriks BT.601.',
      'Bulatkan dan clamp ke 0–255.',
      'Tampilkan pseudo-RGB (Y→R, Cb→G, Cr→B) atau channel terpisah.',
    ],
    advantages: [
      'Memisahkan informasi kecerahan dan warna secara eksplisit.',
      'Kompatibel dengan standar JPEG, MPEG, dan video BT.601.',
      'Cocok untuk chroma subsampling dan kompresi berbasis YCbCr.',
    ],
    limitations: [
      'Komponen chroma tidak dapat dibaca langsung sebagai warna tanpa konversi balik.',
      'Pembulatan ke 8-bit menyebabkan error kecil saat round-trip.',
      'Rumus BT.601 berbeda dari BT.709 yang dipakai video HD.',
    ],
    tips: [
      'Pada citra spektrum, Channel Y tampak sebagai gradasi kecerahan, sedangkan Cb/Cr menonjolkan area biru dan merah.',
      'Perhatikan nilai netral 128 pada Cb dan Cr: 128 berarti tidak ada warna tambahan.',
    ],
  },

  /* ============================== MODUL B ============================== */
  'pixel-add': {
    title: 'Penjumlahan Citra (A + B)',
    summary:
      'Penjumlahan citra menggabungkan dua citra piksel demi piksel. Nilai yang melebihi 255 harus di-clamp agar tidak terjadi overflow pada Uint8ClampedArray. Selain penjumlahan murni, tersedia mode rata-rata (A+B)/2 dan alpha blending untuk mengatur kontribusi kedua citra.',
    formulas: [
      {
        label: 'Clamping',
        expression: 'C(x, y) = clamp(A(x, y) + B(x, y), 0, 255)',
      },
      {
        label: 'Rata-rata',
        expression: 'C(x, y) = (A(x, y) + B(x, y)) / 2',
      },
      {
        label: 'Alpha blend',
        expression: 'C(x, y) = α·A(x, y) + (1 − α)·B(x, y),  0 ≤ α ≤ 1',
      },
    ],
    steps: [
      'Pastikan Citra B sudah berukuran sama dengan Citra A (fit atau stretch).',
      'Untuk setiap piksel dan kanal R/G/B, jumlahkan nilai A dan B.',
      'Terapkan clamping ke [0, 255] atau mode rata-rata/alpha sesuai pilihan.',
      'Hitung jumlah piksel yang ter-clip sebagai indikator saturasi.',
    ],
    advantages: [
      'Dasar untuk blending, pencerahan, dan penumpukan citra (image averaging).',
      'Rata-rata citra dapat menekan noise acak jika citra yang dijumlahkan independen.',
    ],
    limitations: [
      'Clamping menyebabkan detail hilang di area yang terlalu terang (saturasi).',
      'Jika kedua citra tidak terdaftar dengan baik, hasil bisa tampak ganda.',
    ],
    tips: [
      'Mode Rata-rata lebih aman untuk demonstrasi karena jarang ter-clip dibanding penjumlahan murni.',
      'Perhatikan penghitung "piksel ter-clip" pada statistik untuk menjelaskan efek saturasi.',
    ],
  },
  'pixel-subtract': {
    title: 'Pengurangan Citra (A − B)',
    summary:
      'Pengurangan citra menyoroti perbedaan antara dua citra. Mode clamping menghasilkan nilai 0 untuk selisih negatif (cocok untuk model cahaya aditif), sedangkan mode absolut |A − B| mempertahankan besar perbedaan tanpa memedulikan arahnya.',
    formulas: [
      {
        label: 'Clamping',
        expression: 'C(x, y) = max(A(x, y) − B(x, y), 0)',
      },
      {
        label: 'Nilai absolut',
        expression: 'C(x, y) = |A(x, y) − B(x, y)|',
      },
    ],
    steps: [
      'Samakan ukuran Citra B terhadap Citra A.',
      'Kurangkan setiap kanal B dari A.',
      'Pilih clamping [0, 255] atau nilai absolut sesuai kebutuhan.',
    ],
    advantages: [
      'Efektif untuk mendeteksi perubahan antar-frame atau membandingkan dua citra.',
      'Mode absolut simetris terhadap urutan A dan B.',
    ],
    limitations: [
      'Mode clamping kehilangan informasi pada area yang lebih gelap dari B.',
      'Sensitif terhadap pergeseran kecil atau perbedaan pencahayaan.',
    ],
    tips: [
      'Coba A = bentuk geometris dan B = varian bentuk yang bergeser; mode absolut akan menonjolkan area yang berubah.',
    ],
  },
  'pixel-multiply': {
    title: 'Perkalian Citra',
    summary:
      'Perkalian citra dapat dilakukan dengan skalar (mengalikan seluruh intensitas) atau dengan citra lain yang dinormalisasi. Perkalian citra cocok untuk efek masking, darkening, dan vignette karena nilai 255 bersifat netral (255 × A / 255 = A) dan nilai 0 menjadi hitam.',
    formulas: [
      {
        label: 'Dua citra (ternormalisasi)',
        expression: 'C(x, y) = (A(x, y) × B(x, y)) / 255',
      },
      {
        label: 'Skalar',
        expression: 'C(x, y) = clamp(k × A(x, y), 0, 255)',
      },
    ],
    steps: [
      'Jika memakai Citra B, samakan ukurannya terlebih dahulu.',
      'Kalikan nilai A dengan B lalu bagi 255, atau kalikan A dengan skalar k.',
      'Bulatkan dan clamp ke 0–255.',
    ],
    advantages: [
      'Masking halus: area yang dikali 0 menjadi hitam, area 255 tidak berubah.',
      'Skalar k > 1 mencerahkan, k < 1 menggelapkan secara seragam.',
    ],
    limitations: [
      'Hampir selalu mengurangi kecerahan karena nilai hasil jarang melebihi 255.',
      'Perkalian skalar besar mudah ter-clip pada area terang.',
    ],
    tips: [
      'Gunakan k = 1.5–2.0 untuk melihat efek penguatan; perhatikan piksel ter-clip.',
      'Pada mode citra, pilih B yang terang-merata agar efeknya mudah diamati.',
    ],
  },
  'pixel-divide': {
    title: 'Pembagian Citra',
    summary:
      'Pembagian citra menghitung rasio intensitas A terhadap B. Karena rasio dapat sangat besar ketika B kecil, hasil perlu diskalakan agar tampil jelas dan pembagian nol harus diamankan. Aplikasi ini mengganti B = 0 dengan 1 (proteksi) lalu menskalakan rasio ke 0–255.',
    formulas: [
      {
        label: 'Rasio aman',
        expression: 'r(x, y) = A(x, y) / max(B(x, y), 1)',
      },
      {
        label: 'Normalisasi visual (auto)',
        expression: 'C(x, y) = clamp(r(x, y) × 255 / p99(r), 0, 255)',
        note: 'p99 adalah persentil ke-99 dari sampel rasio, bukan nilai maksimum, agar outlier tidak mendominasi.',
      },
      {
        label: 'Skala tetap',
        expression: 'C(x, y) = clamp(r(x, y) × 64, 0, 255)',
      },
    ],
    steps: [
      'Samakan ukuran Citra B.',
      'Hitung rasio setiap kanal dengan penyebut minimal 1; catat jumlah pembagian nol.',
      'Tentukan faktor skala dari persentil ke-99 (mode auto) atau 64 (mode tetap).',
      'Kalikan rasio dengan skala, clamp, dan bulatkan.',
    ],
    advantages: [
      'Dapat menormalkan variasi pencahayaan (flat-fielding) bila B adalah estimasi iluminasi.',
      'Mode auto menjaga hasil tetap dalam rentang visual tanpa saturasi berlebihan.',
    ],
    limitations: [
      'Sangat sensitif terhadap noise pada area gelap B.',
      'Pembagian nol harus ditangani khusus; tanpa proteksi akan menghasilkan NaN/Infinity.',
      'Hasil bukan lagi citra yang setia terhadap warna asli.',
    ],
    tips: [
      'Jelaskan penghitung "pembagian nol" sebagai alasan proteksi max(B, 1).',
      'Bandingkan skala auto vs tetap: skala tetap 64 membuat hasil lebih gelap tetapi konsisten.',
    ],
  },
  'pixel-logic': {
    title: 'Operasi Logika (AND, OR, XOR, NOT)',
    summary:
      'Operasi logika bekerja pada citra biner (0/255). Default aplikasi mengubah Citra A dan B menjadi biner berdasarkan luminance dengan threshold T, lalu menerapkan gerbang logika Boolean. Mode bitwise 8-bit memperluas operasi yang sama ke setiap bit pada kanal R, G, B secara langsung.',
    formulas: [
      {
        label: 'Binerisasi',
        expression: 'a = 255 jika Y_A > T, selain itu 0\nb = 255 jika Y_B > T, selain itu 0',
      },
      {
        label: 'Gerbang logika',
        expression:
          'AND : c = a & b      (putih hanya jika keduanya putih)\nOR  : c = a | b      (putih jika salah satu putih)\nXOR : c = a ^ b      (putih jika berbeda)\nNOT : c = 255 − a    (hanya memakai Citra A)',
      },
      {
        label: 'Bitwise 8-bit',
        expression: 'c_R = a_R & b_R,  c_G = a_G & b_G,  c_B = a_B & b_B',
        note: 'Tiap bit diproses tanpa threshold; nilai tetap 0–255.',
      },
    ],
    steps: [
      'Jika mode biner: hitung luminance A dan B lalu threshold pada T.',
      'Terapkan operator logika untuk setiap piksel (NOT hanya membutuhkan A).',
      'Tulis hasil ke kanal keluaran; untuk mode biner, hasil berupa grayscale 0/255.',
      'Hitung persentase piksel putih dan persentase piksel yang berubah terhadap A.',
    ],
    advantages: [
      'Sangat cepat (operasi bit) dan deterministik.',
      'AND berguna untuk irisan mask, OR untuk gabungan, XOR untuk perbedaan.',
      'NOT mudah dihitung dan hanya membutuhkan satu citra.',
    ],
    limitations: [
      'Mode biner bergantung pada threshold; T yang salah mengubah hasil drastis.',
      'Mode bitwise pada citra berwarna dapat menghasilkan warna yang tidak alami.',
    ],
    tips: [
      'Gunakan Citra A dan B berupa bentuk geometris yang berbeda agar AND, OR, dan XOR menghasilkan pola yang jelas berbeda.',
      'Tekan tombol NOT: Anda akan melihat hasilnya tidak bergantung pada Citra B.',
    ],
  },
  'pixel-brightness': {
    title: 'Brightness (Kecerahan)',
    summary:
      'Brightness menambahkan konstanta b ke setiap kanal citra. Operasi ini menggeser seluruh histogram ke kanan (b > 0) atau ke kiri (b < 0). Rentang slider −150 sampai +150 cukup untuk memperlihatkan efek penggeseran tanpa selalu menghabiskan detail.',
    formulas: [
      {
        label: 'Penambahan kecerahan',
        expression: 'I′(x, y) = clamp(I(x, y) + b, 0, 255)',
        note: 'b ∈ [−150, +150]; berlaku untuk kanal R, G, dan B.',
      },
    ],
    steps: [
      'Untuk setiap piksel dan kanal, tambahkan nilai brightness b.',
      'Clamp hasil ke rentang 0–255.',
      'Hitung jumlah kanal yang ter-clip sebagai indikator kehilangan detail.',
    ],
    advantages: [
      'Sederhana, cepat, dan mudah dijelaskan secara matematis.',
      'Efektif untuk mengoreksi citra yang terlalu gelap atau terlalu terang.',
    ],
    limitations: [
      'Tidak mengubah kontras; detail pada area yang ter-clip hilang.',
      'Penambahan pada citra berwarna dapat membuat warna tampak pucat.',
    ],
    tips: [
      'Perhatikan histogram di Modul C: brightness hanya menggeser histogram, tidak melebarkannya.',
      'Nilai +150 pada foto gelap akan menunjukkan area yang ter-clip menjadi putih datar.',
    ],
  },
  'pixel-contrast': {
    title: 'Contrast (Kontras)',
    summary:
      'Kontras memperbesar atau memperkecil jarak intensitas terhadap titik tengah 128. Faktor c > 1 meregangkan histogram (kontras naik), sedangkan 0 < c < 1 memampatkannya (kontras turun). Rumus ini mempertahankan nilai abu-abu menengah 128 sebagai titik pivot.',
    formulas: [
      {
        label: 'Faktor kontras',
        expression: 'I′(x, y) = clamp(c · (I(x, y) − 128) + 128, 0, 255)',
        note: 'c ∈ [0.2, 3.0]. Pivot 128 tidak berubah posisinya.',
      },
    ],
    steps: [
      'Kurangi setiap nilai kanal dengan 128.',
      'Kalikan dengan faktor kontras c lalu tambahkan 128 kembali.',
      'Clamp ke 0–255 dan hitung jumlah nilai yang ter-clip.',
    ],
    advantages: [
      'Memberi kontrol intuitif: satu slider untuk memperkuat atau melemahkan kontras.',
      'Titik pivot 128 membuat kecerahan rata-rata relatif stabil.',
    ],
    limitations: [
      'c > 1 mudah membuat area gelap menjadi hitam pekat dan area terang menjadi putih (clipping).',
      'Bukan metode adaptif; rentang citra yang sempit tetap tidak dinormalisasi penuh.',
    ],
    tips: [
      'Bandingkan dengan Contrast Stretching di Modul C: stretching menghitung batas min/max citra secara otomatis, sedangkan contrast memakai pivot tetap 128.',
      'Gunakan c = 0.4 untuk melihat efek kontras rendah, lalu c = 2.2 untuk efek kontras tinggi.',
    ],
  },
  'pixel-negative': {
    title: 'Image Negative (Negatif Citra)',
    summary:
      'Image negative membalikkan intensitas: area terang menjadi gelap dan sebaliknya. Secara matematis ini adalah komplemen terhadap 255, setara dengan inversi pada fotografi film. Pada citra berwarna, ketiga kanal dibalik sehingga warna berubah menjadi warna komplementernya.',
    formulas: [
      {
        label: 'Negatif',
        expression: 's = 255 − r',
        note: 'Berlaku untuk setiap kanal R, G, B. Tidak ada parameter tambahan.',
      },
    ],
    steps: [
      'Untuk setiap piksel dan kanal, hitung 255 − nilai asli.',
      'Tulis hasil ke citra keluaran tanpa perlu clamping karena rentang tetap 0–255.',
    ],
    advantages: [
      'Membantu visualisasi detail pada area gelap (misalnya pada citra medis atau radiografi).',
      'Tidak memerlukan parameter dan tidak menimbulkan clipping.',
    ],
    limitations: [
      'Tidak meningkatkan informasi; hanya membalik representasi.',
      'Warna hasil bukan warna asli sehingga tidak cocok untuk analisis warna.',
    ],
    tips: [
      'Tunjukkan bahwa citra negatif dari citra negatif akan kembali ke citra asli (involusi).',
    ],
  },
  'pixel-threshold-global': {
    title: 'Global Thresholding & Otsu',
    summary:
      'Global thresholding memakai satu nilai T untuk seluruh citra. Selain slider manual, tombol Otsu menghitung T optimal secara otomatis dengan memaksimalkan variansi antar-kelas (between-class variance) antara piksel gelap dan terang. Otsu bekerja paling baik saat histogram citra bersifat bimodal.',
    formulas: [
      {
        label: 'Aturan threshold',
        expression: 'g(x, y) = 255 jika Y(x, y) > T, selain itu 0',
      },
      {
        label: 'Variansi antar-kelas Otsu',
        expression:
          'σ²_B(T) = ω₀(T) · ω₁(T) · [μ₀(T) − μ₁(T)]²\nT* = argmax_T σ²_B(T)',
        note: 'ω₀, ω₁ = probabilitas kumulatif kelas background/foreground; μ₀, μ₁ = rata-rata masing-masing kelas.',
      },
    ],
    steps: [
      'Hitung histogram grayscale 256 bin.',
      'Untuk setiap T dari 0 sampai 255, hitung bobot dan rata-rata kelas gelap/terang.',
      'Pilih T yang menghasilkan variansi antar-kelas terbesar.',
      'Terapkan threshold pada luminance seluruh piksel.',
    ],
    advantages: [
      'Threshold manual sangat sederhana dan mudah diprediksi.',
      'Otsu otomatis, deterministik, dan cepat karena hanya memakai histogram.',
    ],
    limitations: [
      'Satu T global gagal pada pencahayaan tidak merata atau bayangan kuat.',
      'Otsu dapat memilih T yang kurang tepat bila histogram tidak bimodal atau citra hampir seragam.',
      'Citra satu warna (variansi nol) tidak memiliki threshold optimal yang bermakna.',
    ],
    tips: [
      'Tampilkan garis T pada histogram untuk menjelaskan mengapa Otsu memilih lembah di antara dua puncak.',
      'Pada citra kontras rendah, bandingkan T manual dengan T Otsu.',
    ],
  },
  'pixel-threshold-adaptive': {
    title: 'Adaptive Thresholding (Integral Image)',
    summary:
      'Adaptive thresholding menghitung threshold berbeda untuk setiap piksel berdasarkan rata-rata lingkungan lokal berjendela k×k. Integrallah yang membuat perhitungan rata-rata lokal menjadi O(1) per piksel, sehingga slider blockSize sampai 31 tetap responsif tanpa lag. Konstanta C menggeser ambang relatif terhadap rata-rata lokal.',
    formulas: [
      {
        label: 'Integral image',
        expression: 'I(x, y) = Σ_{i≤x} Σ_{j≤y} g(i, j)',
      },
      {
        label: 'Jumlah lokal (O(1))',
        expression:
          'S(x₀, y₀, x₁, y₁) = I(x₁, y₁) − I(x₀−1, y₁) − I(x₁, y₀−1) + I(x₀−1, y₀−1)',
      },
      {
        label: 'Aturan adaptif',
        expression: 'g′(x, y) = 255 jika g(x, y) > (S / N) − C, selain itu 0',
        note: 'N = jumlah piksel jendela; C ∈ [−30, +30]. C positif membuat lebih banyak piksel menjadi putih.',
      },
    ],
    steps: [
      'Hitung array grayscale luminance.',
      'Bangun integral image berukuran (W+1)×(H+1).',
      'Untuk setiap piksel, tentukan jendela k×k di sekitar piksel (clamp di tepi).',
      'Hitung rata-rata lokal dari integral image, bandingkan dengan g − (mean − C), tulis 0/255.',
    ],
    advantages: [
      'Mengatasi pencahayaan tidak merata dan bayangan lokal.',
      'Dengan integral image, biaya per piksel konstan berapa pun ukuran jendela.',
      'Sangat berguna untuk dokumen, barcode, dan citra dengan latar bergradasi.',
    ],
    limitations: [
      'Jendela terlalu kecil membuat hasil sensitif terhadap noise.',
      'Jendela terlalu besar mendekati threshold global dan kehilangan adaptivitas.',
      'Nilai C perlu disetel; C ekstrem dapat membuat hasil terlalu putih atau hitam.',
    ],
    tips: [
      'Tunjukkan bahwa mengubah blockSize dari 3 ke 31 tidak membuat aplikasi lag — itulah manfaat integral image.',
      'Bandingkan hasil blockSize 15, C = 5 dengan Global Thresholding pada citra yang sama.',
    ],
  },

  /* ============================== MODUL C ============================== */
  'histogram-analysis': {
    title: 'Analisis Histogram',
    summary:
      'Histogram adalah representasi statistik sebaran intensitas citra. Setiap bin k (0–255) mencatat banyaknya piksel n_k dengan intensitas tersebut. Histogram kehilangan informasi posisi spasial, tetapi sangat berguna untuk menilai kecerahan, kontras, dan rentang dinamis citra. Normalisasi mengubah frekuensi menjadi probabilitas sehingga jumlah seluruh bin sama dengan 1.',
    formulas: [
      {
        label: 'Probabilitas (normalisasi)',
        expression: 'p(r_k) = n_k / (M × N)',
        note: 'M × N = jumlah piksel; Σ p(r_k) = 1.',
      },
      {
        label: 'Rata-rata & simpangan baku',
        expression: 'μ = Σ r_k · p(r_k)\nσ = √( Σ (r_k − μ)² · p(r_k) )',
      },
      {
        label: 'Entropi (ketidakpastian)',
        expression: 'H = −Σ p(r_k) · log₂ p(r_k)',
        note: 'Maksimum 8 bit saat histogram seragam sempurna.',
      },
    ],
    steps: [
      'Inisialisasi 4 array 256 bin (grayscale, R, G, B).',
      'Untuk setiap piksel, tambahkan frekuensi bin sesuai intensitas kanal.',
      'Untuk grayscale, gunakan luminance BT.601 yang dibulatkan.',
      'Normalisasi dengan membagi setiap bin dengan total piksel; hitung statistik dan entropi.',
    ],
    advantages: [
      'Ringkas (256 angka per kanal) dan cepat dihitung.',
      'Menjadi dasar untuk stretching, equalization, matching, dan pemilihan threshold.',
      'Histogram RGB membantu mendeteksi color cast.',
    ],
    limitations: [
      'Tidak menyimpan informasi lokasi spasial — dua citra berbeda dapat memiliki histogram sama.',
      'Histogram grayscale dapat menyembunyikan perbedaan warna.',
    ],
    tips: [
      'Gunakan citra spektrum: setiap kanal RGB menyumbang puncak di rentang berbeda pada histogram overlay.',
      'Tunjukkan nilai Σ p(r_k) = 1.0000 pada tab Normalisasi sebagai bukti normalisasi benar.',
    ],
  },
  'histogram-stretching': {
    title: 'Histogram Stretching (Contrast Stretching)',
    summary:
      'Contrast stretching meregangkan rentang intensitas citra secara linier agar mencakup 0–255. Jika citra kontras rendah hanya menempati rentang sempit [r_min, r_max], pemetaan linier akan memperlebar rentang tersebut sehingga perbedaan antar-intensitas menjadi lebih terlihat. Percentile clipping opsional mencegah outlier (misalnya bintik noise ekstrem) mempersempit efektivitas peregangan.',
    formulas: [
      {
        label: 'Peregangan linier',
        expression: 's = (r − r_min) / (r_max − r_min) × 255',
        note: 'Jika r_max = r_min (citra datar), pemetaan tidak dilakukan agar tidak terjadi pembagian nol.',
      },
      {
        label: 'Percentile clipping',
        expression: 'r_min = persentil(p_low),  r_max = persentil(p_high)\nContoh: p_low = 1%, p_high = 99%',
        note: 'Piksel di luar rentang akan ter-clip ke 0 atau 255.',
      },
    ],
    steps: [
      'Hitung histogram grayscale dan cari r_min serta r_max (atau persentil jika clipping aktif).',
      'Hitung faktor skala 255 / (r_max − r_min).',
      'Petakan setiap kanal RGB memakai rumus yang sama terhadap rentang tersebut.',
      'Clamp hasil dan hitung r_min/r_max hasil untuk verifikasi.',
    ],
    advantages: [
      'Sangat efektif untuk citra berkontras rendah, seperti citra contoh Pemandangan Kontras Rendah.',
      'Hanya memakai transformasi linier sehingga hubungan antar-intensitas tetap terjaga.',
      'Percentile clipping membuat metode lebih tahan terhadap outlier.',
    ],
    limitations: [
      'Tidak mengubah bentuk histogram (bimodal tetap bimodal) kecuali bagian yang ter-clip.',
      'Cliff/overstretching dapat membuat area gelap dan terang kehilangan detail.',
      'Jika citra benar-benar datar, tidak ada informasi yang bisa diregangkan.',
    ],
    tips: [
      'Bandingkan histogram sebelum dan sesudah: batang yang tadinya sempit akan melebar mendekati 0 dan 255.',
      'Aktifkan percentile clipping 1%–99% lalu bandingkan r_min/r_max dengan mode min–max murni.',
    ],
  },
  'histogram-matching': {
    title: 'Histogram Matching (Spesifikasi Histogram)',
    summary:
      'Histogram matching mengubah citra sumber agar histogramnya menyerupai citra referensi atau distribusi target tertentu. Metode ini lebih umum daripada histogram equalization: alih-alih memaksa histogram seragam, kita memetakan kuantil sumber ke kuantil target melalui CDF (Cumulative Distribution Function). Hasilnya adalah Look-Up Table (LUT) 256 entri untuk setiap kanal.',
    formulas: [
      {
        label: 'CDF',
        expression: 'c(r_k) = Σ_{j=0}^{k} p(r_j)',
      },
      {
        label: 'Pemetaan ke target',
        expression: 's_k = c_target⁻¹( c_source(r_k) )',
        note: 'Untuk setiap intensitas sumber r_k, cari intensitas target yang CDF-nya paling dekat.',
      },
      {
        label: 'Penerapan LUT',
        expression: 'g(x, y) = LUT[ f(x, y) ]',
        note: 'LUT dibangun per kanal R, G, B agar warna tetap seimbang.',
      },
    ],
    steps: [
      'Hitung histogram dan CDF sumber per kanal R, G, B.',
      'Siapkan histogram target: citra referensi (per kanal) atau distribusi bawaan (Terang, Gelap, Bimodal, Seragam).',
      'Hitung CDF target, lalu bangun LUT dengan pencarian kuantil terdekat secara monoton.',
      'Terapkan LUT ke setiap piksel, hitung CDF hasil, dan tampilkan overlay ketiga CDF.',
    ],
    advantages: [
      'Fleksibel: target dapat berupa citra referensi nyata atau distribusi buatan.',
      'Menghasilkan penyesuaian warna/kontras global yang lebih terkendali daripada equalization.',
      'LUT membuat penerapan sangat cepat (O(1) per piksel).',
    ],
    limitations: [
      'Pemetaan bersifat monoton global; tidak dapat memperbaiki perbedaan struktur lokal.',
      'Diskretisasi 256 level membuat CDF hasil hanya mendekati CDF target.',
      'Jika referensi dan sumber sangat berbeda karakter, hasil bisa tampak tidak alami.',
    ],
    tips: [
      'Perhatikan grafik CDF: kurva hasil (hijau) akan mendekati kurva target (kuning) setelah matching.',
      'Coba target Flat/Seragam pada citra kontras rendah — hasilnya menyerupai histogram equalization.',
      'Tabel LUT ringkas menunjukkan bagaimana intensitas 0, 16, 32, … dipetakan ke intensitas baru.',
    ],
  },

  /* ============================== MODUL D ============================== */
  'geometry-translate': {
    title: 'Translasi Citra',
    summary:
      'Translasi menggeser seluruh piksel sejauh (t_x, t_y). Aplikasi ini memakai inverse mapping: untuk setiap piksel tujuan (x′, y′), kita mencari piksel asal (x′ − t_x, y′ − t_y). Dengan cara ini tidak ada piksel lubang; piksel yang sumbernya di luar batas citra diisi hitam.',
    formulas: [
      {
        label: 'Inverse mapping',
        expression: 'x = x′ − t_x\ny = y′ − t_y',
      },
      {
        label: 'Interpolasi bilinear',
        expression:
          'f(x, y) ≈ (1−α)(1−β)f(x₀,y₀) + α(1−β)f(x₁,y₀)\n       + (1−α)β f(x₀,y₁) + αβ f(x₁,y₁)\nα = x − x₀,  β = y − y₀',
        note: 'Nearest neighbor memilih piksel terdekat; bilinear merata-rata 4 tetangga.',
      },
    ],
    steps: [
      'Untuk setiap piksel tujuan, hitung koordinat sumber dengan mengurangi t_x dan t_y.',
      'Terapkan interpolasi nearest neighbor atau bilinear.',
      'Jika koordinat sumber di luar citra, isi piksel dengan hitam (0,0,0).',
    ],
    advantages: [
      'Inverse mapping menjamin setiap piksel tujuan terisi (tidak ada holes).',
      'Bilinear menghasilkan tepi lebih halus dibanding nearest neighbor pada pergeseran pecahan.',
    ],
    limitations: [
      'Bagian citra yang bergeser keluar kanvas terpotong.',
      'Area kosong berwarna hitam dapat mengganggu operasi lanjutan.',
    ],
    tips: [
      'Bandingkan nearest neighbor dan bilinear pada t_x = 12, t_y = 8: nearest mempertahankan tepi tajam namun bergerigi.',
    ],
  },
  'geometry-rotate': {
    title: 'Rotasi Citra',
    summary:
      'Rotasi memutar citra terhadap suatu pusat (pusat citra atau sudut kiri atas) sebesar sudut θ. Dengan inverse mapping, koordinat tujuan diputar balik ke koordinat sumber. Opsi "Perluas Kanvas" menghitung bounding box dari keempat sudut yang diputar sehingga seluruh citra tetap terlihat.',
    formulas: [
      {
        label: 'Inverse rotation (pusat c)',
        expression:
          'x =  cos θ · (x′ − c_x) + sin θ · (y′ − c_y) + c_x\ny = −sin θ · (x′ − c_x) + cos θ · (y′ − c_y) + c_y',
        note: 'Sudut positif = searah jarum jam pada koordinat layar (sumbu y ke bawah).',
      },
      {
        label: 'Bounding box (perluas kanvas)',
        expression: 'W′ = ⌈max(x′) − min(x′)⌉\nH′ = ⌈max(y′) − min(y′)⌉',
        note: 'Dihitung dari empat sudut citra setelah rotasi.',
      },
    ],
    steps: [
      'Tentukan pusat rotasi dan apakah kanvas diperluas.',
      'Jika perluas: rotasi keempat sudut, hitung lebar/tinggi baru dan offset minimum.',
      'Untuk setiap piksel tujuan, terapkan rumus inverse rotation.',
      'Sampling piksel sumber dengan nearest neighbor atau bilinear; isi hitam jika di luar batas.',
    ],
    advantages: [
      'Tidak menghasilkan piksel berlubang pada sudut non-kelipatan 90°.',
      'Mode expand mempertahankan seluruh isi citra.',
      'Bilinear mengurangi aliasing dibanding nearest neighbor.',
    ],
    limitations: [
      'Interpolasi berulang dapat mengaburkan detail halus.',
      'Rotasi berulang menumpuk error pembulatan.',
      'Area sudut pada mode tanpa expand akan terpotong.',
    ],
    tips: [
      'Tunjukkan rotasi 30° pada mode tanpa expand lalu aktifkan expand: bandingkan ukuran keluaran dan area yang terpotong.',
      'Bandingkan interpolasi nearest vs bilinear pada citra bergaris halus.',
    ],
  },
  'geometry-scale': {
    title: 'Scaling (Penskalaan)',
    summary:
      'Scaling memperbesar atau memperkecil citra dengan faktor s_x dan s_y. Inverse mapping menghitung koordinat sumber sebagai koordinat tujuan dibagi faktor skala. Toggle lock aspect ratio menjaga s_x = s_y agar bentuk objek tidak terdistorsi. Ukuran keluaran mengikuti hasil perkalian ukuran asli dengan faktor skala.',
    formulas: [
      {
        label: 'Inverse scaling',
        expression: 'x = x′ / s_x\ny = y′ / s_y',
        note: 's_x, s_y ∈ [0.25, 3.0]; lock aspect ratio berarti s_x = s_y.',
      },
      {
        label: 'Ukuran keluaran',
        expression: 'W′ = round(W × s_x)\nH′ = round(H × s_y)',
      },
    ],
    steps: [
      'Tentukan faktor skala X dan Y (sama bila lock aspect ratio aktif).',
      'Hitung ukuran keluaran yang proporsional.',
      'Untuk setiap piksel tujuan, bagi koordinat dengan skala untuk mendapat koordinat sumber.',
      'Sampling dengan nearest neighbor atau bilinear.',
    ],
    advantages: [
      'Ukuran keluaran fleksibel dan bebas holes karena inverse mapping.',
      'Bilinear memberi hasil lebih halus saat pembesaran dibanding nearest neighbor.',
    ],
    limitations: [
      'Pembesaran berulang tidak menambah informasi asli (hanya interpolasi).',
      'Nearest neighbor pada pembesaran besar menimbulkan efek blok/pixelated.',
      'Pengecilan dengan bilinear dapat menimbulkan aliasing (butuh area averaging untuk kualitas terbaik).',
    ],
    tips: [
      'Coba 0.5× lalu 2×: perhatikan bagaimana tepi objek berubah.',
      'Matikan lock aspect ratio dan ubah hanya s_x untuk mendemonstrasikan distorsi geometris.',
    ],
  },
  'geometry-flip': {
    title: 'Flipping (Pencerminan)',
    summary:
      'Flipping mencerminkan citra secara horizontal (kiri–kanan), vertikal (atas–bawah), atau keduanya (ekuivalen dengan rotasi 180°). Operasi ini murni permutasi piksel tanpa interpolasi sehingga tidak ada kehilangan kualitas maupun piksel kosong.',
    formulas: [
      {
        label: 'Horizontal',
        expression: 'g(x, y) = f(W − 1 − x, y)',
      },
      {
        label: 'Vertikal',
        expression: 'g(x, y) = f(x, H − 1 − y)',
      },
      {
        label: 'Keduanya',
        expression: 'g(x, y) = f(W − 1 − x, H − 1 − y)',
      },
    ],
    steps: [
      'Untuk setiap piksel tujuan, hitung indeks sumber sesuai mode flip.',
      'Salin nilai RGB sumber ke tujuan.',
      'Tidak perlu interpolasi; semua piksel terisi penuh.',
    ],
    advantages: [
      'Lossless: setiap piksel asli tetap ada, hanya berpindah posisi.',
      'Sangat cepat dan tidak membutuhkan parameter numerik.',
    ],
    limitations: [
      'Hanya mendukung pencerminan horizontal/vertikal, bukan rotasi bebas.',
      'Teks atau objek asimetris menjadi terbalik.',
    ],
    tips: [
      'Gunakan citra bentuk geometris: flip horizontal lalu flip vertikal akan menghasilkan tampilan yang sama dengan rotasi 180°.',
    ],
  },

  /* ============================== MODUL E ============================== */
  'filter-gaussian': {
    title: 'Low-Pass Filter: Gaussian Filter',
    summary:
      'Gaussian filter adalah low-pass filter yang membobot piksel berdasarkan fungsi distribusi normal 2D: semakin dekat dengan pusat kernel, semakin besar bobotnya. Hasilnya adalah penghalusan (blur) yang menekan frekuensi tinggi seperti noise dan detail halus. Berbeda dari filter rata-rata (box filter) yang memberi bobot sama, Gaussian memiliki respons frekuensi yang halus, isotropik, dan tidak menimbulkan artefak blok/ringing yang mencolok. Kernel dipisahkan menjadi dua operasi 1D (separable) sehingga konvolusi 7×7 tetap cepat. Border ditangani dengan replicate (piksel tepi diulang).',
    formulas: [
      {
        label: 'Fungsi Gaussian 1D',
        expression: 'G(x) = exp(−x² / (2σ²)) / Σ exp(−k² / (2σ²))',
        note: 'Normalisasi memastikan jumlah bobot = 1 sehingga kecerahan rata-rata tidak berubah.',
      },
      {
        label: 'Kernel Gaussian 2D',
        expression: 'G₂(x, y) = G(x) · G(y) = exp(−(x² + y²) / (2σ²)) / ΣΣ',
      },
      {
        label: 'Konvolusi (border replicate)',
        expression: 'g(x, y) = Σ_{i=−r}^{r} Σ_{j=−r}^{r} f(clamp(x+i), clamp(y+j)) · G₂(i, j)',
        note: 'r = floor(size/2). Karena separable, G₂ dikonvolusikan sebagai dua pass 1D: Σ G(i) · (Σ G(j) · f).',
      },
    ],
    steps: [
      'Hitung bobot Gaussian 1D untuk ukuran kernel (3, 5, atau 7) dan σ yang dipilih.',
      'Normalisasi bobot sehingga jumlahnya tepat 1.000.',
      'Pass horizontal: konvolusi setiap baris dengan kernel 1D, koordinat tepi di-clamp.',
      'Pass vertikal: konvolusi hasil horizontal dengan kernel 1D yang sama.',
      'Tampilkan matriks kernel 2D (outer product) dan hasilnya.',
    ],
    advantages: [
      'Lebih halus dan minim artefak dibanding filter rata-rata karena bobot menurun mulus secara radial.',
      'Isotropik: penghalusan sama ke segala arah sehingga tepi tidak bias ke orientasi tertentu.',
      'Separable: dua pass 1D jauh lebih cepat daripada konvolusi 2D langsung, terutama untuk kernel 7×7.',
      'Parameter σ dan ukuran kernel mudah diinterpretasikan.',
    ],
    limitations: [
      'Tidak edge-preserving: tepi objek ikut dikaburkan.',
      'σ besar dengan kernel kecil efektif terpotong; σ kecil dengan kernel besar hanya menghitung bobot sangat kecil di tepi.',
      'Semakin besar kernel, semakin berat komputasi (tetapi tetap linear terhadap ukuran dengan pemisahan).',
    ],
    tips: [
      'Gunakan citra Foto Sintetik Bernoise: noise berkurang, tetapi tepi gunung dan jendela juga melunak.',
      'Bandingkan σ = 0.6 (hampir seperti asli) dengan σ = 2.5 (blur kuat) pada ukuran kernel 7×7.',
      'Tunjukkan matriks kernel: jumlah bobot selalu 1.000, dan bobot terbesar ada di pusat.',
    ],
  },
  'filter-highpass': {
    title: 'High-Pass Filter: High-Pass Sharpening',
    summary:
      'High-pass filter mempertahankan komponen frekuensi tinggi (tepi, garis tipis, noise) dan menekan komponen frekuensi rendah (area datar). Operator Laplacian menghitung turunan kedua citra; nilai absolutnya menjadi peta tepi. Untuk sharpening, peta tepi ditambahkan kembali ke citra asli: g = f + k·∇²f. Pada k = 1, kernel 4-neighbor menjadi [[0,−1,0],[−1,5,−1],[0,−1,0]] dan 8-neighbor menjadi [[−1,−1,−1],[−1,9,−1],[−1,−1,−1]]. Karena high-pass memperkuat semua frekuensi tinggi, noise juga ikut diperkuat — itulah risiko utama sharpening berlebihan.',
    formulas: [
      {
        label: 'Laplacian 4-neighbor',
        expression:
          '∇²f(x, y) = f(x+1, y) + f(x−1, y) + f(x, y+1) + f(x, y−1) − 4·f(x, y)\nKernel: [ 0  −1   0 ]\n        [−1   4  −1 ]\n        [ 0  −1   0 ]',
      },
      {
        label: 'Laplacian 8-neighbor',
        expression:
          'Kernel: [−1  −1  −1]\n        [−1   8  −1]\n        [−1  −1  −1]',
      },
      {
        label: 'Sharpening',
        expression: 'g(x, y) = clamp( f(x, y) + k · ∇²f(x, y), 0, 255 )\nKernel sharpening = I + k · L',
        note: 'k adalah slider kekuatan sharpening. L adalah kernel Laplacian.',
      },
    ],
    steps: [
      'Hitung luminance citra (untuk peta tepi dan sharpening yang menjaga warna).',
      'Konvolusi 3×3 dengan kernel Laplacian 4 atau 8 neighbor dan border replicate.',
      'Peta tepi mentah = |∇²f| (nilai absolut, ditampilkan sebagai grayscale).',
      'Hasil sharpening = f + k·∇²f per kanal RGB, lalu clamp 0–255.',
      'Tampilkan matriks kernel sharpening I + k·L dan heatmap-nya.',
    ],
    advantages: [
      'Meningkatkan ketajaman tepi dan detail halus dengan operasi sederhana.',
      'Peta tepi mentah berguna untuk analisis struktur dan deteksi tepi.',
      'Kernel 3×3 sangat cepat dan mudah dijelaskan.',
    ],
    limitations: [
      'Memperkuat noise bersama tepi; pada citra bernoise tinggi, noise bisa mendominasi.',
      'k terlalu besar menimbulkan halo/overshoot dan clipping di sekitar tepi.',
      'Laplacian orde dua sensitif terhadap noise dan tidak memiliki informasi orientasi tepi.',
    ],
    tips: [
      'Bandingkan dulu tampilan "Peta Tepi Mentah" lalu "Hasil Sharpening" pada citra bernoise: noise terlihat sebagai bintik terang di peta tepi.',
      'Tunjukkan bagaimana k = 2.5 membuat tepi lebih tajam tetapi area noise juga menguat.',
      'Kernel 4-neighbor dan 8-neighbor sama-sama dapat direpresentasikan sebagai I + k·L pada k = 1.',
    ],
  },

  /* ============================== MODUL F ============================== */
  compression: {
    title: 'Pemampatan Citra: DCT Lossy vs RLE Lossless',
    summary:
      'Modul bonus ini membandingkan dua pendekatan kompresi pada citra grayscale yang sama. DCT + kuantisasi (simulasi JPEG) bersifat lossy: citra dipecah menjadi blok 8×8, ditransformasi ke domain frekuensi, lalu koefisien berfrekuensi tinggi dikuantisasi dan banyak yang menjadi nol. RLE bersifat lossless: aliran piksel diubah menjadi pasangan (nilai, jumlah run), lalu didekode penuh tanpa kehilangan apa pun. DCT unggul pada citra bertekstur karena membuang detail yang kurang terlihat, sedangkan RLE unggul pada citra dengan area datar/warna seragam dan bisa mengalami ekspansi pada citra sangat bertekstur.',
    formulas: [
      {
        label: 'Forward 2D DCT (blok 8×8)',
        expression:
          'F(u, v) = ¼ · C(u) · C(v) · Σ_{x=0}^{7} Σ_{y=0}^{7} f(x, y) · cos((2x+1)uπ/16) · cos((2y+1)vπ/16)\nC(0) = 1/√2,  C(u) = 1 untuk u > 0',
        note: 'f(x, y) = piksel − 128. Koefisien F(0,0) adalah DC (kecerahan rata-rata blok).',
      },
      {
        label: 'Kuantisasi JPEG',
        expression: 'F_q(u, v) = round( F(u, v) / Q(u, v) )\nQ_quality = floor( (Q_base × S + 50) / 100 )\nS = 5000/Q untuk Q < 50,  S = 200 − 2Q untuk Q ≥ 50',
        note: 'Q_base adalah tabel luminance JPEG standar. Quality kecil → S besar → kuantisasi kasar.',
      },
      {
        label: 'Inverse 2D DCT',
        expression:
          'f′(x, y) = ¼ · Σ_u Σ_v C(u) C(v) F_q(u, v) Q(u, v) cos((2x+1)uπ/16) cos((2y+1)vπ/16)\nf_rekon = clamp(f′ + 128, 0, 255)',
      },
      {
        label: 'Run-Length Encoding',
        expression: 'Token = (nilai, run),  1 ≤ run ≤ 255\nUkuran RLE = jumlah token × 2 byte\nRasio = ukuran asli / ukuran terkompresi',
        note: 'Batas run 255 membuat setiap token tepat 2 byte; dekode penuh diverifikasi MSE = 0.',
      },
      {
        label: 'Metrik kualitas',
        expression: 'MSE = (1/N) Σ (x_i − y_i)²\nPSNR = 10 · log₁₀(255² / MSE)   [dB]\nPSNR = ∞ jika MSE = 0',
      },
    ],
    steps: [
      'Konversi citra ke grayscale, downscale bila perlu (maks. 512 px), dan padding ke kelipatan 8.',
      'DCT: setiap blok 8×8 digeser −128, di-DCT dengan tabel kosinus, dibagi matriks kuantisasi, dibulatkan, lalu di-IDCT +128.',
      'Hitung persentase koefisien nol dan estimasi byte terkompresi dari jumlah koefisien non-nol serta run nol pada urutan zig-zag.',
      'RLE: pindai piksel baris demi baris, bentuk run maksimal 255, simpan 2 byte per token.',
      'Dekode penuh aliran RLE dan bandingkan dengan citra asli untuk membuktikan MSE = 0 dan PSNR = ∞.',
      'Bandingkan MSE, PSNR, estimasi ukuran, rasio kompresi, dan waktu eksekusi kedua metode.',
    ],
    advantages: [
      'DCT: rasio kompresi tinggi pada citra alami karena energi terkonsentrasi di koefisien frekuensi rendah.',
      'DCT: quality factor memberi kontrol langsung antara kualitas dan ukuran.',
      'RLE: lossless sempurna (MSE = 0) dan sangat sederhana untuk didekode.',
      'RLE: sangat efisien untuk citra biner, grafik, atau area warna datar.',
    ],
    limitations: [
      'DCT: lossy — detail halus hilang dan muncul artefak blok (blocking) pada kualitas rendah.',
      'DCT: estimasi ukuran di aplikasi ini adalah simulasi berbasis run/non-nol, bukan ukuran file JPEG sungguhan (tanpa Huffman coding).',
      'RLE: pada foto bertekstur/noise tinggi, hampir setiap piksel menjadi token baru sehingga ukuran bisa lebih besar dari aslinya (ekspansi data).',
      'Kedua metode tidak memanfaatkan korelasi antar-kanal karena diproses pada grayscale.',
    ],
    tips: [
      'Gunakan citra Bentuk Geometris Biner: RLE akan sangat kecil (banyak run panjang), sedangkan DCT juga baik pada quality rendah.',
      'Gunakan citra Foto Sintetik Bernoise: RLE cenderung mengalami ekspansi, sedangkan DCT tetap memampatkan dengan mengorbankan noise.',
      'Turunkan Quality Factor dari 90 ke 10: perhatikan persentase koefisien nol naik, estimasi ukuran turun, PSNR turun, dan artefak blok makin terlihat.',
      'Bacakan catatan transparansi: ukuran DCT adalah estimasi simulasi; ukuran RLE dihitung tepat 2 byte per token.',
    ],
  },
};

const FALLBACK: TheoryEntry = {
  title: 'Informasi Metode',
  summary:
    'Pilih salah satu metode untuk melihat penjelasan teori, rumus matematika, langkah kerja, serta analisis hasil.',
  formulas: [],
  steps: [],
  advantages: [],
  limitations: [],
};

export function getTheory(id: string): TheoryEntry {
  return ENTRIES[id] ?? FALLBACK;
}
