// The question bank. One entry per question; add, edit or delete freely.
//
// type      "trivia"  : four options, `answer` must match one of them exactly
//           "kira"    : `answer` is a number, `unit` is shown after it
//           "suara"   : no right answer; use `options`, or `players: true` to
//                       let people vote for each other
//           "buta"    : like trivia, but people pick an answer before they
//                       see `text`, so make the options intriguing on their own
//           "taruhan" : like trivia, but players bet on `category` first
// fact      one short line shown at the reveal
// source    where the fact was checked, and the year of that source or data

export const QUESTIONS = [
  // ---------------------------------------------------------------- Trivia
  {
    id: "t-kalsel", type: "trivia", category: "Geografi",
    text: "Sekarang, apa ibu kota Provinsi Kalimantan Selatan?",
    options: ["Banjarmasin", "Banjarbaru", "Martapura", "Kotabaru"],
    answer: "Banjarbaru",
    fact: "Pindah dari Banjarmasin lewat UU Nomor 8 Tahun 2022.",
    source: { name: "UU No. 8 Tahun 2022, Pasal 4", year: 2022, url: "https://peraturan.go.id/files/uu8-2022bt.pdf" },
  },
  {
    id: "t-matano", type: "trivia", category: "Geografi",
    text: "Danau mana yang paling dalam di Indonesia?",
    options: ["Danau Toba", "Danau Matano", "Danau Poso", "Danau Singkarak"],
    answer: "Danau Matano",
    fact: "Dalamnya sekitar 590 meter, di Sulawesi Selatan. Toba sekitar 509 meter.",
    source: { name: "GoodStats", year: 2024, url: "https://data.goodstats.id/statistic/5-danau-terdalam-di-indonesia-qvCqV" },
  },
  {
    id: "t-emas", type: "trivia", category: "Olahraga",
    text: "Di Olimpiade mana Indonesia pertama kali dapat medali emas?",
    options: ["Seoul 1988", "Barcelona 1992", "Atlanta 1996", "Sydney 2000"],
    answer: "Barcelona 1992",
    fact: "Susy Susanti duluan, disusul Alan Budikusuma di hari yang sama.",
    source: { name: "CNN Indonesia", year: 2021, url: "https://www.cnnindonesia.com/olahraga/20210804210327-170-676541/sejarah-hari-ini-susy-dan-alan-rebut-emas-olimpiade" },
  },
  {
    id: "t-pinisi", type: "trivia", category: "Budaya",
    text: "Seni membuat kapal pinisi yang diakui UNESCO berasal dari provinsi mana?",
    options: ["Maluku", "Sulawesi Selatan", "Nusa Tenggara Timur", "Riau"],
    answer: "Sulawesi Selatan",
    fact: "Pusat pembuatannya ada di Tana Beru, Bira, dan Batu Licin.",
    source: { name: "UNESCO", year: 2017, url: "https://ich.unesco.org/en/RL/pinisi-art-of-boatbuilding-in-south-sulawesi-01197" },
  },
  {
    id: "t-batik", type: "trivia", category: "Budaya",
    text: "Tahun berapa batik Indonesia masuk daftar warisan budaya takbenda UNESCO?",
    options: ["2003", "2006", "2009", "2012"],
    answer: "2009",
    fact: "Diputuskan di sidang komite UNESCO di Abu Dhabi.",
    source: { name: "UNESCO", year: 2009, url: "https://ich.unesco.org/en/decisions/4.com/13.44" },
  },
  {
    id: "t-saturnus", type: "trivia", category: "Antariksa",
    text: "Planet mana yang punya bulan paling banyak?",
    options: ["Jupiter", "Saturnus", "Uranus", "Neptunus"],
    answer: "Saturnus",
    fact: "Per Desember 2026 tercatat 293 bulan. Jupiter di posisi kedua dengan 115.",
    source: { name: "SciQuest, mengutip NASA dan JPL", year: 2026, url: "https://sciquest.org/how-many-moons-does-saturn-have" },
  },
  {
    id: "t-palapa", type: "trivia", category: "Teknologi",
    text: "Tahun berapa Palapa A1, satelit pertama Indonesia, diluncurkan?",
    options: ["1966", "1971", "1976", "1983"],
    answer: "1976",
    fact: "Berangkat naik roket Delta dari Florida, Amerika Serikat.",
    source: { name: "detikNews", year: 2023, url: "https://news.detik.com/berita/d-6805745/sejarah-hari-satelit-palapa-9-juli-peluncuran-satelit-pertama-indonesia" },
  },
  {
    id: "t-biola", type: "trivia", category: "Sejarah",
    text: "Di Kongres Pemuda II, W.R. Supratman memainkan Indonesia Raya pakai alat musik apa?",
    options: ["Piano", "Gitar", "Biola", "Akordeon"],
    answer: "Biola",
    fact: "Cuma instrumennya. Panitia waswas karena liriknya banyak menyebut \"merdeka\".",
    source: { name: "Tirto", year: 2023, url: "https://tirto.id/peran-wr-supratman-dalam-sumpah-pemuda-gQ1z" },
  },
  {
    id: "t-wolfram", type: "trivia", category: "Sains",
    text: "Di tabel periodik, unsur apa yang simbolnya W?",
    options: ["Tungsten", "Seng", "Vanadium", "Timah"],
    answer: "Tungsten",
    fact: "W diambil dari nama lamanya, wolfram.",
    source: { name: "Royal Society of Chemistry", year: 2026, url: "https://periodic-table.rsc.org/element/74/tungsten" },
  },
  {
    id: "t-buru", type: "trivia", category: "Buku",
    text: "Apa buku kedua di Tetralogi Buru karya Pramoedya Ananta Toer?",
    options: ["Bumi Manusia", "Anak Semua Bangsa", "Jejak Langkah", "Rumah Kaca"],
    answer: "Anak Semua Bangsa",
    fact: "Urutannya: Bumi Manusia, Anak Semua Bangsa, Jejak Langkah, Rumah Kaca.",
    source: { name: "Gramedia", year: 2025, url: "https://www.gramedia.com/blog/tetralogi-buru-pramoedya-ananta-toer/" },
  },

  // ------------------------------------------------------------- Kira-kira
  {
    id: "k-pulau", type: "kira", category: "Geografi",
    text: "Ada berapa pulau di Indonesia?",
    context: "Pulau yang punya nama dan koordinat, data resmi tahun 2024.",
    answer: 17380, unit: "pulau",
    fact: "Bertambah 6 dari tahun 2023. Pulau reklamasi tidak dihitung.",
    source: { name: "Badan Informasi Geospasial", year: 2024, url: "https://www.big.go.id/uploads/downloads/Dokumen/Rilis_Jumlah_Pulau.pdf" },
  },
  {
    id: "k-suramadu", type: "kira", category: "Transportasi",
    text: "Berapa meter panjang Jembatan Suramadu?",
    context: "Panjang total jembatan antara Surabaya dan Madura.",
    answer: 5438, unit: "meter",
    fact: "Diresmikan 10 Juni 2009.",
    source: { name: "ANTARA", year: 2025, url: "https://www.antaranews.com/berita/4761993/menelusuri-sejarah-jembatan-suramadu" },
  },
  {
    id: "k-borobudur", type: "kira", category: "Sejarah",
    text: "Berapa jumlah arca Buddha di Candi Borobudur waktu masih lengkap?",
    context: "Hitung arca di relung dan di dalam stupa, sebelum ada yang hilang.",
    answer: 504, unit: "arca",
    fact: "432 di relung dan 72 di dalam stupa. Sekarang 43 sudah hilang.",
    source: { name: "Wikipedia, Borobudur", year: 2026, url: "https://en.wikipedia.org/wiki/Borobudur" },
  },
  {
    id: "k-kerinci", type: "kira", category: "Geografi",
    text: "Berapa meter tinggi Gunung Kerinci?",
    context: "Diukur dari permukaan laut. Ini gunung api tertinggi di Indonesia.",
    answer: 3805, unit: "meter",
    fact: "Puncaknya di perbatasan Jambi dan Sumatera Barat.",
    source: { name: "Wikipedia, Mount Kerinci", year: 2026, url: "https://en.wikipedia.org/wiki/Mount_Kerinci" },
  },

  // ------------------------------------------------------- Suara Terbanyak
  {
    id: "s-telat", type: "suara", category: "Kita-kita",
    text: "Siapa yang paling mungkin telat ke acaranya sendiri?",
    players: true,
  },
  {
    id: "s-chat", type: "suara", category: "Kita-kita",
    text: "Siapa yang baca chat sekarang, balasnya minggu depan?",
    players: true,
  },
  {
    id: "s-otw", type: "suara", category: "Kebiasaan",
    text: "Kalau teman bilang \"OTW\", sebenarnya dia lagi apa?",
    options: ["Baru bangun", "Masih mandi", "Cari kunci motor", "Beneran di jalan"],
  },
  {
    id: "s-kondangan", type: "suara", category: "Kebiasaan",
    text: "Apa yang pertama kali dicari waktu kondangan?",
    options: ["Tempat duduk", "Makanan", "Pengantinnya", "Teman yang kenal"],
  },

  // ------------------------------------------------------------ Tebak Buta
  {
    id: "g-gurita", type: "buta", category: "Hewan",
    text: "Gurita punya berapa jantung?",
    options: ["1", "2", "3", "9"],
    answer: "3",
    fact: "Dua untuk insang, satu untuk seluruh badan.",
    source: { name: "Smithsonian Magazine", year: 2024, url: "https://www.smithsonianmag.com/science-nature/ten-wild-facts-about-octopuses-they-have-three-hearts-big-brains-and-blue-blood-7625828/" },
  },
  {
    id: "g-rawon", type: "buta", category: "Makanan",
    text: "Makanan mana yang kuahnya hitam karena kluwek?",
    options: ["Soto", "Gudeg", "Rawon", "Opor"],
    answer: "Rawon",
    fact: "Kluwek adalah biji pohon kepayang.",
    source: { name: "detikJatim", year: 2025, url: "https://www.detik.com/jatim/kuliner/d-8280237/rawon-surabaya-kuliner-ikonik-jawa-timur-yang-bertahan-sejak-abad-kuno" },
  },
  {
    id: "g-pemilu", type: "buta", category: "Sejarah",
    text: "Tahun berapa pemilu pertama di Indonesia?",
    options: ["1945", "1950", "1955", "1971"],
    answer: "1955",
    fact: "Dua tahap: DPR pada 29 September, Konstituante pada 15 Desember.",
    source: { name: "ANTARA, dari arsip ANRI", year: 2024, url: "https://www.antaranews.com/berita/3963720/anri-kisahkan-pemilu-pertama-tahun-1955-berdasarkan-dokumentasi-arsip" },
  },
  {
    id: "g-kaa", type: "buta", category: "Sejarah",
    text: "Di kota mana Konferensi Asia Afrika 1955 digelar?",
    options: ["Jakarta", "Bandung", "Yogyakarta", "Surabaya"],
    answer: "Bandung",
    fact: "Tempatnya di Gedung Merdeka.",
    source: { name: "ANTARA", year: 2024, url: "https://jabar.antaranews.com/berita/509922/spektrum-gedung-merdeka-saksi-kebangkitan-kemerdekaan-bangsa-asia-afrika?page=all" },
  },

  // --------------------------------------------------------------- Taruhan
  {
    id: "b-sayuti", type: "taruhan", category: "Sejarah",
    text: "Siapa yang mengetik naskah Proklamasi?",
    options: ["Sayuti Melik", "Sukarni", "Ahmad Soebardjo", "B.M. Diah"],
    answer: "Sayuti Melik",
    fact: "Naskah tulisan tangannya dibuat Soekarno, dibantu Hatta.",
    source: { name: "detikEdu", year: 2021, url: "https://www.detik.com/edu/detikpedia/d-5684623/teks-proklamasi-sejarah-isi-dan-perubahannya" },
  },
  {
    id: "b-venus", type: "taruhan", category: "Antariksa",
    text: "Planet mana yang permukaannya paling panas?",
    options: ["Merkurius", "Venus", "Mars", "Jupiter"],
    answer: "Venus",
    fact: "Sekitar 467 derajat Celsius, lebih panas dari Merkurius yang lebih dekat ke Matahari.",
    source: { name: "NASA", year: 2026, url: "https://science.nasa.gov/venus/venus-facts/" },
  },
];

