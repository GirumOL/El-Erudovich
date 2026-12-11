const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const QRCode = require('qrcode');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingTimeout: 60000, pingInterval: 25000 });

const PORT = process.env.PORT || 3000;
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.status(200).json({ ok: true, rooms: rooms.size }));

const rawQuestions = JSON.parse(fs.readFileSync(path.join(__dirname, 'preguntas.json'), 'utf8'));

const ALL_THEMES = [
  { id: 'CINE_SERIES', label: '🎬 Cine y Series' },
  { id: 'MUSICA', label: '🎵 Música' },
  { id: 'ARGENTINA', label: '🇦🇷 Cultura Argentina' },
  { id: 'DEPORTES', label: '⚽ Deportes' },
  { id: 'CULTURA_POP', label: '📺 TV y Cultura Pop' },
  { id: 'HISTORIA_MUNDO', label: '🌍 Historia y Geografía' },
  { id: 'CIENCIA_TECH', label: '🔬 Ciencia y Tecnología' },
  { id: 'LITERATURA_ARTE', label: '🎨 Arte y Literatura' },
  { id: 'GASTRONOMIA_VIDA', label: '🍷 Gastronomía y Costumbres' },
  { id: 'GAMING_ACTUAL', label: '🎮 Gaming y Siglo XXI' }
];

const ALL_DIFFICULTIES = [
  { id: 1, label: '★☆☆☆ Básica' },
  { id: 2, label: '★★☆☆ Intermedia' },
  { id: 3, label: '★★★☆ Difícil' },
  { id: 4, label: '★★★★ Experta' }
];

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

// Pasadizos pensados para el tablero serpenteante de 6 filas
const PASADIZOS = [
  { id: 'P1', start: 5, end: 18 },
  { id: 'P2', start: 14, end: 25 },
  { id: 'P3', start: 27, end: 38 }
];

// Denominaciones exactas del diseño El Erudovich ($50..$300, Inicio $500)
const BOARD = [
  { id: 0,  category: 'INICIO',       maxBet: 500, special: 'INICIO' },
  { id: 1,  category: 'APROXIMACION', maxBet: 150, special: 'E' },
  { id: 2,  category: 'ASOCIACION',   maxBet: 300, special: null },
  { id: 3,  category: 'SECUENCIA',    maxBet: 200, special: null },
  { id: 4,  category: 'EN_COMUN',     maxBet: 50,  special: null },
  { id: 5,  category: 'APROXIMACION', maxBet: 200, special: 'S' }, // Inicio P1 -> 18
  { id: 6,  category: 'ASOCIACION',   maxBet: 100, special: null },

  { id: 7,  category: 'EN_COMUN',     maxBet: 50,  special: 'E' },
  { id: 8,  category: 'ASOCIACION',   maxBet: 150, special: null },
  { id: 9,  category: 'SECUENCIA',    maxBet: 100, special: null },
  { id: 10, category: 'APROXIMACION', maxBet: 250, special: null },
  { id: 11, category: 'SECUENCIA',    maxBet: 150, special: 'S' },
  { id: 12, category: 'ASOCIACION',   maxBet: 100, special: null },
  { id: 13, category: 'APROXIMACION', maxBet: 50,  special: null },

  { id: 14, category: 'EN_COMUN',     maxBet: 100, special: null }, // Inicio P2 -> 25
  { id: 15, category: 'ASOCIACION',   maxBet: 200, special: 'E' },
  { id: 16, category: 'SECUENCIA',    maxBet: 50,  special: null },
  { id: 17, category: 'APROXIMACION', maxBet: 150, special: null },
  { id: 18, category: 'EN_COMUN',     maxBet: 300, special: 'S' }, // Fin P1 <- 5
  { id: 19, category: 'ASOCIACION',   maxBet: 250, special: null },

  { id: 20, category: 'ASOCIACION',   maxBet: 150, special: null },
  { id: 21, category: 'SECUENCIA',    maxBet: 100, special: 'S' },
  { id: 22, category: 'APROXIMACION', maxBet: 200, special: null },
  { id: 23, category: 'ASOCIACION',   maxBet: 50,  special: null },
  { id: 24, category: 'EN_COMUN',     maxBet: 150, special: 'E' },
  { id: 25, category: 'SECUENCIA',    maxBet: 100, special: null }, // Fin P2 <- 14

  { id: 26, category: 'APROXIMACION', maxBet: 250, special: null },
  { id: 27, category: 'SECUENCIA',    maxBet: 150, special: null }, // Inicio P3 -> 38
  { id: 28, category: 'ASOCIACION',   maxBet: 200, special: 'S' },
  { id: 29, category: 'EN_COMUN',     maxBet: 50,  special: null },
  { id: 30, category: 'APROXIMACION', maxBet: 150, special: null },
  { id: 31, category: 'SECUENCIA',    maxBet: 200, special: 'E' },
  { id: 32, category: 'ASOCIACION',   maxBet: 100, special: null },

  { id: 33, category: 'SECUENCIA',    maxBet: 50,  special: null },
  { id: 34, category: 'EN_COMUN',     maxBet: 250, special: 'S' },
  { id: 35, category: 'APROXIMACION', maxBet: 100, special: null },
  { id: 36, category: 'SECUENCIA',    maxBet: 50,  special: 'E' },
  { id: 37, category: 'ASOCIACION',   maxBet: 150, special: null },
  { id: 38, category: 'EN_COMUN',     maxBet: 200, special: null }, // Fin P3 <- 27
  { id: 39, category: 'ASOCIACION',   maxBet: 200, special: null }
];

