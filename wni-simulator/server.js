/*
 * WNI Simulator: Board Game Satir +62 — Server Multiplayer (Express + Socket.io)
 * Server bersifat otoritatif: semua lemparan dadu & aturan dihitung di sini,
 * lalu state dikirim ke semua pemain di room secara real-time.
 */
const path = require('path');
const http = require('http');
const os = require('os');
const express = require('express');
const { Server } = require('socket.io');
const E = require('./public/engine.js');

const PORT = process.env.PORT || 3000;
const BOT_DELAY = 1100;          // jeda aksi Bot (ms)
const AFK_DELAY = 4000;          // jeda autopilot untuk pemain yang terputus (ms)
const ROOM_TTL = 30 * 60 * 1000; // room kosong dihapus setelah 30 menit

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

/** @type {Map<string, {code:string, state:any, hostId:string, sockets:Map<string,string>, botTimer:any, emptySince:number|null}>} */
const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode() {
  let c;
  do { c = Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join(''); }
  while (rooms.has(c));
  return c;
}

const validPid = (pid) => typeof pid === 'string' && /^[a-zA-Z0-9_-]{6,40}$/.test(pid);
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

function snapshot(room) {
  return Object.assign(E.publicState(room.state), { code: room.code, hostId: room.hostId });
}

function broadcast(room) {
  io.to(room.code).emit('state', snapshot(room));
  scheduleAuto(room);
}

function humans(room) { return room.state.players.filter((p) => !p.isBot); }

function pickNewHost(room) {
  const h = humans(room);
  const next = h.find((p) => p.connected) || h[0];
  if (next) room.hostId = next.id;
}

// Bot & autopilot (pemain yang koneksinya putus tetap dimainkan otomatis)
function scheduleAuto(room) {
  clearTimeout(room.botTimer);
  const s = room.state;
  if (s.phase !== 'playing') return;
  const p = s.players[s.turn];
  if (!p || (!p.isBot && p.connected)) return;
  room.botTimer = setTimeout(() => {
    if (s.phase !== 'playing') return;
    const now = s.players[s.turn];
    if (!now || now.id !== p.id || (!now.isBot && now.connected)) return;
    const a = E.botAction(s);
    if (!a) return;
    const r = E.act(s, now.id, a);
    if (r.ok) broadcast(room);
  }, p.isBot ? BOT_DELAY : AFK_DELAY);
}

function getRoomOf(socket) {
  const code = socket.data.code;
  return code ? rooms.get(code) : null;
}

function attach(socket, room, pid) {
  socket.join(room.code);
  socket.data.code = room.code;
  socket.data.pid = pid;
  room.sockets.set(pid, socket.id);
  room.emptySince = null;
}