// The optional demo before a real game. These are always asked in this order,
// one per round type, and never appear in a real game. `final: true` shows how
// Kartu Dobel works.
export const DEMO_QUESTIONS = [
  {
    id: "d-yen", type: "trivia", category: "Umum",
    text: "Apa nama mata uang Jepang?",
    options: ["Won", "Yen", "Yuan", "Baht"],
    answer: "Yen",
    fact: "Dipakai resmi sejak 1871.",
    source: { name: "Wikipedia, Japanese yen", year: 2026, url: "https://en.wikipedia.org/wiki/Japanese_yen" },
  },
  {
    id: "d-piano", type: "kira", category: "Musik",
    text: "Ada berapa tuts di piano standar?",
    context: "Tuts putih dan hitam dihitung semua.",
    answer: 88, unit: "tuts",
    fact: "52 putih dan 36 hitam.",
    source: { name: "Classic FM", year: 2026, url: "https://classicfm.com/discover-music/instruments/piano/why-pianos-have-88-keys/" },
  },
  {
    id: "d-mi", type: "suara", category: "Kebiasaan",
    text: "Kapan mi instan rasanya paling enak?",
    options: ["Tengah malam", "Pas hujan", "Akhir bulan", "Habis berenang"],
  },
  {
    id: "d-sapi", type: "buta", category: "Hewan",
    text: "Hewan mana yang lambungnya punya empat ruang?",
    options: ["Kucing", "Ayam", "Sapi", "Kuda"],
    answer: "Sapi",
    fact: "Namanya rumen, retikulum, omasum, dan abomasum.",
    source: { name: "University of Minnesota Extension", year: 2021, url: "https://extension.umn.edu/dairy-nutrition/ruminant-digestive-system" },
  },
  {
    id: "d-merkurius", type: "taruhan", category: "Antariksa",
    text: "Planet mana yang paling dekat dengan Matahari?",
    options: ["Venus", "Merkurius", "Mars", "Bumi"],
    answer: "Merkurius",
    fact: "Merkurius juga planet terkecil di tata surya.",
    source: { name: "NASA", year: 2026, url: "https://science.nasa.gov/mercury/" },
  },
  {
    id: "d-asia", type: "trivia", category: "Geografi", final: true,
    text: "Benua mana yang paling luas?",
    options: ["Afrika", "Asia", "Amerika Utara", "Eropa"],
    answer: "Asia",
    fact: "Urutan berikutnya: Afrika, lalu Amerika Utara.",
    source: { name: "National Geographic", year: 2026, url: "https://education.nationalgeographic.org/resource/Continent/" },
  },
];