const LUCKY_CARD_TEMPLATES = [
  { type: 'MONEDA_GRATIS', titulo: 'Moneda "El Erudovich"', desc: '¡Conseguís 1 moneda gratis al instante!', when: 'MY_TURN' },
  { type: 'BANCO_500', titulo: 'Beca de Cultura', desc: 'Cobrás $500 del banco.', when: 'MY_TURN' },
  { type: 'BANCO_300', titulo: 'Premio Ingenio', desc: 'Cobrás $300 del banco.', when: 'MY_TURN' },
  { type: 'COBRAR_RIVAL_300', titulo: 'Impuesto al Líder', desc: 'El rival con más dinero te paga $300.', when: 'MY_TURN' },
  { type: 'CAMBIAR_CATEGORIA', titulo: 'Cambio de Rumbo', desc: 'Cambiás la modalidad de tu casillero antes de la pregunta.', when: 'BEFORE_QUESTION' },
  { type: 'DOBLE_POZO', titulo: 'Apuesta Maestra', desc: 'Si acertás la pregunta, el banco te suma un extra igual a tu apuesta.', when: 'BEFORE_QUESTION' },
  { type: 'ESCUDO', titulo: 'Red de Contención', desc: 'Si fallás esta pregunta, el banco te devuelve tu apuesta.', when: 'BEFORE_QUESTION' },
  { type: 'REPETIR_DADOS', titulo: 'Segunda Oportunidad', desc: 'Volvés a tirar los dados y movés de nuevo (antes de apostar).', when: 'BEFORE_QUESTION' }
];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do { code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join(''); } while (rooms.has(code));
  return code;
}

function createRoomObject(roomId) {
  const room = { roomId, updatedAt: Date.now(), questionDecks: {}, luckyDeck: [], state: null };
  resetRoomState(room);
  rooms.set(roomId, room);
  return room;
}

function buildOrderedDeck(list, order) {
  if (order === 'RANDOM') return shuffle(list);
  const tiers = order === 'DESC' ? [4, 3, 2, 1] : [1, 2, 3, 4];
  const buckets = {};
  tiers.forEach(d => { buckets[d] = shuffle(list.filter(q => q.dificultad === d)); });
  const ordered = [];
  let added = true;
  while (added) {
    added = false;
    for (const t of tiers) {
      for (let k = 0; k < 2; k++) {
        if (buckets[t].length > 0) { ordered.push(buckets[t].pop()); added = true; }
      }
    }
  }
  return ordered.reverse();
}

function getFilteredPool(mod, themes, diffs) {
  let pool = rawQuestions[mod].filter(q => themes.includes(q.tema) && diffs.includes(q.dificultad));
  if (pool.length === 0) pool = rawQuestions[mod].filter(q => themes.includes(q.tema));
  if (pool.length === 0) pool = rawQuestions[mod];
  return pool;
}

function initDecks(room, selectedThemes, selectedDifficulties, difficultyOrder) {
  const themes = selectedThemes && selectedThemes.length > 0 ? selectedThemes : ALL_THEMES.map(t => t.id);
  const diffs = selectedDifficulties && selectedDifficulties.length > 0 ? selectedDifficulties : [1, 2, 3, 4];
  const order = difficultyOrder || 'ASC';
  ['SECUENCIA', 'ASOCIACION', 'EN_COMUN', 'APROXIMACION'].forEach(mod => {
    room.questionDecks[mod] = buildOrderedDeck(getFilteredPool(mod, themes, diffs), order);
  });
  room.luckyDeck = shuffle([
    ...LUCKY_CARD_TEMPLATES, ...LUCKY_CARD_TEMPLATES,
    LUCKY_CARD_TEMPLATES[0], LUCKY_CARD_TEMPLATES[1], LUCKY_CARD_TEMPLATES[5], LUCKY_CARD_TEMPLATES[6]
  ]).map((c, idx) => ({ ...c, uid: `lucky_${idx}_${Date.now()}_${Math.random()}` }));
}

