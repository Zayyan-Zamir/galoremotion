# Kumpulan Prompt Animasi 8 Detik (25 Gaya Default GaloreMotion)

Setiap prompt di bawah dirancang khusus agar menghasilkan animasi **HTML5 Canvas 2D (`1080×1920`, rasio 9:16, durasi 8 detik looping)** dengan teknik material asli tiap gaya—bukan template kartu teks datar.

> **Cara Pakai:**
> 1. Copy salah satu blok prompt di bawah dan tempel ke AI favoritmu (Claude / Gemini).
> 2. Hasilnya berupa 1 file `.html` (`window.drawFrame(t)`, `window.END = 8`, `window.ready = Promise.resolve()`, deterministic PRNG tanpa `Math.random()`) atau `.json`.
> 3. Kirim hasilnya ke chat biar langsung gw pasang ke preview masing-masing gaya!

---

## Kontrak Teknis Umum (Berlaku untuk Semua 25 Gaya)
- Kanvas `<canvas id="c" width="1080" height="1920">` responsif 9:16 di tengah layar.
- Fungsi murni `window.drawFrame(t)` (`t` dalam detik `0..8`), tanpa menyimpan state mutasi antar frame; gunakan PRNG deterministik (`hash`/`mulberry32`), **DILARANG** `Math.random()`.
- Wajib set `window.drawFrame = drawFrame`, `window.END = 8`, `window.ready = Promise.resolve()`, dan autoplay loop via `requestAnimationFrame`.
- **Karakter Faceless:** Jika ada karakter manusia/tokoh di adegan, kepalanya wajib mulus tanpa mata, alis, hidung, maupun mulut (emosi lewat pose, gerak kepala, dan tangan), menyatu 100% dengan material gaya tersebut.
- **Anti-Template:** Dilarang menumpuk panel/kartu teks presentasi biasa kecuali gayanya memang menuntut UI spesifik (seperti `UI Website` / `Editorial` / `Dokumenter`). Frame 0 harus sudah bergerak dan fokus jelas.

---

## 1. Sobekan Kertas (`id: sobekan`)
**Tema:** *Kucing Kertas Mencari Bintang Jatuh di Kamar Malam*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping pada 10fps stop-motion: Math.floor(t * 10) / 10) dengan gaya Washi Paper Collage (Sobekan Kertas).

