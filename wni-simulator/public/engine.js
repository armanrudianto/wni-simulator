/*
 * WNI Simulator: Board Game Satir +62 — Game Engine
 * Dipakai bersama oleh server (Node.js) dan browser (mode offline).
 * State berbentuk JSON murni sehingga mudah dikirim lewat Socket.io.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WNIEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- Konstanta
  const C = {
    START_CASH: 15000000,
    SALARY: 2000000,
    JAIL_FINE: 500000,
    TILANG_FINE: 1000000,
    PUNGLI_FEE: 500000,
    COURT_FINE: 1500000,
    COURT_REWARD: 1000000,
    JAIL_IDX: 8,
    MAX_PLAYERS: 5,
    MIN_PLAYERS: 2,
    BOARD_SIZE: 32,
    TOL_BASE: 250000,
    RENT_MULT: [1, 4, 11, 25, 36, 48], // level 0 (tanah) .. 4 rumah, 5 = Apartemen
    SEIZE_RATE: 0.5,
    MAX_LEVEL: 5,
    MAX_JAIL_TRIES: 3
  };

  const COLORS = ['#e23b4e', '#1f8ae0', '#f0a400', '#22a861', '#9256e0'];
  const AVATARS = ['🛵', '🐓', '🚐', '🦎', '🪁', '🍜', '🧢', '🐒'];
  const BOT_NAMES = ['Pak RT', 'Bu Tejo', 'Mas Ojol', 'Kang Parkir', 'Admin Grup WA', 'Om Telolet', 'Mbak Kasir'];

  const GROUPS = {
    sum: { name: 'Sumatera', color: '#9a5b34', house: 500000 },
    jbr: { name: 'Jawa Barat & Banten', color: '#2e9b6a', house: 500000 },
    jtg: { name: 'Jawa Tengah & DIY', color: '#d08a1e', house: 1000000 },
    jtm: { name: 'Jawa Timur & Bali', color: '#d6453b', house: 1000000 },
    kal: { name: 'Kalimantan & Sulawesi', color: '#2f78c4', house: 1500000 },
    met: { name: 'Metropolitan', color: '#7a43b6', house: 2000000 },
    tol: { name: 'Jalan Tol', color: '#56606d', house: 0 }
  };

  const TILES = [
    { type: 'start', name: 'START', desc: 'Gajian Rp2.000.000 setiap lewat atau berhenti di sini, lalu dapat kesempatan bangun/upgrade rumah.' },
    { type: 'prop', name: 'Medan', group: 'sum', price: 600000 },
    { type: 'takdir', name: 'Kartu Takdir', desc: 'Ambil satu Kartu Takdir. Bisa rezeki, bisa juga plot twist.' },
    { type: 'prop', name: 'Padang', group: 'sum', price: 600000 },
    { type: 'prop', name: 'Palembang', group: 'sum', price: 800000 },
    { type: 'tol', name: 'Tol Trans-Sumatera', group: 'tol', price: 2000000 },
    { type: 'pungli', name: 'Pungli Parkir Liar', desc: 'Bayar uang keamanan Rp500.000 agar aman, atau nekat menolak dengan risiko 50% masuk Lapas.' },
    { type: 'prop', name: 'Serang', group: 'jbr', price: 1000000 },
    { type: 'jail', name: 'Lapas', desc: 'Kalau cuma lewat, anggap saja menjenguk. Keluar Lapas: bayar tebusan Rp500.000, pakai Kartu Bebas Lapas, atau lempar dadu kembar (maks. 3 giliran).' },
    { type: 'prop', name: 'Bandung', group: 'jbr', price: 1000000 },
    { type: 'musibah', name: 'Kartu Musibah', desc: 'Ambil satu Kartu Musibah (+62). Siapkan mental dan saldo.' },
    { type: 'prop', name: 'Bogor', group: 'jbr', price: 1200000 },
    { type: 'tax', name: 'Pajak Tahunan', desc: 'Setor 10% dari total kekayaan (kas + aset), minimal Rp500.000 dan maksimal Rp2.000.000.' },
    { type: 'tol', name: 'Tol Trans-Jawa', group: 'tol', price: 2000000 },
    { type: 'prop', name: 'Semarang', group: 'jtg', price: 1400000 },
    { type: 'prop', name: 'Solo', group: 'jtg', price: 1400000 },
    { type: 'court', name: 'Pengadilan', desc: 'Lempar dadu nasib: 1–2 kena denda Rp1.500.000, 3–4 bebas, 5–6 dapat kompensasi Rp1.000.000.' },
    { type: 'prop', name: 'Yogyakarta', group: 'jtg', price: 1600000 },
    { type: 'takdir', name: 'Kartu Takdir', desc: 'Ambil satu Kartu Takdir. Bisa rezeki, bisa juga plot twist.' },
    { type: 'prop', name: 'Surabaya', group: 'jtm', price: 1800000 },
    { type: 'prop', name: 'Malang', group: 'jtm', price: 1800000 },
    { type: 'tol', name: 'Tol Bali Mandara', group: 'tol', price: 2000000 },
    { type: 'pungli', name: 'Pungli Ormas', desc: 'Bayar uang keamanan Rp500.000 agar aman, atau nekat menolak dengan risiko 50% masuk Lapas.' },
    { type: 'prop', name: 'Denpasar', group: 'jtm', price: 2000000 },
    { type: 'tilang', name: 'Tilang', desc: 'Kena operasi gabungan! Bayar denda Rp1.000.000 atau pasrah langsung masuk Lapas.' },
    { type: 'prop', name: 'Balikpapan', group: 'kal', price: 2200000 },
    { type: 'prop', name: 'Makassar', group: 'kal', price: 2200000 },
    { type: 'musibah', name: 'Kartu Musibah', desc: 'Ambil satu Kartu Musibah (+62). Siapkan mental dan saldo.' },
    { type: 'prop', name: 'Manado', group: 'kal', price: 2400000 },
    { type: 'tol', name: 'Tol Trans-Sulawesi', group: 'tol', price: 2000000 },
    { type: 'prop', name: 'IKN Nusantara', group: 'met', price: 3500000 },
    { type: 'prop', name: 'SCBD Jakarta', group: 'met', price: 4000000 }
  ];

  // ---------------------------------------------------------------- Kartu
  const TAKDIR = [
    { text: 'Bansos susulan akhirnya cair setelah 3 kali ganti data.', fx: { kind: 'money', amount: 1000000 } },
    { text: 'Proyek jalur orang dalam lolos tanpa tender.', fx: { kind: 'money', amount: 2000000 } },
    { text: 'Kontenmu masuk FYP, endorse skincare langsung masuk DM.', fx: { kind: 'money', amount: 1500000 } },
    { text: 'Menang giveaway "follow, like, tag 3 teman".', fx: { kind: 'money', amount: 500000 } },
    { text: 'THR cair lebih awal, HRD lagi baik hati.', fx: { kind: 'money', amount: 1000000 } },
    { text: 'Jual akun game ke bocil sultan.', fx: { kind: 'money', amount: 750000 } },
    { text: 'Kenal orang dalam. Simpan kartu ini untuk keluar Lapas gratis.', fx: { kind: 'jailFree' } },
    { text: 'Dapat tiket mudik gratis dari BUMN. Maju ke START.', fx: { kind: 'moveTo', to: 0 } },
    { text: 'Ditawari kerja di ibu kota baru. Maju ke IKN Nusantara.', fx: { kind: 'moveTo', to: 30 } },
    { text: 'Arisan RT kamu narik duluan. Terima Rp200.000 dari tiap pemain.', fx: { kind: 'collectEach', amount: 200000 } },
    { text: 'Jadi admin grup WA keluarga, semua setor uang kas Rp150.000.', fx: { kind: 'collectEach', amount: 150000 } },
    { text: 'Cashback paylater 100%, kali ini beneran.', fx: { kind: 'money', amount: 300000 } },
    { text: 'Nebeng travel gelap, ternyata lancar. Maju 3 petak.', fx: { kind: 'moveBy', n: 3 } },
    { text: 'Sawah warisan dijual jadi perumahan cluster.', fx: { kind: 'money', amount: 2500000 } },
    { text: 'Juara lomba panjat pinang 17-an.', fx: { kind: 'money', amount: 600000 } },
    { text: 'Jalan tol lagi diskon 20%. Maju ke Tol Trans-Jawa.', fx: { kind: 'moveTo', to: 13 } },
    { text: 'Viral dulu, baru diproses. Simpan kartu ini untuk keluar Lapas gratis.', fx: { kind: 'jailFree' } }
  ];

  const MUSIBAH = [
    { text: 'Chat "P kak, revisi dikit ya" masuk jam 11 malam. Lembur, beli kopi sachet segudang.', fx: { kind: 'money', amount: -300000 } },
    { text: 'Ditanya "kapan nikah?" pas Lebaran. Healing ke mall biar waras.', fx: { kind: 'money', amount: -500000 } },
    { text: 'Terjebak macet 3 jam di jam pulang kantor. Mundur 3 petak.', fx: { kind: 'moveBy', n: -3 } },
    { text: 'Undangan kondangan beruntun 5 minggu. Amplop jalan terus.', fx: { kind: 'money', amount: -1000000 } },
    { text: 'HP kecemplung got pas foto OOTD.', fx: { kind: 'money', amount: -1500000 } },
    { text: 'Kena tipu "Mama minta pulsa".', fx: { kind: 'money', amount: -200000 } },
    { text: 'Banjir kiriman. Perbaikan Rp250.000 per rumah dan Rp1.000.000 per apartemen.', fx: { kind: 'repairs', house: 250000, apt: 1000000 } },
    { text: 'Kena razia gabungan tengah malam. Langsung masuk Lapas.', fx: { kind: 'jail' } },
    { text: 'Jadi bendahara bukber, akhirnya nalangin semua. Bayar Rp200.000 ke tiap pemain.', fx: { kind: 'payEach', amount: 200000 } },
    { text: 'Ban motor bocor kena ranjau paku dekat tambal ban.', fx: { kind: 'money', amount: -150000 } },
    { text: 'Iuran 17-an, uang kebersihan, dan sumbangan pos ronda sekaligus.', fx: { kind: 'money', amount: -250000 } },
    { text: 'Token listrik bunyi pas tanggal tua.', fx: { kind: 'money', amount: -300000 } },
    { text: 'Kantor "efisiensi anggaran", gajimu dipotong.', fx: { kind: 'money', amount: -1000000 } },
    { text: 'Paket COD salah barang, kurirnya maksa tetap bayar.', fx: { kind: 'money', amount: -350000 } },
    { text: 'Salah transfer ke rekening orang, chat nggak dibalas.', fx: { kind: 'money', amount: -750000 } },
    { text: 'Ikut "bisnis tanpa modal" kata teman SMA. Ternyata MLM.', fx: { kind: 'money', amount: -1200000 } },
    { text: 'Digugat tetangga gara-gara pohon mangga. Maju ke Pengadilan.', fx: { kind: 'moveTo', to: 16 } }
  ];

  // ---------------------------------------------------------------- Util
  const rnd = (n) => Math.floor(Math.random() * n);
  const d6 = () => 1 + rnd(6);
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function fmt(n) {
    const neg = n < 0;
    const s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + 'Rp' + s;
  }
  function fmtShort(n) {
    const a = Math.abs(n), sign = n < 0 ? '-' : '';
    if (a >= 1e6) return sign + (Math.round(a / 1e5) / 10).toString().replace('.', ',') + 'jt';
    if (a >= 1e3) return sign + Math.round(a / 1e3) + 'rb';
    return sign + a;
  }
  function cleanName(n) { return String(n == null ? '' : n).replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16); }
  const ok = () => ({ ok: true });
  const err = (e) => ({ ok: false, error: e });

  // ---------------------------------------------------------------- State
  function newGame() {
    return {
      phase: 'lobby', players: [], owned: {}, turn: 0, round: 1,
      dice: [3, 4], rollId: 0, turnPhase: null,
      buildPending: false, extraRoll: false, builtThisVisit: [],
      log: [], card: null, cardId: 0, winner: null, seq: 0,
      decks: { takdir: [], musibah: [] }, version: 0
    };
  }

  function blankStats() {
    return { cash: 0, pos: 0, inJail: false, jailTurns: 0, jailFree: 0, bankrupt: false, doubles: 0, moveSeq: 0, moveKind: 'jump' };
  }

  function recolor(s) { s.players.forEach((p, i) => { p.color = COLORS[i % COLORS.length]; }); }

  function addPlayer(s, opt) {
    if (s.phase !== 'lobby') return err('Permainan sudah dimulai');
    if (s.players.length >= C.MAX_PLAYERS) return err('Room sudah penuh (maks. 5 pemain)');
    if (s.players.some((p) => p.id === opt.id)) return err('Pemain sudah ada di room');
    const used = s.players.map((p) => p.avatar);
    let avatar = AVATARS.includes(opt.avatar) ? opt.avatar : null;
    if (!avatar || used.includes(avatar)) avatar = AVATARS.find((a) => !used.includes(a)) || AVATARS[0];
    const p = Object.assign({
      id: String(opt.id), name: cleanName(opt.name) || 'Warga', avatar,
      isBot: !!opt.isBot, local: !!opt.local, connected: true, color: null
    }, blankStats());
    s.players.push(p);
    recolor(s);
    return { ok: true, player: p };
  }

  function removePlayer(s, id) {
    if (s.phase !== 'lobby') return err('Tidak bisa mengeluarkan pemain saat permainan berjalan');
    const i = s.players.findIndex((p) => p.id === id);
    if (i < 0) return err('Pemain tidak ditemukan');
    s.players.splice(i, 1);
    recolor(s);
    return ok();
  }

  function updateProfile(s, id, name, avatar) {
    if (s.phase !== 'lobby') return err('Profil hanya bisa diubah di lobi');
    const p = byId(s, id);
    if (!p) return err('Pemain tidak ditemukan');
    if (name != null && cleanName(name)) p.name = cleanName(name);
    if (avatar && AVATARS.includes(avatar)) p.avatar = avatar;
    return ok();
  }

  function nextBotName(s) {
    const used = s.players.map((p) => p.name);
    const n = BOT_NAMES.find((b) => !used.includes('Bot ' + b));
    return 'Bot ' + (n || ('Warga ' + (s.players.length + 1)));
  }

  function startGame(s) {
    if (s.phase !== 'lobby') return err('Permainan sudah berjalan');
    if (s.players.length < C.MIN_PLAYERS) return err('Minimal 2 pemain (boleh tambah Bot)');
    s.players.forEach((p) => { Object.assign(p, blankStats()); p.cash = C.START_CASH; });
    recolor(s);
    s.decks.takdir = shuffle(TAKDIR.map((_, i) => i));
    s.decks.musibah = shuffle(MUSIBAH.map((_, i) => i));
    s.owned = {}; s.turn = 0; s.round = 1; s.winner = null; s.card = null;
    s.log = []; s.phase = 'playing';
    log(s, 'Bansos awal ' + fmt(C.START_CASH) + ' sudah cair ke semua warga. Selamat berjuang!', 'good');
    startTurn(s);
    s.version++;
    return ok();
  }

  function resetToLobby(s) {
    const players = s.players.filter((p) => p.isBot || p.connected || p.local);
    const fresh = newGame();
    Object.keys(s).forEach((k) => { delete s[k]; });
    Object.assign(s, fresh);
    s.players = players.map((p) => Object.assign(p, blankStats()));
    recolor(s);
    return ok();
  }

  // ---------------------------------------------------------------- Helpers
  const byId = (s, id) => s.players.find((p) => p.id === id);
  const cur = (s) => s.players[s.turn];

  function log(s, msg, kind) {
    s.seq++;
    s.log.push({ id: s.seq, msg, kind: kind || 'info', round: s.round });
    if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
  }

  function ownedBy(s, pid) {
    return Object.keys(s.owned).map(Number).filter((i) => s.owned[i].owner === pid);
  }

  function groupComplete(s, group, pid) {
    return TILES.every((t, i) => t.group !== group || (s.owned[i] && s.owned[i].owner === pid));
  }

  function tileValue(s, idx) {
    const t = TILES[idx], o = s.owned[idx];
    if (!o) return t.price || 0;
    return t.price + (t.type === 'prop' ? o.level * GROUPS[t.group].house : 0);
  }

  function worthOf(s, p) {
    return p.cash + ownedBy(s, p.id).reduce((a, i) => a + tileValue(s, i), 0);
  }

  function rentTable(idx) {
    const t = TILES[idx];
    if (t.type === 'tol') return [1, 2, 3, 4].map((n) => C.TOL_BASE * Math.pow(2, n - 1));
    if (t.type !== 'prop') return [];
    const base = t.price / 10;
    return C.RENT_MULT.map((m) => base * m);
  }

  function rentOf(s, idx) {
    const t = TILES[idx], o = s.owned[idx];
    if (!o) return 0;
    if (t.type === 'tol') {
      const n = ownedBy(s, o.owner).filter((i) => TILES[i].type === 'tol').length;
      return C.TOL_BASE * Math.pow(2, Math.max(0, n - 1));
    }
    const base = t.price / 10;
    if (o.level === 0) return base * (groupComplete(s, t.group, o.owner) ? 2 : 1);
    return base * C.RENT_MULT[o.level];
  }

  function taxOf(s, p) {
    const raw = Math.round(worthOf(s, p) * 0.1 / 10000) * 10000;
    return Math.min(2000000, Math.max(500000, raw));
  }

  function buildOptions(s, p) {
    return ownedBy(s, p.id)
      .filter((i) => TILES[i].type === 'prop' && s.owned[i].level < C.MAX_LEVEL && !s.builtThisVisit.includes(i))
      .map((i) => ({ idx: i, cost: GROUPS[TILES[i].group].house, level: s.owned[i].level }));
  }

  function canBuildAny(s, p) { return buildOptions(s, p).some((o) => o.cost <= p.cash); }

  // ---------------------------------------------------------------- Uang & Sita
  function liquidate(s, p) {
    const props = ownedBy(s, p.id).sort((a, b) => tileValue(s, a) - tileValue(s, b));
    while (p.cash < 0 && props.length) {
      const idx = props.shift();
      const val = Math.floor(tileValue(s, idx) * C.SEIZE_RATE);
      delete s.owned[idx];
      p.cash += val;
      log(s, 'Disita negara: ' + TILES[idx].name + ' milik ' + p.name + ' dilelang ' + fmt(val) + ' untuk menutup utang.', 'bad');
    }
  }

  function bankrupt(s, p) {
    p.bankrupt = true; p.cash = 0; p.inJail = false; p.jailFree = 0;
    ownedBy(s, p.id).forEach((i) => { delete s.owned[i]; });
    log(s, p.name + ' BANGKRUT. KTP dikembalikan ke kelurahan.', 'bad');
  }

  // Bayar dari pemain ke pemain lain (to) atau ke negara (to = null)
  function pay(s, from, to, amount) {
    amount = Math.round(amount);
    if (amount <= 0 || from.bankrupt) return;
    from.cash -= amount;
    let paid = amount;
    if (from.cash < 0) {
      liquidate(s, from);
      if (from.cash < 0) { paid = amount + from.cash; bankrupt(s, from); }
    }
    if (to && !to.bankrupt && paid > 0) to.cash += paid;
  }

  // ---------------------------------------------------------------- Alur giliran
  function startTurn(s) {
    const p = cur(s);
    p.doubles = 0;
    s.extraRoll = false; s.buildPending = false; s.builtThisVisit = [];
    s.turnPhase = p.inJail ? 'jail' : 'roll';
  }

  function checkWinner(s) {
    if (s.phase !== 'playing') return true;
    const alive = s.players.filter((p) => !p.bankrupt);
    if (alive.length <= 1) {
      s.phase = 'ended'; s.turnPhase = null;
      s.winner = alive[0] ? alive[0].id : null;
      if (alive[0]) log(s, alive[0].name + ' bertahan sampai akhir dan resmi jadi WNI Seumur Hidup!', 'win');
      return true;
    }
    return false;
  }

  function nextTurn(s) {
    if (checkWinner(s)) return;
    const n = s.players.length;
    let i = s.turn;
    for (let k = 0; k < n; k++) {
      i = (i + 1) % n;
      if (i === 0) s.round++;
      if (!s.players[i].bankrupt) break;
    }
    s.turn = i;
    startTurn(s);
  }

  function endMove(s) {
    const p = cur(s);
    if (p.bankrupt) return nextTurn(s);
    if (checkWinner(s)) return;
    if (s.buildPending && canBuildAny(s, p)) { s.turnPhase = 'build'; return; }
    s.buildPending = false; s.builtThisVisit = [];
    if (s.extraRoll && !p.inJail) {
      s.extraRoll = false; s.turnPhase = 'roll';
      log(s, p.name + ' dapat dadu kembar, jalan lagi!', 'info');
      return;
    }
    nextTurn(s);
  }

  function passStart(s, p) {
    p.cash += C.SALARY;
    s.buildPending = true;
    log(s, p.name + ' lewat START dan gajian ' + fmt(C.SALARY) + '.', 'good');
  }

  function sendToJail(s, p) {
    p.pos = C.JAIL_IDX; p.inJail = true; p.jailTurns = 0; p.doubles = 0;
    p.moveSeq++; p.moveKind = 'jump';
    s.extraRoll = false;
    log(s, p.name + ' digiring masuk Lapas.', 'bad');
  }

  function moveBy(s, p, n) {
    const raw = p.pos + n;
    if (n > 0 && raw >= C.BOARD_SIZE) passStart(s, p);
    p.pos = ((raw % C.BOARD_SIZE) + C.BOARD_SIZE) % C.BOARD_SIZE;
    p.moveSeq++; p.moveKind = n >= 0 ? 'fwd' : 'back';
    resolveTile(s, p);
  }

  function moveTo(s, p, idx) {
    if (idx <= p.pos) passStart(s, p); // memutar melewati START
    p.pos = idx; p.moveSeq++; p.moveKind = 'fwd';
    resolveTile(s, p);
  }

  function showCard(s, deck, title, text, player) {
    s.cardId++;
    s.card = { id: s.cardId, deck, title, text, player: player.name, playerId: player.id };
  }

  function drawCard(s, p, deck) {
    const pile = s.decks[deck];
    if (!pile.length) s.decks[deck] = shuffle((deck === 'takdir' ? TAKDIR : MUSIBAH).map((_, i) => i));
    const card = (deck === 'takdir' ? TAKDIR : MUSIBAH)[s.decks[deck].shift()];
    const title = deck === 'takdir' ? 'Kartu Takdir' : 'Kartu Musibah (+62)';
    showCard(s, deck, title, card.text, p);
    log(s, p.name + ' menarik ' + title + ': "' + card.text + '"', deck === 'takdir' ? 'good' : 'bad');
    const fx = card.fx;
    const others = s.players.filter((q) => q.id !== p.id && !q.bankrupt);
    switch (fx.kind) {
      case 'money':
        if (fx.amount > 0) { p.cash += fx.amount; log(s, p.name + ' dapat ' + fmt(fx.amount) + '.', 'good'); }
        else { log(s, p.name + ' keluar ' + fmt(-fx.amount) + '.', 'bad'); pay(s, p, null, -fx.amount); }
        break;
      case 'collectEach':
        others.forEach((q) => pay(s, q, p, fx.amount));
        break;
      case 'payEach':
        for (const q of others) { if (p.bankrupt) break; pay(s, p, q, fx.amount); }
        break;
      case 'repairs': {
        let cost = 0;
        ownedBy(s, p.id).forEach((i) => {
          const o = s.owned[i];
          if (o.level >= 5) cost += fx.apt; else cost += o.level * fx.house;
        });
        if (cost > 0) { log(s, p.name + ' bayar perbaikan ' + fmt(cost) + '.', 'bad'); pay(s, p, null, cost); }
        else log(s, p.name + ' belum punya bangunan. Aman!', 'info');
        break;
      }
      case 'jail': sendToJail(s, p); break;
      case 'jailFree': p.jailFree++; break;
      case 'moveTo': return moveTo(s, p, fx.to);
      case 'moveBy': return moveBy(s, p, fx.n);
    }
    endMove(s);
  }

  function resolveTile(s, p) {
    const t = TILES[p.pos];
    switch (t.type) {
      case 'prop':
      case 'tol': {
        const o = s.owned[p.pos];
        if (!o) { s.turnPhase = 'buy'; return; }
        if (o.owner === p.id) { log(s, p.name + ' mampir di tanah sendiri: ' + t.name + '.', 'info'); break; }
        const owner = byId(s, o.owner);
        if (!owner || owner.bankrupt) break;
        const rent = rentOf(s, p.pos);
        log(s, p.name + ' bayar ' + (t.type === 'tol' ? 'tarif tol ' : 'sewa ') + fmt(rent) + ' ke ' + owner.name + ' di ' + t.name + '.', 'bad');
        pay(s, p, owner, rent);
        break;
      }
      case 'takdir':
      case 'musibah':
        return drawCard(s, p, t.type);
      case 'tax': {
        const amt = taxOf(s, p);
        log(s, p.name + ' setor Pajak Tahunan ' + fmt(amt) + ' ke negara.', 'bad');
        pay(s, p, null, amt);
        break;
      }
      case 'tilang': s.turnPhase = 'tilang'; log(s, p.name + ' kena operasi gabungan!', 'bad'); return;
      case 'pungli': s.turnPhase = 'pungli'; log(s, p.name + ' dicegat "petugas" ' + t.name + '.', 'bad'); return;
      case 'court': s.turnPhase = 'court'; log(s, p.name + ' dipanggil ke Pengadilan.', 'info'); return;
      case 'jail': log(s, p.name + ' cuma menjenguk ke Lapas.', 'info'); break;
      case 'start': break;
    }
    endMove(s);
  }

  function doRoll(s, p) {
    const d = [d6(), d6()];
    s.dice = d; s.rollId++;
    const dbl = d[0] === d[1], sum = d[0] + d[1];
    log(s, p.name + ' melempar ' + d[0] + ' + ' + d[1] + ' = ' + sum + (dbl ? ' (kembar!)' : '') + '.', 'roll');
    if (dbl) {
      p.doubles++;
      if (p.doubles >= 3) {
        log(s, p.name + ' dadu kembar 3x berturut-turut. Mencurigakan!', 'bad');
        sendToJail(s, p);
        return endMove(s);
      }
      s.extraRoll = true;
    } else s.extraRoll = false;
    moveBy(s, p, sum);
  }

  function leaveJail(p) { p.inJail = false; p.jailTurns = 0; }

  // ---------------------------------------------------------------- Aksi pemain
  function act(s, pid, a) {
    if (!a || typeof a.type !== 'string') return err('Aksi tidak dikenal');
    if (s.phase !== 'playing') return err('Permainan tidak sedang berjalan');
    const p = cur(s);
    if (!p || p.id !== pid) return err('Bukan giliranmu');
    const ph = s.turnPhase;
    const need = (x) => ph === x;
    const t = TILES[p.pos];

    switch (a.type) {
      case 'roll':
        if (!need('roll')) return err('Belum saatnya lempar dadu');
        doRoll(s, p); break;

      case 'buy':
        if (!need('buy')) return err('Tidak sedang di tanah kosong');
        if (p.cash < t.price) return err('Saldo tidak cukup');
        p.cash -= t.price;
        s.owned[p.pos] = { owner: p.id, level: 0 };
        log(s, p.name + ' membeli ' + t.name + ' seharga ' + fmt(t.price) + '.', 'buy');
        endMove(s); break;

      case 'skip':
        if (!need('buy')) return err('Tidak ada yang dilewati');
        log(s, p.name + ' tidak membeli ' + t.name + '.', 'info');
        endMove(s); break;

      case 'build': {
        if (!need('build')) return err('Bukan fase membangun');
        const idx = Number(a.idx);
        const opt = buildOptions(s, p).find((o) => o.idx === idx);
        if (!opt) return err('Tidak bisa membangun di petak itu');
        if (p.cash < opt.cost) return err('Saldo tidak cukup');
        p.cash -= opt.cost;
        s.owned[idx].level++;
        s.builtThisVisit.push(idx);
        const lv = s.owned[idx].level;
        log(s, p.name + ' membangun ' + (lv >= 5 ? 'Apartemen' : 'rumah ke-' + lv) + ' di ' + TILES[idx].name + ' (' + fmt(opt.cost) + ').', 'buy');
        if (!canBuildAny(s, p)) { s.buildPending = false; s.builtThisVisit = []; endMove(s); }
        break;
      }

      case 'endBuild':
        if (!need('build')) return err('Bukan fase membangun');
        s.buildPending = false; s.builtThisVisit = [];
        endMove(s); break;

      case 'payTilang':
        if (!need('tilang')) return err('Tidak sedang ditilang');
        log(s, p.name + ' bayar denda tilang ' + fmt(C.TILANG_FINE) + '.', 'bad');
        pay(s, p, null, C.TILANG_FINE);
        endMove(s); break;

      case 'jailTilang':
        if (!need('tilang')) return err('Tidak sedang ditilang');
        log(s, p.name + ' memilih pasrah ikut ke kantor.', 'bad');
        sendToJail(s, p);
        endMove(s); break;

      case 'payPungli':
        if (!need('pungli')) return err('Tidak sedang dipalak');
        log(s, p.name + ' bayar uang keamanan ' + fmt(C.PUNGLI_FEE) + '. Aman, bos.', 'bad');
        pay(s, p, null, C.PUNGLI_FEE);
        endMove(s); break;

      case 'refusePungli':
        if (!need('pungli')) return err('Tidak sedang dipalak');
        if (Math.random() < 0.5) {
          showCard(s, 'pungli', 'Nekat Menolak', 'Apes! "Petugas" lapor ke temannya. Kamu digiring ke Lapas.', p);
          log(s, p.name + ' menolak bayar pungli... dan apes.', 'bad');
          sendToJail(s, p);
        } else {
          showCard(s, 'pungli', 'Nekat Menolak', 'Kamu tancap gas dan lolos. Hari ini keberuntungan berpihak padamu.', p);
          log(s, p.name + ' menolak bayar pungli dan lolos!', 'good');
        }
        endMove(s); break;

      case 'courtRoll': {
        if (!need('court')) return err('Tidak sedang di Pengadilan');
        const d = d6();
        s.dice = [d, d]; s.rollId++;
        let text;
        if (d <= 2) {
          text = 'Dadu nasib: ' + d + '. Hakim tidak terkesan. Denda ' + fmt(C.COURT_FINE) + '.';
          log(s, p.name + ' kalah di Pengadilan (dadu ' + d + '), denda ' + fmt(C.COURT_FINE) + '.', 'bad');
          showCard(s, 'court', 'Putusan Pengadilan', text, p);
          pay(s, p, null, C.COURT_FINE);
        } else if (d <= 4) {
          text = 'Dadu nasib: ' + d + '. Bebas murni, berkas dinyatakan kurang lengkap.';
          log(s, p.name + ' bebas di Pengadilan (dadu ' + d + ').', 'info');
          showCard(s, 'court', 'Putusan Pengadilan', text, p);
        } else {
          text = 'Dadu nasib: ' + d + '. Gugatan dikabulkan! Dapat kompensasi ' + fmt(C.COURT_REWARD) + '.';
          log(s, p.name + ' menang di Pengadilan (dadu ' + d + '), kompensasi ' + fmt(C.COURT_REWARD) + '.', 'good');
          showCard(s, 'court', 'Putusan Pengadilan', text, p);
          p.cash += C.COURT_REWARD;
        }
        endMove(s); break;
      }

      case 'jailPay':
        if (!need('jail')) return err('Kamu tidak di Lapas');
        log(s, p.name + ' bayar tebusan ' + fmt(C.JAIL_FINE) + ' dan keluar Lapas.', 'bad');
        pay(s, p, null, C.JAIL_FINE);
        if (p.bankrupt) { nextTurn(s); break; }
        leaveJail(p); s.turnPhase = 'roll'; break;

      case 'jailCard':
        if (!need('jail')) return err('Kamu tidak di Lapas');
        if (p.jailFree < 1) return err('Kamu tidak punya Kartu Bebas Lapas');
        p.jailFree--; leaveJail(p); s.turnPhase = 'roll';
        log(s, p.name + ' memakai Kartu Bebas Lapas. Orang dalam memang sakti.', 'good');
        break;

      case 'jailRoll': {
        if (!need('jail')) return err('Kamu tidak di Lapas');
        const d = [d6(), d6()];
        s.dice = d; s.rollId++;
        const sum = d[0] + d[1];
        s.extraRoll = false;
        if (d[0] === d[1]) {
          log(s, p.name + ' melempar ' + d[0] + ' + ' + d[1] + ' (kembar!) dan bebas dari Lapas.', 'good');
          leaveJail(p); moveBy(s, p, sum);
        } else {
          p.jailTurns++;
          if (p.jailTurns >= C.MAX_JAIL_TRIES) {
            log(s, p.name + ' gagal 3x (' + d[0] + ' + ' + d[1] + '), wajib bayar tebusan ' + fmt(C.JAIL_FINE) + '.', 'bad');
            pay(s, p, null, C.JAIL_FINE);
            if (p.bankrupt) { nextTurn(s); break; }
            leaveJail(p); moveBy(s, p, sum);
          } else {
            log(s, p.name + ' melempar ' + d[0] + ' + ' + d[1] + ', belum kembar. Tetap di Lapas (' + p.jailTurns + '/3).', 'info');
            nextTurn(s);
          }
        }
        break;
      }

      default:
        return err('Aksi tidak dikenal');
    }
    s.version++;
    return ok();
  }

  // ---------------------------------------------------------------- Bot AI
  function botAction(s) {
    if (s.phase !== 'playing') return null;
    const p = cur(s);
    if (!p) return null;
    const t = TILES[p.pos];
    const reserve = s.round < 4 ? 800000 : 1500000;
    switch (s.turnPhase) {
      case 'jail':
        if (p.jailFree > 0) return { type: 'jailCard' };
        if (p.cash > 5000000 && s.round < 10) return { type: 'jailPay' };
        return { type: 'jailRoll' };
      case 'roll': return { type: 'roll' };
      case 'buy': return p.cash - t.price >= reserve ? { type: 'buy' } : { type: 'skip' };
      case 'build': {
        const opts = buildOptions(s, p)
          .filter((o) => p.cash - o.cost >= 2500000)
          .sort((a, b) => (groupComplete(s, TILES[b.idx].group, p.id) - groupComplete(s, TILES[a.idx].group, p.id)) || (a.cost - b.cost));
        return opts.length ? { type: 'build', idx: opts[0].idx } : { type: 'endBuild' };
      }
      case 'tilang': return p.cash >= C.TILANG_FINE + 1500000 ? { type: 'payTilang' } : { type: 'jailTilang' };
      case 'pungli': return p.cash >= 3000000 && Math.random() < 0.7 ? { type: 'payPungli' } : { type: 'refusePungli' };
      case 'court': return { type: 'courtRoll' };
    }
    return null;
  }

  // State untuk dikirim ke klien (tanpa urutan dek kartu)
  function publicState(s) {
    const out = Object.assign({}, s);
    delete out.decks;
    return out;
  }

  return {
    C, COLORS, AVATARS, BOT_NAMES, GROUPS, TILES, TAKDIR, MUSIBAH,
    newGame, addPlayer, removePlayer, updateProfile, nextBotName, startGame, resetToLobby,
    act, botAction, publicState,
    rentOf, rentTable, taxOf, worthOf, ownedBy, groupComplete, buildOptions, canBuildAny,
    fmt, fmtShort, cleanName
  };
});