function resetRoomState(room) {
  const selectedThemes = room.state?.selectedThemes || ALL_THEMES.map(t => t.id);
  const selectedDifficulties = room.state?.selectedDifficulties || [1, 2, 3, 4];
  const difficultyOrder = room.state?.difficultyOrder || 'ASC';
  initDecks(room, selectedThemes, selectedDifficulties, difficultyOrder);
  room.state = {
    roomId: room.roomId, started: false, winnerId: null, phase: 'LOBBY',
    selectedThemes, availableThemes: ALL_THEMES,
    selectedDifficulties, availableDifficulties: ALL_DIFFICULTIES, difficultyOrder,
    teams: [], turnTeamIndex: 0, consecutiveTurns: 0,
    lastDice: null, lastRollInfo: null, rollSeq: 0, questionSeq: 0, luckySeq: 0,
    pot: 0, aproximacionRemainder: 0, betAmount: 0, rivalTeamId: null,
    activeCategory: null, currentQuestion: null, aproxGuesses: {}, aproxResult: null,
    canBuyCoinThisTurn: false, boughtCoinThisTurn: false, pendingNextStepAfterBuy: null,
    activeEffects: { shield: false, doublePrize: false }, justDrewLuckyCard: null,
    lastSound: null, logs: [`¡Mesa ${room.roomId} lista! Escaneen el QR para sumarse.`]
  };
}

function drawQuestion(room, category) {
  const s = room.state;
  if (!room.questionDecks[category] || room.questionDecks[category].length === 0) {
    room.questionDecks[category] = buildOrderedDeck(
      getFilteredPool(category, s.selectedThemes, s.selectedDifficulties),
      s.difficultyOrder
    );
  }
  s.questionSeq += 1;
  return room.questionDecks[category].pop();
}

function drawLuckyCard(room) {
  if (room.luckyDeck.length === 0) {
    room.luckyDeck = shuffle(LUCKY_CARD_TEMPLATES).map((c, idx) => ({ ...c, uid: `lucky_re_${idx}_${Date.now()}` }));
  }
  room.state.luckySeq += 1;
  return room.luckyDeck.pop();
}

function addLog(room, msg) {
  room.updatedAt = Date.now();
  room.state.logs.unshift(msg);
  if (room.state.logs.length > 30) room.state.logs.pop();
}

function getActiveTeams(room) { return room.state.teams.filter(t => !t.eliminated); }
function getCurrentTeam(room) { return room.state.teams[room.state.turnTeamIndex] || null; }

function checkWinner(room) {
  const s = room.state;
  const winner = s.teams.find(t => !t.eliminated && t.monedas >= 4);
  if (winner) {
    s.winnerId = winner.id; s.phase = 'GAME_OVER'; s.lastSound = 'win';
    addLog(room, `🏆 ¡${winner.name} consiguió 4 monedas y GANÓ EL ERUDOVICH!`);
    return true;
  }
  const active = getActiveTeams(room);
  if (s.started && active.length === 1) {
    s.winnerId = active[0].id; s.phase = 'GAME_OVER'; s.lastSound = 'win';
    addLog(room, `🏆 ¡${active[0].name} es el último equipo en pie y GANA EL JUEGO!`);
    return true;
  }
  return false;
}

function advanceTurnToNextTeam(room) {
  if (checkWinner(room)) return;
  const s = room.state;
  const total = s.teams.length;
  let nextIdx = (s.turnTeamIndex + 1) % total;
  let guard = 0;
  while (s.teams[nextIdx].eliminated && guard < total) { nextIdx = (nextIdx + 1) % total; guard++; }
  s.turnTeamIndex = nextIdx;
  s.consecutiveTurns = 0;
  prepareTurnStart(room);
}

function prepareTurnStart(room) {
  const s = room.state;
  s.phase = 'TIRAR_DADOS'; s.pot = 0; s.betAmount = 0; s.rivalTeamId = null;
  s.activeCategory = null; s.currentQuestion = null; s.aproxGuesses = {};
  s.aproxResult = null; s.canBuyCoinThisTurn = false; s.boughtCoinThisTurn = false;
  s.pendingNextStepAfterBuy = null; s.activeEffects = { shield: false, doublePrize: false };
  s.justDrewLuckyCard = null;
  const team = getCurrentTeam(room);
  if (team && team.plata <= 0 && team.monedas <= 0) {
    team.eliminated = true;
    addLog(room, `💀 ${team.name} se quedó sin dinero ni monedas y queda eliminado.`);
    advanceTurnToNextTeam(room);
  }
}

