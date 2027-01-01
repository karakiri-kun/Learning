export type FinanceConceptCategory =
  | 'debt_priority'
  | 'emergency_runway'
  | 'real_vs_nominal'
  | 'fee_drag'
  | 'sequence_risk'
  | 'opportunity_cost'
  | 'cashflow_leakage';

export type FinanceDrillDifficulty = 'foundational' | 'intermediate' | 'advanced';

export interface FinanceConceptDrillOption {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
}

export interface FinanceConceptDrill {
  readonly id: string;
  readonly title: string;
  readonly category: FinanceConceptCategory;
  readonly difficulty: FinanceDrillDifficulty;
  readonly scenarioPrompt: string;
  readonly options: readonly FinanceConceptDrillOption[];
  readonly correctOptionId: string;
  readonly oracleProof: string;
}

export const FINANCE_CATEGORY_META: Record<
  FinanceConceptCategory,
  { readonly label: string; readonly shortLabel: string }
> = {
  debt_priority: { label: 'Debt Priority', shortLabel: 'Debt' },
  emergency_runway: { label: 'Emergency Runway', shortLabel: 'Runway' },
  real_vs_nominal: { label: 'Real vs. Nominal', shortLabel: 'Inflation' },
  fee_drag: { label: 'Fee Drag', shortLabel: 'Fees' },
  sequence_risk: { label: 'Sequence Risk', shortLabel: 'Sequence' },
  opportunity_cost: { label: 'Opportunity Cost', shortLabel: 'Opportunity' },
  cashflow_leakage: { label: 'Cash-Flow Leakage', shortLabel: 'Cash Flow' },
};