io.on('connection', (socket) => {
  const reply = (cb, payload) => { if (typeof cb === 'function') cb(payload); };

  socket.on('createRoom', (msg, cb) => {
    msg = msg || {};
    if (!validPid(msg.pid)) return reply(cb, { ok: false, error: 'ID pemain tidak valid, muat ulang halaman.' });
    leaveCurrent(socket);
    const code = makeCode();
    const room = { code, state: E.newGame(), hostId: msg.pid, sockets: new Map(), botTimer: null, emptySince: null };
    const r = E.addPlayer(room.state, { id: msg.pid, name: msg.name, avatar: msg.avatar });
    if (!r.ok) return reply(cb, r);
    rooms.set(code, room);
    attach(socket, room, msg.pid);
    reply(cb, { ok: true, code });
    broadcast(room);
  });

  socket.on('joinRoom', (msg, cb) => {
    msg = msg || {};
    const code = normCode(msg.code);
    const room = rooms.get(code);
    if (!validPid(msg.pid)) return reply(cb, { ok: false, error: 'ID pemain tidak valid, muat ulang halaman.' });
    if (!room) return reply(cb, { ok: false, error: 'Room ' + (code || '') + ' tidak ditemukan. Cek lagi kodenya.' });
    if (socket.data.code && socket.data.code !== code) leaveCurrent(socket);
    const existing = room.state.players.find((p) => p.id === msg.pid);
    if (existing) {
      existing.connected = true;
      attach(socket, room, msg.pid);
      if (!room.state.players.some((p) => p.id === room.hostId && p.connected)) room.hostId = msg.pid;
      reply(cb, { ok: true, code, rejoined: true });
      return broadcast(room);
    }
    const r = E.addPlayer(room.state, { id: msg.pid, name: msg.name, avatar: msg.avatar });
    if (!r.ok) return reply(cb, r);
    attach(socket, room, msg.pid);
    reply(cb, { ok: true, code });
    broadcast(room);
  });

  socket.on('updateProfile', (msg, cb) => {
    const room = getRoomOf(socket); if (!room) return reply(cb, { ok: false, error: 'Belum masuk room' });
    const r = E.updateProfile(room.state, socket.data.pid, msg && msg.name, msg && msg.avatar);
    reply(cb, r); if (r.ok) broadcast(room);
  });

  socket.on('addBot', (_msg, cb) => {
    const room = getRoomOf(socket); if (!room) return reply(cb, { ok: false, error: 'Belum masuk room' });
    if (room.hostId !== socket.data.pid) return reply(cb, { ok: false, error: 'Hanya host yang bisa menambah Bot' });
    const r = E.addPlayer(room.state, { id: 'bot_' + Math.random().toString(36).slice(2, 10), name: E.nextBotName(room.state), isBot: true });
    reply(cb, r.ok ? { ok: true } : r); if (r.ok) broadcast(room);
  });

  socket.on('kick', (msg, cb) => {
    const room = getRoomOf(socket); if (!room) return reply(cb, { ok: false, error: 'Belum masuk room' });
    if (room.hostId !== socket.data.pid) return reply(cb, { ok: false, error: 'Hanya host yang bisa mengeluarkan pemain' });
    const pid = msg && msg.pid;
    if (pid === socket.data.pid) return reply(cb, { ok: false, error: 'Host tidak bisa mengeluarkan diri sendiri' });
    const r = E.removePlayer(room.state, pid);
    if (r.ok) {
      const sid = room.sockets.get(pid);
      room.sockets.delete(pid);
      if (sid) {
        const s2 = io.sockets.sockets.get(sid);
        if (s2) { s2.leave(room.code); s2.data.code = null; s2.emit('kicked'); }
      }
      broadcast(room);
    }
    reply(cb, r);
  });

  socket.on('start', (_msg, cb) => {
    const room = getRoomOf(socket); if (!room) return reply(cb, { ok: false, error: 'Belum masuk room' });
    if (room.hostId !== socket.data.pid) return reply(cb, { ok: false, error: 'Hanya host yang bisa memulai' });
    const r = E.startGame(room.state);
    reply(cb, r); if (r.ok) broadcast(room);
  });

  socket.on('restart', (_msg, cb) => {
    const room = getRoomOf(socket); if (!room) return reply(cb, { ok: false, error: 'Belum masuk room' });
    if (room.hostId !== socket.data.pid) return reply(cb, { ok: false, error: 'Hanya host yang bisa memulai ulang' });
    if (room.state.phase !== 'ended') return reply(cb, { ok: false, error: 'Permainan belum selesai' });
    E.resetToLobby(room.state);
    if (!room.state.players.some((p) => p.id === room.hostId)) pickNewHost(room);
    reply(cb, { ok: true }); broadcast(room);
  });

  socket.on('action', (a, cb) => {
    const room = getRoomOf(socket); if (!room) return reply(cb, { ok: false, error: 'Belum masuk room' });
    const r = E.act(room.state, socket.data.pid, a);
    reply(cb, r); if (r.ok) broadcast(room);
  });

  socket.on('leaveRoom', (_msg, cb) => { leaveCurrent(socket, true); reply(cb, { ok: true }); });

  socket.on('disconnect', () => leaveCurrent(socket, false));
});

// explicit = pemain menekan tombol Keluar; false = koneksi terputus (bisa kembali)
function leaveCurrent(socket, explicit) {
  const room = getRoomOf(socket);
  if (!room) return;
  const pid = socket.data.pid;
  if (room.sockets.get(pid) !== socket.id) { socket.leave(room.code); socket.data.code = null; return; }
  room.sockets.delete(pid);
  socket.leave(room.code);
  socket.data.code = null;
  const s = room.state;
  const p = s.players.find((x) => x.id === pid);
  if (p) {
    if (s.phase === 'lobby' && explicit) E.removePlayer(s, pid);
    else p.connected = false;
  }
  if (room.hostId === pid) pickNewHost(room);
  if (!humans(room).some((h) => h.connected)) room.emptySince = Date.now();
  if (!humans(room).length) { clearTimeout(room.botTimer); rooms.delete(room.code); return; }
  broadcast(room);
}

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (room.emptySince && now - room.emptySince > ROOM_TTL) { clearTimeout(room.botTimer); rooms.delete(code); }
  }
}, 60 * 1000);

server.listen(PORT, () => {
  console.log('\n  WNI Simulator: Board Game Satir +62');
  console.log('  Server berjalan di  http://localhost:' + PORT);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list || []) {
      if (ni.family === 'IPv4' && !ni.internal) console.log('  Satu Wi-Fi/LAN:     http://' + ni.address + ':' + PORT);
    }
  }
  console.log('');
});