function evaluateLanding(room, team, newPos, passedStart) {
  const s = room.state;
  if (passedStart) {
    let collected = 0;
    s.teams.forEach(other => {
      if (other.id !== team.id && !other.eliminated) {
        const pay = Math.min(500, other.plata);
        other.plata -= pay; collected += pay;
      }
    });
    team.plata += collected; team.monedas += 1; s.lastSound = 'coin';
    addLog(room, `🌟 ¡${team.name} pasó por Inicio! Cobró $${collected} de rivales y ganó 1 moneda.`);
    if (checkWinner(room)) return;
  }
  const tile = BOARD[newPos];
  s.canBuyCoinThisTurn = tile.special === 'E';
  s.boughtCoinThisTurn = false;
  s.activeCategory = tile.category === 'INICIO' ? null : tile.category;
  s.justDrewLuckyCard = null;
  if (tile.special === 'S') {
    const card = drawLuckyCard(room);
    team.cartasSuerte.push(card);
    s.justDrewLuckyCard = { teamId: team.id, card };
    addLog(room, `🍀 ${team.name} cayó en Suerte y sacó "${card.titulo}".`);
  }
  s.phase = 'DEFINIR_APUESTA';
}

function finishQuestionStep(room, continueTurn) {
  if (checkWinner(room)) return;
  const s = room.state;
  const team = getCurrentTeam(room);
  if (s.canBuyCoinThisTurn && !s.boughtCoinThisTurn && team.plata >= 1000) {
    s.phase = 'POST_PREGUNTA_COMPRA';
    s.pendingNextStepAfterBuy = continueTurn ? 'SAME_TEAM' : 'NEXT_TEAM';
    return;
  }
  proceedAfterOptionalBuy(room, continueTurn);
}

function proceedAfterOptionalBuy(room, continueTurn) {
  if (checkWinner(room)) return;
  const s = room.state;
  if (continueTurn && s.consecutiveTurns < 3) prepareTurnStart(room);
  else {
    if (continueTurn && s.consecutiveTurns >= 3) addLog(room, `⏱️ ${getCurrentTeam(room).name} completó 3 preguntas seguidas; pasa el turno.`);
    advanceTurnToNextTeam(room);
  }
}

function countMatchingQuestions(themes, diffs) {
  let total = 0;
  ['SECUENCIA', 'ASOCIACION', 'EN_COMUN', 'APROXIMACION'].forEach(mod => {
    total += rawQuestions[mod].filter(q => themes.includes(q.tema) && diffs.includes(q.dificultad)).length;
  });
  return total;
}

function buildBoardPayload(room) {
  const s = room.state;
  const safeQuestion = s.currentQuestion ? {
    id: s.currentQuestion.id, tema: s.currentQuestion.tema,
    dificultad: s.currentQuestion.dificultad, rango: s.currentQuestion.rango,
    consigna: s.currentQuestion.consigna,
    items: s.currentQuestion.items || null, colA: s.currentQuestion.colA || null,
    colB: s.currentQuestion.colB || null, unidad: s.currentQuestion.unidad || null
  } : null;
  return {
    ...s, currentQuestion: safeQuestion, board: BOARD, pasadizos: PASADIZOS,
    aproxSubmittedIds: Object.keys(s.aproxGuesses),
    activeQuestionCount: countMatchingQuestions(s.selectedThemes, s.selectedDifficulties)
  };
}

function buildPhonePayload(room, teamId) {
  const s = room.state;
  const isRival = teamId && s.rivalTeamId === teamId;
  const base = buildBoardPayload(room);
  if (isRival && s.phase === 'PREGUNTA' && s.currentQuestion) {
    base.currentQuestion = s.currentQuestion;
    base.isRivalReader = true;
  } else {
    base.isRivalReader = false;
  }
  return base;
}

function broadcastRoom(room) {
  room.updatedAt = Date.now();
  io.to(`board:${room.roomId}`).emit('state', buildBoardPayload(room));
  for (const [, socket] of io.sockets.sockets) {
    if (socket.data.role === 'phone' && socket.data.roomId === room.roomId) {
      socket.emit('state', buildPhonePayload(room, socket.data.teamId));
    }
  }
  room.state.lastSound = null;
}

async function generateJoinPayload(roomId, origin, hostname) {
  const isLocal = !hostname || hostname === 'localhost' || hostname === '127.0.0.1';
  const baseUrl = isLocal ? `http://${getLocalIP()}:${PORT}` : origin;
  const joinUrl = `${baseUrl}/play.html?sala=${roomId}`;
  const qrDataUrl = await QRCode.toDataURL(joinUrl, { width: 240, margin: 1 });
  return { roomId, joinUrl, qrDataUrl };
}