export const FINANCE_CONCEPT_DRILLS: readonly FinanceConceptDrill[] = [
  {
    id: 'fin-drill-01-high-apr-vs-hysa',
    title: 'Kartu Kredit 21% vs. Deposito / RDPU 5% p.a.',
    category: 'debt_priority',
    difficulty: 'foundational',
    scenarioPrompt:
      'Anda sudah punya dana darurat 3 bulan dan menerima bonus THR Rp 20.000.000. Pilihan alokasi: (A) Lunasi tagihan kartu kredit Rp 20.000.000 berbunga 21% p.a., (B) Taruh di deposito/RDPU dengan imbal hasil 5% p.a. (sebelum pajak deposito 20%), atau (C) Lunasi cicilan 0% yang jatuh tempo 12 bulan lagi. Mana yang memberi imbal hasil bersih pasti tertinggi?',
    options: [
      { id: 'a', label: 'Lunasi kartu kredit 21% p.a.', detail: 'Hapus beban bunga tertinggi secara langsung.' },
      { id: 'b', label: 'Taruh di deposito / RDPU 5% p.a.', detail: 'Biarkan uang kas tetap berbunga.' },
      { id: 'c', label: 'Lunasi cicilan 0% lebih awal', detail: 'Kurangi jumlah tagihan aktif sekarang.' },
      { id: 'd', label: 'Bagi rata ke ketiga pilihan', detail: 'Diversifikasi tanpa perhitungan bunga.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Melunasi utang kartu kredit 21% p.a. menghasilkan penghematan bunga pasti bebas risiko & bebas pajak sebesar 21%/tahun (~Rp 4.200.000/tahun dari Rp 20 jt). Deposito 5% p.a. setelah pajak final 20% hanya memberi net 4% (~Rp 800.000/tahun), sehingga tetap rugi bersih ~Rp 3.400.000/tahun dibanding melunasi kartu kredit.',
  },
  {
    id: 'fin-drill-02-employer-match-vs-debt',
    title: 'Program Dana Pensiun / DPLK Employer Match vs. Cicilan Konsumtif',
    category: 'opportunity_cost',
    difficulty: 'foundational',
    scenarioPrompt:
      'Perusahaan Anda mencocokkan (matching) 100% iuran DPLK/dana pensiun hingga Rp 12.000.000/tahun (langsung vesting). Di sisi lain Anda punya cicilan konsumtif Rp 24.000.000 berbunga 18% p.a. Dengan dana ekstra Rp 12.000.000 tahun ini, langkah mana yang memaksimalkan kekayaan bersih Tahun ke-1?',
    options: [
      { id: 'a', label: 'Ambil penuh matching DPLK Rp 12 jt', detail: 'Dapat tambahan instan +100% dari perusahaan.' },
      { id: 'b', label: 'Bayar cicilan 18% terlebih dahulu', detail: 'Hindari semua bunga sebelum berinvestasi.' },
      { id: 'c', label: 'Taruh di tabungan biasa 1% p.a.', detail: 'Jaga likuiditas maksimal.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Matching 100% langsung memberi keuntungan +Rp 12.000.000 (+100% return instan). Sementara bunga cicilan 18% atas Rp 12 jt hanya ~Rp 2.160.000/tahun. Keunggulan bersih Tahun ke-1: +Rp 12 jt - Rp 2,16 jt = +Rp 9,84 jt lebih tinggi dibanding melunasi cicilan dulu. Setelah kuota matching penuh, baru fokus lunasi utang 18%.',
  },
  {
    id: 'fin-drill-03-avalanche-vs-snowball',
    title: 'Avalanche vs. Snowball: Kartu Kredit vs. PayLater',
    category: 'debt_priority',
    difficulty: 'intermediate',
    scenarioPrompt:
      'Anda punya dana ekstra Rp 3.000.000/bulan di luar pembayaran minimum untuk dua utang: Cicilan Kendaraan (Rp 45 jt, bunga 11% p.a.) dan Kartu Kredit/PayLater (Rp 18 jt, bunga 21% p.a.). Jika disiplin di kedua metode, bagaimana perbandingan total bunga metode Avalanche dibanding Snowball?',
    options: [
      { id: 'a', label: 'Avalanche membayar total bunga lebih kecil', detail: 'Serang bunga 21% p.a. sejak bulan pertama.' },
      { id: 'b', label: 'Snowball selalu jauh lebih murah', detail: 'Saldo kecil selesai dulu selalu lebih hemat.' },
      { id: 'c', label: 'Keduanya membayar bunga yang sama persis', detail: 'Total cicilan bulanan sama.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Setiap Rp 1.000.000 yang dialokasikan ke utang 21% p.a. menghemat Rp 210.000/tahun vs. Rp 110.000/tahun di utang 11% p.a. — selisih 10 poin persentase. Pada kasus ini kebetulan saldo kartu kredit lebih kecil dan bunganya lebih tinggi, sehingga Avalanche sekaligus memberi kemenangan cepat dan total bunga paling rendah secara matematis.',
  },
  {
    id: 'fin-drill-04-emergency-liquidity-trap',
    title: 'Jebakan Likuiditas Dana Darurat di Saham Volatil',
    category: 'emergency_runway',
    difficulty: 'foundational',
    scenarioPrompt:
      'Biaya hidup esensial Anda Rp 10.000.000/bulan dan Anda punya dana darurat Rp 40.000.000 (4 bulan). Demi imbal hasil lebih tinggi, seluruh dana darurat dipindah ke saham volatil. Enam bulan kemudian terjadi PHK bersamaan dengan koreksi IHSG -35%. Berapa bulan runway yang tersisa?',
    options: [
      { id: 'a', label: 'Sekitar 2,6 bulan (Rp 26 jt tersisa)', detail: 'Penurunan 35% memangkas Rp 40 jt jadi Rp 26 jt.' },
      { id: 'b', label: 'Tetap 4 bulan karena saham akan pulih', detail: 'Kerugian di atas kertas tidak memotong runway.' },
      { id: 'c', label: 'Sekitar 3,8 bulan berkat dividen', detail: 'Dividen menutup hampir seluruh koreksi.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Rp 40.000.000 × (1 - 0,35) = Rp 26.000.000. Dengan pengeluaran Rp 10 jt/bulan, runway menyusut dari 4 bulan menjadi hanya 2,6 bulan — memaksa Anda menjual saham di harga rugi. Dana darurat seharusnya disimpan di instrumen likuid rendah risiko seperti tabungan terpisah atau RDPU.',
  },
  {
    id: 'fin-drill-05-real-vs-nominal',
    title: 'Return Riil vs. Nominal di Indonesia (Deposito 5% Net Pajak vs. Inflasi 3,5%)',
    category: 'real_vs_nominal',
    difficulty: 'intermediate',
    scenarioPrompt:
      'Sebuah deposito menawarkan bunga bruto 5,0% p.a. (terkena pajak final bunga deposito 20% sehingga bunga bersih menjadi 4,0% p.a.). Jika inflasi Indonesia rata-rata 3,5% per tahun, berapa kenaikan daya beli riil Anda menggunakan rumus Fisher?',
    options: [
      { id: 'a', label: 'Sekitar +0,48% per tahun (nyaris impas)', detail: '(1,04 / 1,035) - 1 ≈ 0,483%.' },
      { id: 'b', label: '+5,0% per tahun sesuai promosi bank', detail: 'Bunga bruto sama dengan daya beli.' },
      { id: 'c', label: '+1,5% per tahun setelah pajak', detail: 'Inflasi tidak memotong bunga deposito.' },
      { id: 'd', label: '+8,5% gabungan', detail: 'Jumlahkan bunga dan inflasi.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Setelah pajak final 20%, imbal hasil bersih deposito = 5,0% × (1 - 0,20) = 4,0%. Dengan inflasi 3,5%, rumus Fisher memberi r_riil = (1,04 / 1,035) - 1 ≈ +0,48%/tahun. Deposito sangat baik untuk menjaga likuiditas dana darurat, tetapi hampir tidak menumbuhkan daya beli jangka panjang.',
  },
  {
    id: 'fin-drill-06-fee-drag',
    title: 'Biaya Manajer Investasi / Expense Ratio (2% vs. 0,3%) selama 20 Tahun',
    category: 'fee_drag',
    difficulty: 'intermediate',
    scenarioPrompt:
      'Anda berinvestasi awal Rp 100.000.000 dan rutin menambah Rp 3.000.000/bulan selama 20 tahun dengan return kotor 8,5% p.a. Reksa Dana Aktif memungut expense ratio 2,0%/tahun, sedangkan Reksa Dana Indeks memungut 0,3%/tahun. Kira-kira berapa besar kekayaan yang hilang akibat selisih biaya 1,7%/tahun?',
    options: [
      { id: 'a', label: 'Ratusan juta rupiah (~Rp 400–500 jt hilang)', detail: 'Compounding fee drag memangkas ~20% nilai akhir.' },
      { id: 'b', label: 'Kurang dari Rp 15 juta', detail: 'Selisih 1,7%/tahun terasa kecil.' },
      { id: 'c', label: 'Hanya Rp 34 juta selama 20 tahun', detail: 'Dihitung dari modal awal saja.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Di return bersih 8,2% (fee 0,3%), portofolio tumbuh jauh di atas Rp 2,1 Miliar. Di return bersih 6,5% (fee 2,0%), hasil akhirnya merosot di bawah Rp 1,7 Miliar. Selisih biaya 1,7% per tahun memakan lebih dari Rp 400 juta akibat efek bunga majemuk yang tergerus setiap tahun.',
  },
  {
    id: 'fin-drill-07-sequence-risk',
    title: 'Risiko Urutan Imbal Hasil (Sequence-of-Returns Risk) saat Pensiun',
    category: 'sequence_risk',
    difficulty: 'advanced',
    scenarioPrompt:
      'Dua pensiunan masing-masing memiliki dana Rp 2.000.000.000 dan menarik Rp 100.000.000/tahun (5%). Rata-rata return 10 tahun keduanya identik, tetapi Pak A mengalami -20% di Tahun 1–2 lalu +15% kemudian, sedangkan Bu B mendapat +15% di Tahun 1–2 lalu -20% kemudian. Siapa yang dana akhirnya lebih besar?',
    options: [
      { id: 'a', label: 'Bu B berakhir jauh lebih besar', detail: 'Keuntungan awal melindungi pokok modal.' },
      { id: 'b', label: 'Keduanya berakhir sama persis', detail: 'Rata-rata sama menjamin hasil sama.' },
      { id: 'c', label: 'Pak A berakhir lebih besar', detail: 'Rebound belakangan tumbuh lebih cepat.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Saat fase penarikan (withdrawal), penurunan -20% di awal + penarikan Rp 100 jt memaksa Pak A menjual lebih banyak unit saat harga jatuh sehingga pokok langsung menyusut ke Rp 1,5 Miliar di akhir Tahun 1. Urutan return tidak berpengaruh tanpa arus kas, tetapi sangat krusial saat Anda rutin menarik dana.',
  },
  {
    id: 'fin-drill-08-amortization-frontload',
    title: 'Pelunasan Pokok KPR Lebih Awal: Tahun ke-1 vs. Tahun ke-15',
    category: 'debt_priority',
    difficulty: 'intermediate',
    scenarioPrompt:
      'Pada KPR tenor 20 tahun dengan bunga efektif 9,0% p.a., Anda memiliki dana ekstra Rp 25.000.000 untuk satu kali pelunasan pokok (prepayment). Kapan dana Rp 25 jt itu menghemat total bunga paling besar?',
    options: [
      { id: 'a', label: 'Di Tahun ke-1 KPR', detail: 'Mencegah bunga majemuk selama 19 tahun tersisa.' },
      { id: 'b', label: 'Di Tahun ke-15 KPR', detail: 'Porsi bunga lebih kecil jadi saldo cepat turun.' },
      { id: 'c', label: 'Tahun ke-1 dan Tahun ke-15 hematnya sama', detail: 'Pengurangan pokok tetap Rp 25 jt.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Setiap Rp 1 pokok KPR yang dilunasi lebih awal berhenti menghasilkan bunga 9%/tahun selama sisa tenor. Pelunasan Rp 25 jt di Tahun ke-1 menghemat jauh lebih banyak bunga kumulatif dibanding melakukannya di Tahun ke-15 saat sisa masa bunga tinggal 5 tahun.',
  },
  {
    id: 'fin-drill-09-minimum-payment-trap',
    title: 'Jebakan Pembayaran Minimum 5% Kartu Kredit',
    category: 'debt_priority',
    difficulty: 'foundational',
    scenarioPrompt:
      'Anda memiliki tagihan kartu kredit Rp 20.000.000 dengan bunga 1,75%/bulan (21% p.a.) dan hanya membayar minimum 5% (Rp 1.000.000) di bulan pertama. Kira-kira berapa besar bunga bulan ke-1 dan berapa porsi yang benar-benar memotong pokok utang?',
    options: [
      { id: 'a', label: 'Rp 350.000 bunga; Rp 650.000 potong pokok', detail: 'Lebih dari sepertiga pembayaran habis untuk bunga.' },
      { id: 'b', label: 'Rp 50.000 bunga; Rp 950.000 potong pokok', detail: 'Hampir seluruh minimum memotong pokok.' },
      { id: 'c', label: 'Rp 100.000 bunga; Rp 900.000 potong pokok', detail: 'Bunga kartu kredit hanya dihitung sekali.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Bunga bulan ke-1 = Rp 20.000.000 × 1,75% = Rp 350.000. Dari pembayaran minimum Rp 1.000.000, hanya Rp 650.000 yang mengurangi pokok. Jika terus membayar minimum 5% saja, saldo mengecil sangat lambat dan biaya bunga menumpuk jauh lebih mahal.',
  },
  {
    id: 'fin-drill-10-transfer-double-count',
    title: 'Double-Counting Transfer Antar Rekening & Bayar Kartu Kredit',
    category: 'cashflow_leakage',
    difficulty: 'foundational',
    scenarioPrompt:
      'Dalam sebulan Anda berbelanja Rp 4.000.000 menggunakan kartu kredit, lalu melakukan transfer BI-FAST Rp 4.000.000 dari rekening gaji untuk melunasi tagihan tersebut. Jika catatan pengeluaran Anda menghitung keduanya sebagai beban, seberapa meleset pengeluaran bulanan Anda?',
    options: [
      { id: 'a', label: 'Berlebih Rp 4.000.000 (double-counting transfer)', detail: 'Pelunasan kartu adalah transfer internal, bukan belanja baru.' },
      { id: 'b', label: 'Sudah akurat karena kas keluar dari rekening', detail: 'Keduanya merupakan arus kas keluar nyata.' },
      { id: 'c', label: 'Kurang Rp 4.000.000 dari seharusnya', detail: 'Belanja kartu kredit belum dihitung.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Beban ekonomi sebenarnya terjadi saat Anda berbelanja Rp 4.000.000. Transfer BI-FAST untuk membayar kartu kredit hanyalah pemindahan aset ke liabilitas (Rp 0 beban baru). Menghitung keduanya membuat pengeluaran tercatat Rp 8.000.000 — dua kali lipat dari kenyataan dan merusak perhitungan runway serta rasio tabungan.',
  },
  {
    id: 'fin-drill-11-sinking-fund-vs-emergency',
    title: 'Sinking Fund (STNK, Servis, Mudik/THR) vs. Dana Darurat',
    category: 'emergency_runway',
    difficulty: 'intermediate',
    scenarioPrompt:
      'Anda tahu pasti biaya tahunan seperti pajak STNK (Rp 3.000.000), servis kendaraan (Rp 3.000.000), dan mudik/Lebaran (Rp 6.000.000) totalnya Rp 12.000.000 per tahun. Cara terbaik mempersiapkannya adalah:',
    options: [
      { id: 'a', label: 'Siapkan sinking fund khusus Rp 1.000.000/bulan', detail: 'Pisahkan biaya tahunan terprediksi dari dana darurat.' },
      { id: 'b', label: 'Ambil Rp 12 jt dari dana darurat tiap tahun', detail: 'Gabungkan semua kas cadangan di satu pos.' },
      { id: 'c', label: 'Gunakan PayLater dan cicil tahun depan', detail: 'Tutup biaya tahunan dengan utang konsumtif.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Rp 12.000.000 ÷ 12 = Rp 1.000.000/bulan. Pengeluaran non-bulanan yang bisa diprediksi bukanlah kondisi darurat. Memisahkannya sebagai sinking fund menjaga dana darurat asli tetap utuh untuk risiko tak terduga seperti PHK atau biaya medis.',
  },
  {
    id: 'fin-drill-12-marginal-vs-effective-tax',
    title: 'Pajak Progresif PPh 21: Mitos Kenaikan Gaji Bikin Take-Home Pay Turun',
    category: 'opportunity_cost',
    difficulty: 'foundational',
    scenarioPrompt:
      'Dalam skema tarif progresif PPh 21 Indonesia, Penghasilan Kena Pajak (PKP) s.d. Rp 60 jt dikenakan 5%, dan lapisan di atas Rp 60 jt s.d. Rp 250 jt dikenakan 15%. Jika PKP Anda naik dari Rp 60 jt menjadi Rp 70 jt/tahun, apakah take-home pay tahunan Anda turun?',
    options: [
      { id: 'a', label: 'Tidak — penghasilan bersih naik Rp 8.500.000', detail: 'Hanya selisih Rp 10 jt yang dikenakan tarif 15%.' },
      { id: 'b', label: 'Ya — seluruh Rp 70 jt dikenakan tarif 15%', detail: 'Pindah lapisan membuat seluruh gaji dipotong lebih besar.' },
      { id: 'c', label: 'Sama persis karena pajak menyedot kenaikan', detail: 'Kenaikan gaji tidak menambah daya beli.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Pada tarif progresif PPh 21, Rp 60 jt pertama tetap dikenakan 5% (Rp 3.000.000). Hanya tambahan Rp 10 jt di atas Rp 60 jt yang dikenakan 15% (Rp 1.500.000). Total pajak naik dari Rp 3 jt ke Rp 4,5 jt, sehingga penghasilan bersih setelah pajak tetap naik Rp 10 jt - Rp 1,5 jt = +Rp 8.500.000.',
  },
] as const;