Aturan Gaya & Material:
- Latar dan seluruh objek dibuat dari kertas washi berserat dengan tepi sobek tidak rata (jagged torn edges) dan pinggiran serat putih tipis serta drop shadow kertas lembut.
- Palet warna wajib: kertas krem hangat (#F3EBD8), permukaan krem cerah (#FBF6E9), tinta arang (#2B2A2E), terakota oranye (#E07A3F), biru malam indigo (#2D4468 & #26365A), dan emas kertas (#F2B04E).
- Tambahkan tekstur serat kertas washi dan garis lipatan kertas (paper fold crease) pada bukit, awan, maupun rumah.

Alur 8 Detik (Loop):
- 0.0-2.5s: Di dalam kamar kertas dengan jendela menghadap langit malam indigo (#26365A), kucing kertas lipat oranye (#E07A3F) duduk di ambang jendela menatap bintang-bintang kertas yang berkedip lembut.
- 2.5-3.8s: Sebuah bintang kertas emas berekor pita sobek meluncur jatuh di luar jendela; kucing kertas meloncat kaget dari kursi sambil mengayunkan ekor kertasnya.
- 3.8-6.2s: Kucing kertas membuka jendela lipat dan meraih bintang jatuh dengan jaring kertas, lalu bintang emas meledak jadi konfeti kertas lipat warna-warni yang melayang di seluruh ruangan.
- 6.2-8.0s: Kucing kertas mendarat puas memeluk bintang emas kecil di bantal washi saat konfeti perlahan turun dan jendela kembali tenang untuk loop mulus ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 2. Modern 3D Clean (`id: modern3d`)
**Tema:** *Roket Ide & Tabungan Koin Meluncur ke Awan Pastel*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping 60fps mulus) dengan gaya Modern 3D Clean Soft Render.

Aturan Gaya & Material:
- Gunakan gradien 3D lembut (radial/linear shading) dengan specular highlight putih mengilap dan soft studio drop shadow untuk mensimulasikan objek clay/plastik matte-satin 3D tanpa garis outline hitam sama sekali.
- Palet warna wajib: latar biru langit pastel (#EEF4FF -> #DBEAFE), putih bersih (#FFFFFF), biru cobalt (#2563EB), hijau mint (#10B981), aksen kuning lembut (#FBBF24), dan teks/bayangan navy gelap (#0F172A).
- Tambahkan bola-bola geometri 3D dan kapsul pastel melayang di latar dengan parallax halus.

Alur 8 Detik (Loop):
- 0.0-2.5s: Di landasan peluncuran awan 3D pastel, roket biru-putih mengilap (#2563EB & #FFFFFF) bergetar ringan mengisi energi; di sampingnya angka metrik mengambang berputar naik lembut.
- 2.5-3.6s: Hitung mundur selesai—asap bola-bola 3D putih mengembang di bawah roket, dan roket melesat vertikal menembus lapisan awan pastel dengan efek squash-stretch halus.
- 3.6-6.2s: Saat roket menanjak di angkasa siang-senja pastel, koin-koin 3D emas & permata hijau mint (#10B981) berputar menyembur di sekitarnya mengikuti lintasan lengkung.
- 6.2-8.0s: Roket kembali turun mendarat empuk di landasan awan yang membal lembut sementara kabut awan kembali tenang siap loop ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 3. Pop Art Sunburst (`id: popart`)
**Tema:** *Secangkir Espresso Pagi Bikin Energi Meledak!*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping pada 24fps snappy) dengan gaya Pop Art Sunburst Komik Klasik.

Aturan Gaya & Material:
- Latar belakang sinar sunburst radial yang berputar perlahan dengan warna kuning cerah (#FFF3D1, #FACC15), merah berani (#EF4444), putih (#FFFFFF), dan outline hitam tebal (#111827, 6-8px) serta hard drop shadow tanpa blur.
- Gunakan pola titik Ben-Day halftone dots di sudut bayangan dan ledakan balon kata komik bergerigi.

Alur 8 Detik (Loop):
- 0.0-2.5s: Cangkir kopi Pop Art bergaris tebal tampak mengantuk bergetar pelan di tengah bingkai komik, uap membentuk tanda tanya "?" sambil sinar sunburst berputar lambat.
- 2.5-3.4s: Tiba-tiba biji kopi raksasa jatuh menghantam cangkir—efek impact frame berganti warna kontras sekilas lalu muncul ledakan starburst merah-kuning!
- 3.4-6.2s: Cangkir memantul energik (bounce berirama), balon komik bergerigi berteriak "POW!" & "FRESH!", petir-petir kuning (#FACC15) dan percikan kopi Pop Art bertebaran memenuhi layar.
- 6.2-8.0s: Semua percikan kembali masuk, cangkir mendarat gagah di meja komik bergaris halftone dengan kilau bintang Pop Art siap loop ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 4. Scribble 3D (`id: scribble3d`)
**Tema:** *Dari Coretan Pensil Jadi Kota Miniatur Mengapung*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping pada 12fps dengan efek line-boil spidol) dengan gaya Scribble 3D Hand-Drawn Sketchbook.

Aturan Gaya & Material:
- Latar kertas gambar krem bertekstur (#F6F1E7 -> #EDE4D3) dengan arsiran spidol/pena kasar (cross-hatching & multi-pass sketchy lines) berwarna tinta gelap (#1F1A17), oranye spidol (#FF6A13), dan biru pulpen (#2563EB).
- Efek khas wajib: setiap garis gambar digambar ulang 2-3 kali tipis-tipis dengan getaran line-boil deterministik tiap frame 12fps agar tampak hidup digambar tangan.

Alur 8 Detik (Loop):
- 0.0-2.4s: Sebuah ujung pensil/spidol sketsa meluncur cepat menggambar garis wireframe 3D rumah, pohon, dan jembatan di atas bidang kertas krem.
- 2.4-3.6s: Bidang sketsa terangkat dalam perspektif 3D! Bangunan datar tiba-tiba memanjang naik ke atas dengan garis arsir oranye (#FF6A13) mengisi bayangannya.
- 3.6-6.2s: Kota kertas 3D melayang berputar pelan; pesawat kertas sketsa berjejak garis putus-putus biru (#2563EB) mengitari menara sementara coretan awan & matahari bergerak gembira.
- 6.2-8.0s: Kamera menarik mundur halus, elemen terlipat kembali rata menjadi sketsa bersih di atas kertas untuk loop mulus ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 5. Paper Cutout (`id: papercut`)
**Tema:** *Perahu Kertas Menuju Mercusuar di Terowongan Kertas*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping 30fps mulus) dengan gaya Multi-Layer Paper Cutout Diorama.

Aturan Gaya & Material:
- Susun minimal 6 lapisan kertas gunting bertingkat dari belakang ke depan: langit persik hangat (#FFF5EB), matahari gunting oranye (#E85D2A), bukit berlapis teal (#0F9D8A), ombak bertumpuk, hingga bingkai kertas foreground.
- Setiap lapisan kertas wajib punya bayangan drop shadow realistis agar kedalaman diorama 3D kertas terasa tebal dan taktil, tanpa garis stroke kartun hitam.

Alur 8 Detik (Loop):
- 0.0-2.6s: Dari balik bingkai gua kertas, perahu origami putih (#FFFFFF) berlayar tenang di atas 3 lapis ombak kertas teal yang bergerak bersilangan ritmis.
- 2.6-3.8s: Ombak kertas tengah terangkat tinggi mendorong perahu berselancar naik sambil camar-camar kertas ikut terbang melintasi matahari oranye besar (#E85D2A).
- 3.8-6.4s: Mercusuar kertas di lapisan tebing menyalakan sorot cahaya kertas transparan hangat berputar, menerangi laut kertas beriak dan bunga teratai gunting di tepian.
- 6.4-8.0s: Perahu berlayar mulus keluar ke kanan saat gelombang kembali ke posisi awal untuk loop tanpa putus ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 6. Blueprint (`id: blueprint`)
**Tema:** *Kalibrasi Cetak Biru Drone Pengantar Paket Masa Depan*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya Technical Engineering Blueprint.

Aturan Gaya & Material:
- Latar cetak biru teknik klasik (#0F2A4D & #163A68) dengan grid milimeter tipis (#9EC2EA transparan) dan bingkai kop gambar teknik di tepi kanvas.
- Semua objek digambar dengan garis teknik presisi warna putih kapur biru (#F0F7FF), biru cyan (#38BDF8), garis dimensi panah putus-putus, penanda sudut 90°, serta sorotan revisi kuning amber (#FBBF24).

Alur 8 Detik (Loop):
- 0.0-2.5s: Garis sumbu & lingkaran konstruksi ter-trace menyusun skema tampak atas dan samping sebuah drone mekanis lengkap dengan angka ukuran ("420mm", "12V").
- 2.5-3.6s: Pemeriksaan komponen menyala kuning (#FBBF24); empat baling-baling mulai berputar cepat meninggalkan jejak busur lingkaran putus-putus cyan (#38BDF8).
- 3.6-6.2s: Skema drone bergeser ke proyeksi isometrik cetak biru, terangkat naik di atas grid perspektif sambil menampilkan grafik daya angkat & vektor angin yang berdenyut presisi.
- 6.2-8.0s: Drone turun kembali ke posisi skema 2D, stempel teknis "APPROVED" berkedip singkat lalu garis meredup kembali ke awal loop.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 7. UI Website (`id: uiweb`)
**Tema:** *Peluncuran Fitur Baru: Dari Loading 0% ke 100% Live!*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping dengan micro-interaction snappy) dengan gaya Modern UI Website & Product Showcase.

Aturan Gaya & Material:
- Latar terang bersih (#F4F6FA) berpola titik grid halus, berisi jendela browser & kartu UI putih (#FFFFFF) bersudut membulat rapi, border tipis crisp, dan bayangan elevasi lembut (#0F172A transparan).
- Palet aksen: oranye tombol CTA (#FF6A13), biru sky (#0EA5E9), hijau sukses (#10B981), dan teks slate (#0F172A & #64748B).

Alur 8 Detik (Loop):
- 0.0-2.5s: Di dalam mockup browser mobile bersih, kursor panah bergerak mulus mengklik tombol "Deploy App" berwarna oranye (#FF6A13) yang memantul saat ditekan.
- 2.5-3.8s: Kartu progress UI meluas, progress bar biru (#0EA5E9) dan grafik sparkline bergerak naik mulus dari 15% menuju 100% disertai ripple klik animatif.
- 3.8-6.2s: Status berubah hijau (#10B981) dengan ikon centang membesar, toast notifikasi "LIVE NOW!" muncul di atas, sementara kartu-kartu analitik kecil (Users +240%, Uptime 99.9%) menyebar rapi di sekelilingnya.
- 6.2-8.0s: Kursor mereset posisi, kartu kembali mengecil rapi ke layar awal browser untuk loop mulus ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 8. Futuristik (`id: futuristik`)
**Tema:** *Pembukaan Gerbang Energi AI Core di Ruang Orbit*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya Sci-Fi HUD & Cyber Core.

Aturan Gaya & Material:
- Latar gelap luar angkasa (#090D16 & #111827) dengan garis scan HUD bergerak vertikal, reticle sudut layar, dan cincin konsentris bercahaya cyan neon (#22D3EE) serta aksen oranye plasma (#FF6A13) dengan additive bloom lembut.
- Gunakan angka/label teknis tajam tipis (#F8FAFC & #94A3B8) dan partikel energi mengorbit.

Alur 8 Detik (Loop):
- 0.0-2.5s: Tiga cincin giroskop cyan HUD berputar dalam kecepatan berbeda mengelilingi inti bola energi redup yang berdenyut di tengah kanvas; garis radar memindai ruang di sekitar inti.
- 2.5-3.6s: Cincin sejajar terkunci (target lock!) dengan kilatan oranye plasma (#FF6A13); bilah energi dari empat sudut tersedot masuk memicu gelombang kejut hologram melingkar.
- 3.6-6.2s: Inti energi mekar menjadi struktur polihedron hologram 3D berputar terang, garis data orbit menyala, dan gelombang spektrum audio/sinyal bergetar di bagian bawah HUD.
- 6.2-8.0s: Gelombang energi mereda stabil kembali ke mode standby giroskop untuk menyambung mulus ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 9. Retro 80-an (`id: retro`)
**Tema:** *Melaju ke Masa Depan di Atas Jalan Grid Synthwave 1984*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping mulus) dengan gaya Retro Synthwave 80s.

Aturan Gaya & Material:
- Langit malam ungu tua (#1F122B -> #2E1A42), matahari raksasa bergradasi oranye-magenta (#FF7A2F -> #F43F5E) terpotong celah garis horizontal di cakrawala, serta jalan grid perspektif neon yang bergerak terus ke arah kamera.
- Tambahkan siluet pegunungan gelap bergaris tepi magenta, bintang berkedip, dan garis scanline CRT tipis di seluruh layar.

Alur 8 Detik (Loop):
- 0.0-2.6s: Kamera meluncur mulus di jalan grid neon menuju matahari synthwave; mobil sport siluet 80-an berwarna ungu-magenta tampak dari belakang dengan dua lampu rem merah menyala panjang.
- 2.6-3.7s: Mobil menyalakan turbo—dua jejak api cyan-oranye memanjang dari knalpot, kecepatan garis grid meningkat 2x lipat dan kilau bintang bergerak ke samping (warp).
- 3.7-6.3s: Kaset pita retro dan ikon equaliser bar oranye (#FF7A2F) melayang muncul di sisi langit seiring dentuman bass visual pada cincin matahari berdenyut.
- 6.3-8.0s: Kecepatan turbo turun kembali mulus ke kecepatan jelajah awal dengan posisi grid tepat berulang untuk loop tak terlihat di detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 10. Garis Satu (`id: oneline`)
**Tema:** *Satu Tarikan Garis: Dari Biji Kopi Jadi Burung Terbang*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya Continuous One-Line Art Minimalis.

Aturan Gaya & Material:
- Latar kertas putih gading tenang (#FAF8F4) dengan aksen noda bentuk organik hangat lembut di belakang subjek (#D97706 transparan).
- SELURUH gambar utama dibentuk oleh SATU garis tinta hitam kontinu (#1C1917, lineCap round) yang mengalir tanpa pernah terputus ujungnya—dari cangkir hingga awan hingga burung.

Alur 8 Detik (Loop):
- 0.0-2.5s: Satu ujung garis mulai tergambar melingkar lembut membentuk sebiji kopi di tengah kertas, lalu garis mengalir naik membentuk profil cangkir kopi hangat dan kepulan uap melingkar.
- 2.5-3.8s: Garis uap memanjang mengalir menyatu menjadi garis wajah/tangan minimalis (faceless, siluet profil mulus tanpa detail mata) yang memegang cangkir tersebut.
- 3.8-6.4s: Ujung garis bagian atas terus meliuk bermorfosis menjadi sayap dan tubuh seekor burung yang mengepak perlahan ke langit saat aksen bulatan kuning amber (#D97706) bergeser halus di latar.
- 6.4-8.0s: Garis burung melengkung turun menyambung balik ke titik dasar biji kopi pertama dan perlahan terhapus/menggulung balik bersih untuk loop mulus.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 11. Neo Brutal (`id: neobrutal`)
**Tema:** *Flash Sale Jam Tangan Keren — Stok Tinggal 3!*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping snappy) dengan gaya Neo-Brutalist Graphic Poster.

Aturan Gaya & Material:
- Latar kertas putih tulang (#FFFDF5) dengan grid hitam tegas tipis, kotak/pil warna solid terang (putih #FFFFFF, kuning elektrik #FACC15, merah tegas #FF3B30), border hitam sangat tebal (#111111, 6-10px), dan bayangan kotak solid tanpa blur bergeser kanan-bawah (+10px, +10px).
- Dilarang gradien lembut atau glow blur; semua elemen tajam, geometris, dan energik.

Alur 8 Detik (Loop):
- 0.0-2.5s: Tiga balok grafis brutalist bertumpuk jatuh bergantian membanting layar dengan pantulan pegas kaku; di blok kuning tengah muncul ilustrasi jam tangan grafis berdetak cepat.
- 2.5-3.5s: Blok merah (#FF3B30) meluncur menabrak dari sisi kiri menempelkan stiker bintang tajam bertuliskan "-50%" yang berputar kaku langkah per langkah.
- 3.5-6.2s: Panah grafis hitam raksasa memantul menunjuk ikon petir dan kotak status bar naik cepat dengan tulisan blok "LIMITED!" sambil garis marquee diagonal berjalan di atas dan bawah bingkai.
- 6.2-8.0s: Kartu meluncur keluar rapi ke sisi kanan-bawah membuka jalan bagi tumpukan baru agar loop tersambung rapat.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 12. Glass Aurora (`id: glassdark`)
**Tema:** *Meditasi Cahaya: Bola Kristal Mengalirkan Gelombang Aurora*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping 60fps lembut) dengan gaya Dark Frosted Glassmorphism & Aurora.

Aturan Gaya & Material:
- Latar malam pekat (#090B16) diterangi 3 gumpalan cahaya aurora ungu (#8B5CF6) dan cyan (#06B6D4) yang mengalir lambat seperti tirai cahaya.
- Di depan aurora melayang panel-panel kaca buram gelap (#141B30 semi-transparan), highlight kilau kaca diagonal, dan border tipis bercahaya (1px white/cyan gradient border).

Alur 8 Detik (Loop):
- 0.0-2.6s: Dua panel kaca melayang miring dengan kedalaman 3D halus; di belakangnya pita aurora ungu dan cyan melengkung pelan sambil partikel debu cahaya naik perlahan.
- 2.6-3.8s: Bola kaca kristal di panel utama bersinar lebih terang, memancarkan cincin gelombang suara halus yang menyentuh tepi panel kaca sehingga bingkainya berkilau.
- 3.8-6.3s: Tiga kartu kecil meluncur keluar dari balik kartu utama menampilkan ikon gelombang ketenangan, fase bulan kaca, dan persentase fokus naik lembut menjadi 100% dengan pantulan kilau diagonal.
- 6.3-8.0s: Kartu kecil menyatu kembali ke balik kaca utama saat tirai aurora menyelesaikan satu siklus gelombang penuh menuju detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 13. Papan Tulis (`id: chalkboard`)
**Tema:** *Pelajaran Tata Surya Hidup di Papan Tulis Kelas*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya Classroom Chalkboard Sketch.

Aturan Gaya & Material:
- Latar papan tulis hijau kelas gelap (#163026 & #1E3F32) lengkap dengan bekas hapus kapur tipis berawan, partikel debu kapur, dan bingkai kayu/garis kapur putus-putus di tepi layar.
- Semua gambar menggunakan goresan kapur bertekstur kasar (chalk grain strokes) warna putih kapur (#F6F5EC), kuning kapur (#FDE047), dan merah muda pastel (#FCA5A5).

Alur 8 Detik (Loop):
- 0.0-2.5s: Tangan/kapur tak terlihat menggambar matahari tersenyum minimalis (tanpa wajah manusia; matahari bergaya simbol klasik atau orb bercahaya kuning kapur #FDE047) dan lintasan elips orbit putih putus-putus di tengah papan.
- 2.5-3.6s: Planet Bumi dan Saturnus bercincin tergambar muncul di jalur orbit dengan arsiran kapur diagonal (#FCA5A5 & #B7CFC2) serta kepulan debu kapur kecil tiap garis selesai ditarik.
- 3.6-6.2s: Planet-planet mulai benar-benar mengorbit mengelilingi matahari di papan tulis, roket kapur kecil meluncur antar planet meninggalkan jejak titik kapur putih.
- 6.2-8.0s: Spons penghapus menyapu lembut menyisakan bekas hapus kapur berdebu, mempersiapkan papan kembali bersih untuk awal loop detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 14. Komik Pop (`id: mangapop`)
**Tema:** *Lompatan Atap Kota di Halaman Komik Aksi*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping dinamis) dengan gaya Komik Pop / Colored Manga Action.

Aturan Gaya & Material:
- Latar kuning komik cerah (#FEF08A) dibagi menjadi beberapa panel bingkai miring tebal (#18181B) dengan latar putih bersih (#FFFFFF) di dalam panel, titik halftone magenta (#EC4899) & biru (#2563EB), dan garis aksi kecepatan (manga speedlines) tajam.

Alur 8 Detik (Loop):
- 0.0-2.4s: Panel atas menyala—siluet pelari bertudung (faceless) bersiap menjejak atap gedung bertitik halftone biru (#2563EB) sambil panel kiri membesar memperlihatkan pijakan sepatu memampat penuh tenaga.
- 2.4-3.4s: Garis panel tengah pecah meledak! Speedlines magenta (#EC4899) memancar dari tengah saat tokoh melompat melampaui batas panel komik melayang tinggi di atas kota.
- 3.4-6.2s: Tokoh membalik badan akrobatik di udara melewati balon ledakan efek suara "WHOOSH!", kilatan bintang aksi bersinar di sekeliling bingkai sementara bayangan halftone melintas di bawah.
- 6.2-8.0s: Tokoh mendarat mulus di atap seberang pada panel bawah dengan kepulan debu komik bulat-bulat sebelum panel menutup ke kuning untuk loop ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 15. Koran Editorial (`id: editorial`)
**Tema:** *Edisi Khusus Minggu: Bagaimana Kota Menyaring Udara Bersih*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya Classic Print Magazine & Newspaper Editorial.

Aturan Gaya & Material:
- Latar kertas cetak koran klasik (#F4EFE6 & #FCF9F2) bertekstur serat cetak tipis, garis aturan kolom hitam/abu (#1C1917 & #78716C), header tipografi serif tegas "EDISI KHUSUS", serta aksen tinta merah editorial (#B91C1C) dan biru tinta (#1E3A8A).
- Gunakan ilustrasi gaya ukiran tinta garis tipis (ink cross-hatch / engraving) di dalam bingkai artikel dan grafik data cetak.

Alur 8 Detik (Loop):
- 0.0-2.5s: Halaman koran terbuka dengan masthead dan kolom garis tipis; gambar pohon kota berarsir tinta terungkap di kolom kiri sambil garis pemisah ganda tersusun rapi.
- 2.5-3.8s: Grafik garis merah editorial (#B91C1C) di kolom kanan menggambar kurva kenaikan kualitas udara, sementara angka "2026" dan kotak sorotan biru (#1E3A8A) terisi rapi.
- 3.8-6.2s: Guntingan artikel kecil menonjol maju dengan bayangan kertas tipis; daun-daun ilustrasi tinta beterbangan keluar melintasi batas kolom editorial sambil stempel merah bundar mengetuk sudut halaman.
- 6.2-8.0s: Halaman koran bergeser terlipat rapi kembali menutup menuju posisi tampilan edisi awal detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 16. Cat Air Lembut (`id: watercolor`)
**Tema:** *Bunga Teratai dan Ikan Koi di Kolam Cat Air Pagi*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping lembut) dengan gaya Soft Transparent Watercolor Wash.

Aturan Gaya & Material:
- Latar kertas cat air berbutir (#FBF8F1) dengan sapuan warna transparan berlapis yang memudar lembut di tepian (wet-on-wet bloom): hijau toska lembut (#0D9488), merah muda sakura (#F472B6), emas hangat, dan bintik percikan pigmen cat air halus.
- Hindari garis outline hitam keras; bentuk tercipta dari tumpukan sapuan kuas transparan dengan tepi sedikit gelap (pigment pooling).

Alur 8 Detik (Loop):
- 0.0-2.6s: Tetesan cat air toska jatuh ke tengah kertas putih hangat dan melebar pelan membentuk riak kolam transparan yang memantulkan cahaya pagi.
- 2.6-3.8s: Dua ikan koi oranye-merah muda lembut (#F472B6 & koral) berenang melingkar mulus di bawah permukaan kolam meninggalkan riak lingkaran cat air transparan.
- 3.8-6.4s: Kuncup bunga teratai cat air di tengah kolam mekar perlahan kelopak demi kelopak sementara percikan bintik warna emas dan pink melayang naik bagai kunang-kunang cat air.
- 6.4-8.0s: Warna senja menyapu lembut tepi kanvas saat ikan menyelam tenang ke pusaran awal untuk loop mulus ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 17. Pixel RPG 16-Bit (`id: pixelrpg`)
**Tema:** *Kesatria Mini Membuka Peti Harta Level-Up (+999 XP)*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping pada 12fps dengan imageSmoothingEnabled = false di kanvas logis 180x320 lalu scale ke 1080x1920) dengan gaya Retro 16-Bit Fantasy RPG.

Aturan Gaya & Material:
- Kanvas logis 180x320 tanpa anti-aliasing agar setiap piksel kotak terlihat tajam.
- Palet RPG klasik: lantai/dinding dungeon ungu gelap (#141026 & #211B3D), teks putih piksel (#F8FAFC), highlight ungu muda (#A5B4FC), emas harta (#FACC15), hijau XP (#22C55E), dan bingkai dialog bergaya RPG 16-bit berborder piksel ganda putih.

Alur 8 Detik (Loop):
- 0.0-2.5s: Di dalam ruangan dungeon piksel diterangi obor dinding berkedip 4-frame, kesatria mini berhelm tertutup (faceless) berjalan langkah piksel mendekati peti harta kayu berbingkai emas di tengah panggung.
- 2.5-3.6s: Tanda seru "!" piksel kuning melompat di atas helm kesatria; peti terbuka lebar memancarkan sinar keemasan piksel ke atas.
- 3.6-6.2s: Koin emas, permata hijau (#22C55E), dan bintang piksel menyembur keluar dari peti; di bagian atas, bar XP terisi penuh 100% dan teks piksel "LEVEL UP!" berkedip ceria saat kesatria melompat-lompat senang.
- 6.2-8.0s: Kotak dialog RPG bawah menutup rapi, kesatria melambai bangga dan obor berkedip kembali ke frame awal loop.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 18. Anime Cel 90-an (`id: celanime`)
**Tema:** *Kereta Senja Melintas di Stasiun Tepi Laut Retro Anime*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya 90s Retro Cel Animation.

Aturan Gaya & Material:
- Shading sel dua-nada tegas (hard-edge cel shading), garis luar gelap tipis tajam (#161B33), kilau anamorfik lembut khas kamera seluloid 90-an, warna langit biru senja menuju magenta (#161B33, #21294A, #FF4D8D, #38BDF8), serta kilauan lensa halus.
- Tambahkan sedikit halation/bloom hangat di area cahaya terang agar terasa seperti film anime klasik 1995.

Alur 8 Detik (Loop):
- 0.0-2.5s: Di peron stasiun tepi laut berlatar awan senja raksasa berkilau merah muda (#FF4D8D) dan laut biru (#38BDF8), siluet penumpang (faceless) berdiri tertiup angin laut yang menggoyangkan ujung syal/jaketnya dengan ritme anime 12fps.
- 2.5-3.6s: Lampu palang kereta berkedip merah, kamera menyorot lampu depan kereta komuter retro yang mendekat cepat dengan garis kecepatan cel memanjang di sisi layar.
- 3.6-6.2s: Kereta melintas deras penuh gaya melintasi peron memancarkan pantulan cahaya jendela keemasan di rel dan menerbangkan kelopak bunga di angin senja.
- 6.2-8.0s: Kereta menjauh ke cakrawala laut yang berkilauan bintang senja, menyisakan angin tenang kembali ke pose awal loop.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 19. Lukisan Ukiyo-e (`id: ukiyoe`)
**Tema:** *Perahu Kayu Melewati Ombak Cukil Kayu di Bawah Bulan Merah*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya Japanese Ukiyo-e Woodblock Print.

Aturan Gaya & Material:
- Latar kertas kayu tua krem (#EFE5CF & #FAF3E3) berbingkai tepi cetak kayu tegas (#1D2432), langit bokashi bergradasi biru indigo (#1E3A5F) ke krem di cakrawala, serta cap stempel persegi merah hanko (#C23B2B) di sudut bingkai.
- Ombak, awan bergulung, dan gunung digambar dengan kontur tinta hitam ukir kayu tebal berirama lekukan khas Edo beserta buih ombak berbentuk jari-jari lengkung putih gading.

Alur 8 Detik (Loop):
- 0.0-2.6s: Di bawah lingkaran matahari/bulan merah cukil kayu (#C23B2B) dan siluet puncak gunung bersalju di kejauhan, perahu nelayan kayu meluncur pelan di antara alunan ombak biru indigo (#1E3A5F).
- 2.6-3.8s: Ombak besar bergulung terangkat tinggi di sisi kiri dengan buih-buih putih melengkung klasik saat perahu mendaki puncak gelombang dengan berani.
- 3.8-6.4s: Tiga burung bangau tinta melintas anggun melintasi langit bokashi sementara cipratan butiran air berbentuk kelopak tinta menyebar lalu turun perlahan ke laut.
- 6.4-8.0s: Gelombang besar surut mereda kembali ke alur laut yang tenang mengantar perahu mulus ke posisi awal detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 20. Wayang Senja (`id: wayang`)
**Tema:** *Gunungan Pembuka & Lentera Blencong di Layar Kelir Emas*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya Wayang Nusantara & Layar Kelir Hangat.

Aturan Gaya & Material:
- Latar layar kelir cokelat gelap hangat (#24110B & #381B12) diterangi pendar cahaya lentera blencong keemasan (#F59E0B) dari belakang tengah, dengan motif siluet kulit berukir halus (krawangan/filigree) bertepi garis emas dan aksen merah saga (#EF4444).
- Tambahkan partikel bara cahaya hangat lembut naik pelan seperti suasana panggung malam Nusantara.

Alur 8 Detik (Loop):
- 0.0-2.6s: Siluet Gunungan agung berukir penuh berdiri tegak di tengah panggung; lentera blencong bergoyang lembut membuat bayangan sinar emas melebar bergetar di balik layar kelir.
- 2.6-3.8s: Gunungan berputar miring membuka panggung diiringi gelombang cincin cahaya emas hangat dan sulur-sulur awan mega mendung keemasan yang bergeser ke kanan-kiri.
- 3.8-6.3s: Dua siluet burung merak/garuda bersayap ukiran emas menari naik berputar elegan di atas panggung kelir dengan kilau bara api hangat mengelilinginya.
- 6.3-8.0s: Kedua siluet meluncur anggun keluar sisi bingkai saat Gunungan kembali tegak mantap menutup panggung tepat menuju frame awal.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 21. Kartun Klasik 1930 (`id: rubberhose`)
**Tema:** *Kopi & Kue Pai Menari Bahagia di Dapur Sepia 1930-an*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping pada 16fps dengan film flicker vintage) dengan gaya 1930s Rubber-Hose Vintage Animation.

Aturan Gaya & Material:
- Latar kertas sepia hangat (#EFE4CE & #FFF8EB), tinta hitam pekat (#1E1B18) dengan garis tebal bulat, sarung tangan putih klasik, aksen merah tua pudar (#D9483B) dan kuning mustard (#CA8A04).
- Tambahkan film grain bergulir, goresan vertikal film tua tipis, flicker kecerahan ringan, dan vignette melingkar gelap di sudut layar (lensa proyektor tua).
- Karakter kue pai & teko bergaya objek kartun elastis (lengan & kaki seperti selang karet melentur, TANPA mata/mulut manusia yang berlebihan—cukup siluet sarung tangan dan postur dansa klasik atau gestur ceria).

Alur 8 Detik (Loop):
- 0.0-2.5s: Di dapur retro berubin kotak-kotak hitam-sepia, teko bulat bersarung tangan putih mengetuk-ngetukkan kaki karetnya memompa badan naik-turun mengikuti irama musik ragtime yang terlihat lewat not balok melompat.
- 2.5-3.6s: Oven dapur bergoyang melar seperti karet lalu pintu terbuka memunculkan kue pai merah (#D9483B) bertopi uap putih yang melompat mendarat di meja!
- 3.6-6.2s: Teko dan kue pai berpegangan sarung tangan putih berdansa berputar elastis (rubber-hose bend) sambil piring dan sendok di belakang ikut bergoyang serempak kiri-kanan.
- 6.2-8.0s: Keduanya membungkuk hormat menutup tarian saat iris hitam lensa klasik menyempit sejenak lalu membuka kembali ke detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 22. Krayon Buku Anak (`id: crayon`)
**Tema:** *Balon Udara Pelangi Mengangkat Rumah Kecil ke Awan*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping pada 12fps) dengan gaya Children's Wax Crayon Storybook.

Aturan Gaya & Material:
- Latar kertas buku gambar krem lembut (#FFFBEB -> #FEF3C7) yang bisa beralih sejuk saat terbang tinggi.
- Semua bentuk diisi arsiran krayon lilin kasar (tekstur guratan krayon miring tak penuh 100% sehingga serat kertas putih masih mengintip tipis) dan garis kontur krayon goyah yang hangat: oranye ceria (#FB923C), biru langit (#38BDF8), kuning matahari, dan tinta slate (#1E293B).

Alur 8 Detik (Loop):
- 0.0-2.5s: Sebuah rumah mungil beratap oranye (#FB923C) terikat ke tiga balon udara bergaris krayon pelangi yang mengembang goyang di halaman berumput hijau.
- 2.5-3.6s: Angin bertiup dengan coretan spiral biru (#38BDF8); tali mengencang, rumah bergetar lalu terangkat lepas dari tanah meninggalkan jejak bunga krayon bergoyang.
- 3.6-6.2s: Rumah dan balon melayang tinggi melewati burung-burung kecil dan awan kapas krayon sementara matahari kuning tersenyum (simbol matahari bersinar hangat) ikut berputar pelan di sudut atas.
- 6.2-8.0s: Balon udara mengempis sedikit menurunkan rumah kembali mendarat lembut di padang rumput awal siap mengulang petualangan di detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 23. Lightbox Kertas (`id: lightbox`)
**Tema:** *Rusa Cahaya di Hutan Siluet Lentera Malam*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping tenang 60fps) dengan gaya Paper Cut Lightbox Diorama.

Aturan Gaya & Material:
- 5 hingga 6 lapisan siluet kertas terpotong berwarna biru malam bertingkat dari terang di tengah ke gelap di bingkai depan (#0F1D2E & #1A2E46), dengan cahaya backlight hangat keemasan (#FDE68A) dan biru es (#38BDF8) berpendar lembut dari celah antar lapisan kertas.
- Setiap tepi potongan kertas terlihat bersih memiliki ketebalan cahaya tipis (rim backlight).

Alur 8 Detik (Loop):
- 0.0-2.6s: Bingkai gua & pepohonan pinus kertas berlapis berdiri tenang; di lapisan tengah terlihat siluet rusa anggun berdiri menghadap bulan purnama bercahaya emas (#FDE68A) di lapisan terdalam.
- 2.6-3.8s: Backlight keemasan perlahan menghangat mengembang lebih terang; ratusan kunang-kunang cahaya kecil mulai naik perlahan di sela-sela lapisan pohon kertas.
- 3.8-6.4s: Rusa siluet menengadah anggun, gelombang cahaya aurora biru-emas lembut menyapu belakang pepohonan dan ranting-ranting di lapisan depan bergeser parallax tipis.
- 6.4-8.0s: Pendar cahaya kembali meredup seimbang menuju warna malam biru es awal agar loop berlangsung sangat damai dan mulus.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 24. Sketchnote Kuliah (`id: sketchnote`)
**Tema:** *3 Rahasia Otak Fokus Cepat: Catatan Visual Pagi*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping) dengan gaya University Lecture Sketchnote & Highlighter.

Aturan Gaya & Material:
- Latar kertas buku catatan bergaris tipis (#FAFAF5) lengkap dengan lubang pengikat spiral di sisi kiri & garis margin merah tipis.
- Ilustrasi digambar dengan pulpen biru tua/slate (#1E293B & #2563EB) bergaya sketsa rapi, diperkuat sapuan stabilo kuning transparan (#F59E0B / kuning neon lembut) yang tersorot memanjang dari kiri ke kanan serta panah alur tangan.

Alur 8 Detik (Loop):
- 0.0-2.5s: Di tengah halaman catatan, sketsa bohlam ide & jam pasir tergambar mulus berurutan, lalu stabilo kuning menyapu kata/ikon kunci dengan garis sorotan tebal transparan.
- 2.5-3.6s: Panah tangan biru (#2563EB) meluncur bercabang ke tiga ikon sketsa kecil: "1. Fokus 25m", "2. Jeda 5m", dan "3. Ulangi" lengkap dengan lingkaran penekanan.
- 3.6-6.2s: Tanda centang stabilo hijau-biru menandai ketiga poin satu per satu sambil bintang kecil sketsa berputar di puncak bohlam dan diagram kurva daya ingat menanjak naik.
- 6.2-8.0s: Kertas catatan bergeser membalik sudut halaman lembut mereset bersih menuju kanvas awal detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```

---

## 25. Dokumenter Gelap (`id: minidoc`)
**Tema:** *Arsip Misteri: Mengapa Lampu Mercusuar Padam Pukul 03:14*
```text
Buat animasi HTML5 Canvas 2D (1080x1920, rasio 9:16, durasi tepat 8 detik looping sinematik) dengan gaya Mini-Documentary Crime / Case Archive Noir.

Aturan Gaya & Material:
- Latar ruang gelap arsip (#111215 & #1B1D22) dengan vignette tebal, efek film grain lembut, garis kisi investigasi tipis, bingkai rekaman "REC ● 03:14:00", serta palet kontras perak (#F4F4F5 & #A1A1AA), kuning barang bukti (#F59E0B), dan benang merah kasus (#EF4444).

Alur 8 Detik (Loop):
- 0.0-2.5s: Di atas meja peta arsip monokrom gelap, sorot lampu senter bergerak perlahan mengungkap pin kuning lokasi mercusuar dan potongan foto polaroid hitam-putih pelabuhan tua.
- 2.5-3.6s: Jam arsip besar di latar membalik angka ke "03:14" diiringi kilatan merah singkat (#EF4444); benang merah investigasi terhubung tajam menghubungkan 3 titik bukti di peta.
- 3.6-6.2s: Kartu arsip bertanda "CLASSIFIED" dan grafik gelombang sinyal radio yang terputus mendadak bergeser fokus ke depan kamera dengan efek parallax lambat dan debu proyektor berterbangan.
- 6.2-8.0s: Lampu senter meredup perlahan memudar ke bingkai gelap peta awal untuk menyambung mulus dengan detik 0.
Penuhi kontrak teknis: window.drawFrame(t), window.END = 8, window.ready = Promise.resolve(), tanpa Math.random().
```