setInterval(() => {
  const cutoff = Date.now() - 8 * 60 * 60 * 1000;
  for (const [id, r] of rooms.entries()) { if (r.updatedAt < cutoff) rooms.delete(id); }
}, 30 * 60 * 1000);

io.on('connection', (socket) => {
  socket.on('createRoom', async ({ origin, hostname }) => {
    const code = generateRoomCode();
    const room = createRoomObject(code);
    socket.data.role = 'board'; socket.data.roomId = code;
    socket.join(`board:${code}`);
    socket.emit('roomInfo', await generateJoinPayload(code, origin, hostname));
    socket.emit('state', buildBoardPayload(room));
  });

  socket.on('createDevRoom', ({ teamCount }) => {
    const code = generateRoomCode();
    const room = createRoomObject(code);
    const presets = [
      { name: 'Equipo Rojo', color: '#c44536' },
      { name: 'Equipo Azul', color: '#3d7a82' },
      { name: 'Equipo Verde', color: '#4d8b4a' },
      { name: 'Equipo Ocre', color: '#c88a1e' }
    ];
    const count = Math.max(2, Math.min(4, Number(teamCount) || 2));
    for (let i = 0; i < count; i++) {
      room.state.teams.push({
        id: `dev_t${i + 1}_${Date.now()}`,
        name: presets[i].name, color: presets[i].color,
        plata: 2000, monedas: 0, posicion: 0, cartasSuerte: [], eliminated: false
      });
    }
    room.state.started = true;
    room.state.turnTeamIndex = 0;
    prepareTurnStart(room);
    addLog(room, `🛠️ Modo Desarrollador iniciado (${count} equipos).`);
    socket.emit('devRoomReady', { roomId: code, teams: room.state.teams });
  });

  socket.on('devAction', ({ roomId, action, value }) => {
    const room = rooms.get(String(roomId || '').toUpperCase());
    if (!room) return;
    const team = getCurrentTeam(room);
    if (!team) return;

    if (action === 'MOVE_TO') {
      const targetPos = Math.max(0, Math.min(BOARD.length - 1, Number(value) || 0));
      team.posicion = targetPos;
      room.state.lastDice = [1, 1];
      addLog(room, `🛠️ [DEV] ${team.name} movido al casillero #${targetPos}.`);
      evaluateLanding(room, team, targetPos, targetPos === 0);
    } else if (action === 'ADD_MONEY') {
      team.plata += 1000;
      addLog(room, `🛠️ [DEV] +$1000 para ${team.name}.`);
    } else if (action === 'ADD_COIN') {
      team.monedas += 1;
      room.state.lastSound = 'coin';
      addLog(room, `🛠️ [DEV] +1 moneda para ${team.name}.`);
      checkWinner(room);
    }
    broadcastRoom(room);
  });

  socket.on('attachBoard', async ({ roomId, origin, hostname }) => {
    const cleanCode = String(roomId || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room) return socket.emit('roomNotFound');
    socket.data.role = 'board'; socket.data.roomId = cleanCode;
    socket.join(`board:${cleanCode}`);
    socket.emit('roomInfo', await generateJoinPayload(cleanCode, origin, hostname));
    socket.emit('state', buildBoardPayload(room));
  });

  socket.on('toggleTheme', ({ themeId }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || room.state.started || socket.data.role !== 'board') return;
    const list = room.state.selectedThemes;
    const idx = list.indexOf(themeId);
    if (idx >= 0) { if (list.length > 1) list.splice(idx, 1); } else { list.push(themeId); }
    initDecks(room, list, room.state.selectedDifficulties, room.state.difficultyOrder);
    broadcastRoom(room);
  });

  socket.on('toggleDifficulty', ({ diffId }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || room.state.started || socket.data.role !== 'board') return;
    const list = room.state.selectedDifficulties;
    const idx = list.indexOf(diffId);
    if (idx >= 0) { if (list.length > 1) list.splice(idx, 1); } else { list.push(diffId); }
    initDecks(room, room.state.selectedThemes, list, room.state.difficultyOrder);
    broadcastRoom(room);
  });

  socket.on('setDifficultyOrder', ({ order }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || room.state.started || socket.data.role !== 'board') return;
    if (!['ASC', 'DESC', 'RANDOM'].includes(order)) return;
    room.state.difficultyOrder = order;
    initDecks(room, room.state.selectedThemes, room.state.selectedDifficulties, order);
    broadcastRoom(room);
  });

  socket.on('registerPhone', ({ roomId, teamId }) => {
    const cleanCode = String(roomId || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room) return socket.emit('phoneRoomError', 'No se encontró ninguna mesa con ese código.');
    socket.data.role = 'phone'; socket.data.roomId = cleanCode; socket.data.teamId = teamId || null;
    socket.emit('roomAttached', { roomId: cleanCode });
    socket.emit('state', buildPhonePayload(room, socket.data.teamId));
  });

  socket.on('joinTeam', ({ name, color }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const s = room.state;
    if (s.started) return socket.emit('errorMsg', 'La partida ya comenzó.');
    if (s.teams.length >= 4) return socket.emit('errorMsg', 'Ya hay 4 equipos (máximo).');
    const cleanName = (name || '').trim().slice(0, 18);
    if (!cleanName) return socket.emit('errorMsg', 'Ingresá un nombre para tu equipo.');
    if (s.teams.some(t => t.color === color)) return socket.emit('errorMsg', 'Ese color ya fue elegido.');
    const newTeam = {
      id: `team_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: cleanName, color, plata: 2000, monedas: 0, posicion: 0, cartasSuerte: [], eliminated: false
    };
    s.teams.push(newTeam);
    socket.data.role = 'phone'; socket.data.teamId = newTeam.id;
    addLog(room, `👋 Se sumó "${newTeam.name}".`);
    socket.emit('joinedTeam', { teamId: newTeam.id });
    broadcastRoom(room);
  });

  socket.on('rejoinTeam', ({ teamId }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const found = room.state.teams.find(t => t.id === teamId);
    if (!found) return socket.emit('errorMsg', 'Equipo no encontrado.');
    socket.data.role = 'phone'; socket.data.teamId = found.id;
    socket.emit('joinedTeam', { teamId: found.id });
    broadcastRoom(room);
  });

  socket.on('startGame', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room || room.state.teams.length < 2) return;
    initDecks(room, room.state.selectedThemes, room.state.selectedDifficulties, room.state.difficultyOrder);
    room.state.started = true; room.state.turnTeamIndex = 0;
    prepareTurnStart(room);
    addLog(room, `🚀 ¡Comienza El Erudovich! Empieza ${getCurrentTeam(room).name}.`);
    broadcastRoom(room);
  });

  socket.on('resetGame', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    resetRoomState(room);
    broadcastRoom(room);
  });

  socket.on('rollDice', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const team = getCurrentTeam(room);
    if (!team || socket.data.teamId !== team.id || room.state.phase !== 'TIRAR_DADOS') return;
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const steps = d1 + d2;
    const rawPos = team.posicion + steps;
    const passedStart = rawPos >= BOARD.length;
    const newPos = rawPos % BOARD.length;
    team.posicion = newPos;

    room.state.lastDice = [d1, d2];
    room.state.rollSeq += 1;
    room.state.lastRollInfo = { teamName: team.name, teamColor: team.color, d1, d2, steps, newPos };
    room.state.lastSound = 'dice';

    addLog(room, `🎲 ${team.name} sacó ${d1} + ${d2} = ${steps} (casillero #${newPos}).`);
    evaluateLanding(room, team, newPos, passedStart);
    broadcastRoom(room);
  });

  socket.on('sellCoin', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const team = room.state.teams.find(t => t.id === socket.data.teamId);
    if (!team || team.eliminated || team.monedas <= 0) return;
    team.monedas -= 1; team.plata += 1000;
    addLog(room, `💱 ${team.name} vendió 1 moneda al banco por $1000.`);
    broadcastRoom(room);
  });

  socket.on('buyCoin', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const team = getCurrentTeam(room); const s = room.state;
    if (!team || socket.data.teamId !== team.id) return;
    if (!s.canBuyCoinThisTurn || s.boughtCoinThisTurn) return;
    if (team.plata < 1000) return socket.emit('errorMsg', 'Necesitás $1000 para comprar la moneda.');
    team.plata -= 1000; team.monedas += 1; s.boughtCoinThisTurn = true; s.lastSound = 'coin';
    addLog(room, `🪙 ¡${team.name} compró 1 moneda por $1000!`);
    if (checkWinner(room)) return broadcastRoom(room);
    if (s.phase === 'POST_PREGUNTA_COMPRA') proceedAfterOptionalBuy(room, s.pendingNextStepAfterBuy === 'SAME_TEAM');
    broadcastRoom(room);
  });

  socket.on('skipPostBuy', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const team = getCurrentTeam(room);
    if (!team || socket.data.teamId !== team.id || room.state.phase !== 'POST_PREGUNTA_COMPRA') return;
    proceedAfterOptionalBuy(room, room.state.pendingNextStepAfterBuy === 'SAME_TEAM');
    broadcastRoom(room);
  });

  socket.on('useLuckyCard', ({ cardUid, chosenCategory }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const team = getCurrentTeam(room); const s = room.state;
    if (!team || socket.data.teamId !== team.id) return;
    const idx = team.cartasSuerte.findIndex(c => c.uid === cardUid);
    if (idx === -1) return;
    const card = team.cartasSuerte[idx];
    if (card.when === 'BEFORE_QUESTION' && s.phase !== 'DEFINIR_APUESTA') return socket.emit('errorMsg', 'Usala antes de sacar la pregunta.');
    if (card.when === 'MY_TURN' && !['TIRAR_DADOS', 'DEFINIR_APUESTA'].includes(s.phase)) return socket.emit('errorMsg', 'Usala durante tu turno antes de la pregunta.');
    team.cartasSuerte.splice(idx, 1);

    if (card.type === 'MONEDA_GRATIS') { team.monedas += 1; s.lastSound = 'coin'; addLog(room, `🍀 ${team.name} usó "${card.titulo}" y ganó 1 moneda!`); checkWinner(room); }
    else if (card.type === 'BANCO_500') { team.plata += 500; addLog(room, `🍀 ${team.name} usó "${card.titulo}" (+$500).`); }
    else if (card.type === 'BANCO_300') { team.plata += 300; addLog(room, `🍀 ${team.name} usó "${card.titulo}" (+$300).`); }
    else if (card.type === 'COBRAR_RIVAL_300') {
      const rivals = getActiveTeams(room).filter(t => t.id !== team.id).sort((a, b) => b.plata - a.plata);
      if (rivals.length > 0) { const pay = Math.min(300, rivals[0].plata); rivals[0].plata -= pay; team.plata += pay; addLog(room, `🍀 ${team.name} cobró $${pay} a ${rivals[0].name}.`); }
    } else if (card.type === 'CAMBIAR_CATEGORIA') {
      if (['SECUENCIA', 'ASOCIACION', 'EN_COMUN', 'APROXIMACION'].includes(chosenCategory)) { s.activeCategory = chosenCategory; addLog(room, `🍀 ${team.name} cambió la modalidad a ${chosenCategory}.`); }
    } else if (card.type === 'DOBLE_POZO') { s.activeEffects.doublePrize = true; addLog(room, `🍀 ${team.name} activó "Apuesta Maestra".`); }
    else if (card.type === 'ESCUDO') { s.activeEffects.shield = true; addLog(room, `🍀 ${team.name} activó "Red de Contención".`); }
    else if (card.type === 'REPETIR_DADOS') { s.phase = 'TIRAR_DADOS'; addLog(room, `🍀 ${team.name} vuelve a tirar los dados!`); }
    broadcastRoom(room);
  });

  socket.on('confirmBet', ({ rivalId, betAmount, chosenCategory }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const team = getCurrentTeam(room); const s = room.state;
    if (!team || socket.data.teamId !== team.id || s.phase !== 'DEFINIR_APUESTA') return;
    const tile = BOARD[team.posicion];
    const category = tile.special === 'INICIO' ? (chosenCategory || 'SECUENCIA') : (s.activeCategory || tile.category);
    s.activeCategory = category;
    let cleanBet = Math.max(0, Math.min(Number(betAmount) || 0, tile.maxBet, team.plata));

    if (category === 'APROXIMACION') {
      let totalPot = 0;
      getActiveTeams(room).forEach(t => { const contrib = Math.min(cleanBet, t.plata); t.plata -= contrib; totalPot += contrib; });
      s.betAmount = cleanBet; s.pot = totalPot; s.rivalTeamId = null;
      s.currentQuestion = drawQuestion(room, 'APROXIMACION');
      s.aproxGuesses = {}; s.aproxResult = null; s.consecutiveTurns += 1; s.phase = 'APROXIMACION_RESPUESTAS';
      addLog(room, `🟡 ¡Aproximación! Todos apostaron hasta $${cleanBet}. Pozo: $${totalPot + s.aproximacionRemainder}.`);
    } else {
      const rival = getActiveTeams(room).find(t => t.id === rivalId && t.id !== team.id);
      if (!rival) return socket.emit('errorMsg', 'Elegí un rival válido.');
      cleanBet = Math.min(cleanBet, rival.plata);
      team.plata -= cleanBet; rival.plata -= cleanBet;
      s.betAmount = cleanBet; s.pot = cleanBet * 2; s.rivalTeamId = rival.id;
      s.currentQuestion = drawQuestion(room, category);
      s.consecutiveTurns += 1; s.phase = 'PREGUNTA';
      addLog(room, `⚔️ ${team.name} retó a ${rival.name} (${category}) por $${cleanBet}.`);
    }
    broadcastRoom(room);
  });

  socket.on('judgeQuestion', ({ correct }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const s = room.state;
    if (s.phase !== 'PREGUNTA' || socket.data.teamId !== s.rivalTeamId) return;
    const team = getCurrentTeam(room);
    const rival = s.teams.find(t => t.id === s.rivalTeamId);
    const tile = BOARD[team.posicion];

    if (correct) {
      let winAmount = s.pot;
      if (s.activeEffects.doublePrize) { winAmount += s.betAmount; addLog(room, `✨ ¡Bonus Apuesta Maestra: +$${s.betAmount}!`); }
      team.plata += winAmount; s.lastSound = 'good';
      addLog(room, `✅ ¡${team.name} acertó y ganó $${winAmount}!`);
      const startP = PASADIZOS.find(p => p.start === tile.id);
      if (startP) { team.posicion = startP.end; addLog(room, `🚀 ¡Pasadizo! ${team.name} saltó del #${startP.start} al #${startP.end}.`); }
      finishQuestionStep(room, true);
    } else {
      rival.plata += s.pot;
      if (s.activeEffects.shield && s.betAmount > 0) { team.plata += s.betAmount; addLog(room, `🛡️ Red de Contención: ${team.name} recuperó $${s.betAmount}.`); }
      s.lastSound = 'bad';
      addLog(room, `❌ ${team.name} falló. ${rival.name} ganó $${s.pot}.`);
      const endP = PASADIZOS.find(p => p.end === tile.id);
      if (endP) { team.posicion = endP.start; addLog(room, `🕳️ ${team.name} cayó por el pasadizo al #${endP.start}.`); }
      finishQuestionStep(room, false);
    }
    broadcastRoom(room);
  });

  socket.on('submitAprox', ({ value }) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || room.state.phase !== 'APROXIMACION_RESPUESTAS') return;
    const s = room.state;
    const team = getActiveTeams(room).find(t => t.id === socket.data.teamId);
    if (!team) return;
    const num = Number(String(value).replace(',', '.'));
    if (Number.isNaN(num)) return socket.emit('errorMsg', 'Ingresá un número válido.');
    s.aproxGuesses[team.id] = num;
    const active = getActiveTeams(room);

    if (active.every(t => s.aproxGuesses[t.id] !== undefined)) {
      const target = s.currentQuestion.respuestaNumero;
      let minDiff = Infinity;
      active.forEach(t => { const diff = Math.abs(s.aproxGuesses[t.id] - target); if (diff < minDiff) minDiff = diff; });
      const winners = active.filter(t => Math.abs(Math.abs(s.aproxGuesses[t.id] - target) - minDiff) < 1e-9);
      const totalPool = s.pot + s.aproximacionRemainder;
      let share = 0; let newRemainder = 0;
      if (winners.length === 1) { share = totalPool; winners[0].plata += share; }
      else { share = Math.floor(totalPool / winners.length / 50) * 50; newRemainder = totalPool - share * winners.length; winners.forEach(w => { w.plata += share; }); }
      s.aproximacionRemainder = newRemainder;
      const currentTeam = getCurrentTeam(room);
      const currentTeamWon = winners.some(w => w.id === currentTeam.id);
      s.aproxResult = {
        target, unidad: s.currentQuestion.unidad,
        guesses: active.map(t => ({ id: t.id, name: t.name, color: t.color, guess: s.aproxGuesses[t.id], isWinner: winners.some(w => w.id === t.id) })),
        totalPool, share, newRemainder, currentTeamWon
      };
      s.lastSound = currentTeamWon ? 'good' : 'coin';
      addLog(room, `🎯 Aproximación (${target} ${s.currentQuestion.unidad}): Ganó ${winners.map(w => w.name).join(' y ')} ($${share}).`);
      const tile = BOARD[currentTeam.posicion];
      if (currentTeamWon) { const startP = PASADIZOS.find(p => p.start === tile.id); if (startP) { currentTeam.posicion = startP.end; addLog(room, `🚀 ¡${currentTeam.name} avanzó por pasadizo al #${startP.end}!`); } }
      else { const endP = PASADIZOS.find(p => p.end === tile.id); if (endP) { currentTeam.posicion = endP.start; addLog(room, `🕳️ ¡${currentTeam.name} retrocedió al #${endP.start}!`); } }
      s.phase = 'APROXIMACION_REVELADA';
    }
    broadcastRoom(room);
  });

  socket.on('continueAfterAprox', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const team = getCurrentTeam(room);
    if (!team || socket.data.teamId !== team.id || room.state.phase !== 'APROXIMACION_REVELADA') return;
    finishQuestionStep(room, Boolean(room.state.aproxResult && room.state.aproxResult.currentTeamWon));
    broadcastRoom(room);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🎲 El Erudovich v4.0 corriendo en puerto ${PORT}`);
});