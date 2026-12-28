'use strict';
var MG_ROUND = { catch: 32, fish: 34, simon: 110 }; // длительности раундов, сек
var HINTS = {
  catch: 'За еду получишь 1 очко, за бомбу потеряешь 2.',
  fish: 'Нажми, когда ползунок окажется в зелёной зоне.',
  simon: 'Повтори порядок вспышек.',
};
var STAT_TITLES = { p: 'Сила', iq: 'Ум', ch: 'Харизма' };
var GAME_ICO = { catch: 'apple.png', fish: 'fish.png', simon: 'potion.png' };
var G = null; // активная сессия мини-игры

function gameMeta(id) {
  return (
    (META.games || []).filter(function (g) {
      return g.id === id;
    })[0] || null
  );
}

function startGame(g) {
  if (G || !pet) return;
  doAction('game_start', g.id, (data) => {
    if (data.state.round_started) openGame(g);
    else toast(data.message);
  });
}

function fitCanvas(c) {
  var dpr = window.devicePixelRatio || 1;
  var r = c.parentNode.getBoundingClientRect();
  c._w = Math.max(200, Math.round(r.width));
  c._h = Math.max(200, Math.round(r.height));
  c.width = Math.round(c._w * dpr);
  c.height = Math.round(c._h * dpr);
  c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
}

function openGame(g) {
  setOverlay('gameOverlay', true);
  $('gTitle').textContent = titleOnly(g.title);
  $('gHint').textContent = HINTS[g.id] || '';
  $('gScore').textContent = '0';
  $('gTime').textContent = '—';
  $('gResult').hidden = true;
  $('gMsg').textContent = 'Не удалось подтвердить результат. Проверь соединение.';
  var c = $('gCanvas');
  fitCanvas(c);
  G = {
    id: g.id,
    meta: g,
    score: 0,
    t0: Date.now(),
    last: Date.now(),
    raf: 0,
    done: false,
    w: c._w,
    h: c._h,
    ctx: c.getContext('2d'),
  };
  STARTS[g.id]();
  G.raf = requestAnimationFrame(gLoop);
  hap('medium');
}

function gLoop() {
  if (!G || G.done) return;
  var now = Date.now();
  var t = (now - G.t0) / 1000;
  var dt = Math.min(0.06, (now - G.last) / 1000);
  G.last = now;
  var round = MG_ROUND[G.id] || 30;
  if (t >= round) {
    finishGame();
    return;
  }
  TICKS[G.id](t, dt);
  DRAWS[G.id](t);
  $('gScore').textContent = G.score;
  $('gTime').textContent =
    G.id === 'simon'
      ? '' + Math.floor(t) + ' с, раунд ' + (G.seq ? G.seq.length : 1)
      : '' + Math.max(0, Math.ceil(round - t)) + 'с';
  G.raf = requestAnimationFrame(gLoop);
}

function finishGame() {
  if (!G || G.done) return;
  G.done = true;
  cancelAnimationFrame(G.raf);
  const game = G;
  const wait = Math.max(0, META.care.round_min * 1000 + 250 - (Date.now() - game.t0));
  $('gTime').textContent = '…';
  function countdown() {
    const seconds = Math.ceil((game.t0 + META.care.round_min * 1000 - Date.now()) / 1000);
    $('gHint').textContent =
      seconds > 0
        ? 'Результат через ' + seconds + ' с. Можно выйти без награды.'
        : 'Сохраняем результат…';
  }
  countdown();
  game.countdown = setInterval(countdown, 500);
  game.timer = setTimeout(async () => {
    if (G !== game) return;
    clearInterval(game.countdown);
    const duration = Math.round((Date.now() - game.t0) / 1000);
    await doAction('game_end', [game.id, game.score, duration].join(':'), (data) => {
      $('gMsg').textContent = data.message;
      if (data.state.rev > data.previous) hap('success');
    });
    if (G !== game) return;
    $('gHint').textContent = '';
    $('sheet').close();
    $('gResult').hidden = false;
  }, wait);
}

function closeGame(force) {
  if (!G) return;
  if (!force && $('gResult').hidden) {
    if (busy) return;
    const game = G;
    choose('Прервать раунд?', [
      [
        'Выйти',
        'Награды не будет. Энергия сохранится.',
        () => {
          if (G === game && !busy) closeGame(true);
        },
      ],
    ]);
    return;
  }
  clearInterval(G.countdown);
  clearTimeout(G.timer);
  cancelAnimationFrame(G.raf);
  G = null;
  setOverlay('gameOverlay', false);
  if (pet) renderGames(pet);
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/* --- Ловилка: корзина следует за пальцем, еда падает сверху --- */
function startCatch() {
  G.bx = G.w / 2;
  G.bw = Math.min(96, Math.max(64, G.w * 0.24));
  G.items = [];
  G.spawnIn = 0.4;
}
function tickCatch(t, dt) {
  G.spawnIn -= dt;
  if (G.spawnIn <= 0) {
    G.spawnIn = Math.max(0.34, 0.72 - G.score * 0.012);
    var kinds = ['apple', 'fish', 'cake'];
    G.items.push({
      x: 24 + Math.random() * (G.w - 48),
      y: -24,
      v: Math.min(280, 120 + G.score * 5 + Math.random() * 50),
      e: Math.random() < 0.14 ? 'bomb' : kinds[Math.floor(Math.random() * kinds.length)],
    });
  }
  var catchY = G.h - 56;
  for (var i = G.items.length - 1; i >= 0; i--) {
    var it = G.items[i];
    it.y += it.v * dt;
    if (it.y > catchY - 6 && it.y < catchY + 28 && Math.abs(it.x - G.bx) < G.bw / 2 + 12) {
      G.items.splice(i, 1);
      G.score = Math.max(0, Math.min(G.meta.score_cap, G.score + (it.e === 'bomb' ? -2 : 1)));
      hap(it.e === 'bomb' ? 'warning' : 'light');
    } else if (it.y > G.h + 30) {
      G.items.splice(i, 1);
    }
  }
}
const gameImages = new Map();
function drawIcon(ctx, key, x, y, width) {
  if (!gameImages.has(key)) {
    const img = new Image();
    img.src = art(key + '.png');
    gameImages.set(key, img);
  }
  const img = gameImages.get(key);
  if (!img.naturalWidth) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, x - width / 2, y - width / 2, width, width);
}
function drawCatch() {
  var c = G.ctx;
  c.clearRect(0, 0, G.w, G.h);
  c.fillStyle = '#FFF6E8';
  c.fillRect(0, 0, G.w, G.h);
  c.fillStyle = '#CDEFC9';
  c.fillRect(0, G.h - 46, G.w, 46);
  c.font = '30px serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  G.items.forEach(function (it) {
    drawIcon(c, it.e, it.x, it.y, 34);
  });
  var by = G.h - 64;
  c.fillStyle = '#D99E6A';
  rr(c, G.bx - G.bw / 2, by, G.bw, 34, 9);
  c.fill();
  c.fillStyle = '#B97F4B';
  rr(c, G.bx - G.bw / 2, by, G.bw, 11, 6);
  c.fill();
  c.textBaseline = 'alphabetic';
}
function tapCatch(x) {
  if (!G) return;
  G.bx = Math.max(G.bw / 2, Math.min(G.w - G.bw / 2, x));
}

/* --- Рыбалка: бегунок ходит по треку, тап в зелёной зоне = улов --- */
function startFish() {
  G.casts = 0;
  G.mx = 0.5;
  G.dir = 1;
  G.flashMsg = '';
  G.flashT = 0;
  newFishZone();
}
function newFishZone() {
  var sc = G.score;
  G.speed = Math.min(2.1, 0.85 + sc * 0.22);
  G.zw = Math.max(0.1, 0.26 - sc * 0.026);
  G.zx = 0.06 + Math.random() * (0.94 - G.zw);
}
function tickFish(t, dt) {
  G.mx += G.dir * G.speed * dt;
  if (G.mx >= 0.98) {
    G.mx = 0.98;
    G.dir = -1;
  }
  if (G.mx <= 0.02) {
    G.mx = 0.02;
    G.dir = 1;
  }
  G.flashT -= dt;
  if (G.flashT <= 0) G.flashMsg = '';
}
function tapFish() {
  if (!G || G.done) return;
  if (G.flashT > 0) return;
  G.casts++;
  var hit = G.mx >= G.zx && G.mx <= G.zx + G.zw;
  if (hit) {
    G.score = Math.min(G.meta.score_cap, G.score + 1);
    G.flashMsg = '+1 🎣';
    hap('success');
  } else {
    G.flashMsg = 'мимо 💦';
    hap('light');
  }
  $('gScore').textContent = G.score;
  if (G.casts >= 5) {
    finishGame();
    return;
  }
  newFishZone();
  G.flashT = 0.8;
}
function drawFish() {
  var c = G.ctx;
  c.clearRect(0, 0, G.w, G.h);
  c.fillStyle = '#D6ECFA';
  c.fillRect(0, 0, G.w, G.h);
  c.fillStyle = 'rgba(255,255,255,.55)';
  for (var i = 0; i < 8; i++) {
    var bx = (i * 97 + 40) % G.w,
      by = (i * 211 + 70) % (G.h - 80);
    c.beginPath();
    c.arc(bx, by, 5 + (i % 3) * 3, 0, 7);
    c.fill();
  }
  c.font = '34px serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  var fx = G.w / 2 + Math.sin(Date.now() / 600) * 18;
  drawIcon(c, 'fish', fx, G.h - 50, 64);
  var tx = 14,
    tw = G.w - 28,
    ty = Math.round(G.h * 0.4),
    th = 30;
  c.fillStyle = '#F1E5D2';
  rr(c, tx, ty, tw, th, 15);
  c.fill();
  c.fillStyle = '#7ED49A';
  rr(c, tx + G.zx * tw, ty, G.zw * tw, th, 12);
  c.fill();
  var mx = tx + G.mx * tw;
  c.fillStyle = '#5B4A3F';
  c.beginPath();
  c.arc(mx, ty + th / 2, 11, 0, 7);
  c.fill();
  c.fillStyle = '#FF9AA8';
  c.beginPath();
  c.arc(mx, ty + th / 2, 6, 0, 7);
  c.fill();
  c.fillStyle = '#302649';
  c.font = 'bold 16px sans-serif';
  c.fillText('Заброс ' + (G.casts + 1) + ' из 5', G.w / 2, ty + 68);
  if (G.flashMsg) {
    c.fillStyle = '#5B4A3F';
    c.font = '700 22px sans-serif';
    c.fillText(G.flashMsg, G.w / 2, ty - 24);
  }
  c.textBaseline = 'alphabetic';
}

/* --- Повторялка: 2×2 пады, серверная наука — последовательность --- */
var SIMON_PADS = [
  { base: '#FFB5C2', hot: '#FF8FA0', e: 'apple' },
  { base: '#B5E8D5', hot: '#7FD8B8', e: 'potion' },
  { base: '#B5D8F0', hot: '#86C2E8', e: 'gem' },
  { base: '#FFE3A3', hot: '#FFD166', e: 'moon' },
];
function startSimon() {
  G.seq = [];
  G.phase = 'gap';
  G.step = -1;
  G.flash = -1;
  G.flashT = 0.45;
  G.idx = 0;
}
function simonPadRect(i) {
  var pw = (G.w - 36) / 2,
    ph = (G.h - 46) / 2;
  return { x: 10 + (i % 2) * (pw + 8), y: 10 + Math.floor(i / 2) * (ph + 8), w: pw, h: ph };
}
function tickSimon(t, dt) {
  G.flashT -= dt;
  if (G.phase === 'gap') {
    if (G.flashT <= 0) {
      G.seq.push(Math.floor(Math.random() * 4));
      G.phase = 'show';
      G.step = -1;
      G.flash = -1;
      G.flashT = 0.12;
    }
  } else if (G.phase === 'show') {
    if (G.flashT <= 0) {
      if (G.flash >= 0) {
        G.flash = -1;
        G.flashT = 0.16;
      } else {
        G.step++;
        if (G.step >= G.seq.length) {
          G.phase = 'input';
          G.idx = 0;
        } else {
          G.flash = G.seq[G.step];
          G.flashT = Math.max(0.3, 0.52 - G.seq.length * 0.015);
          hap('light');
        }
      }
    }
  } else if (G.phase === 'pad') {
    if (G.flashT <= 0) {
      G.flash = -1;
      G.phase = 'input';
    }
  } else if (G.phase === 'next') {
    if (G.flashT <= 0) {
      if (G.score >= G.meta.score_cap || t > MG_ROUND.simon - 8) finishGame();
      else {
        G.phase = 'gap';
        G.flashT = 0.55;
      }
    }
  }
}
function tapSimon(x, y) {
  if (!G || G.done || G.phase !== 'input') return;
  var hit = -1;
  for (var i = 0; i < 4; i++) {
    var r = simonPadRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      hit = i;
      break;
    }
  }
  if (hit < 0) return;
  if (hit === G.seq[G.idx]) {
    G.idx++;
    G.flash = hit;
    G.flashT = 0.22;
    G.phase = 'pad';
    hap('light');
    if (G.idx >= G.seq.length) {
      G.score = G.seq.length;
      G.phase = 'next';
      G.flashT = 0.5;
      hap('success');
    }
  } else {
    hap('error');
    finishGame();
  }
}
function drawSimon() {
  var c = G.ctx;
  c.clearRect(0, 0, G.w, G.h);
  c.fillStyle = '#FBF0E2';
  c.fillRect(0, 0, G.w, G.h);
  for (var i = 0; i < 4; i++) {
    var r = simonPadRect(i);
    var pad = SIMON_PADS[i];
    c.fillStyle = G.flash === i ? pad.hot : pad.base;
    rr(c, r.x, r.y, r.w, r.h, 18);
    c.fill();
    c.font = Math.floor(Math.min(r.w, r.h) * 0.42) + 'px serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    drawIcon(c, pad.e, r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * (G.flash === i ? 0.65 : 0.42));
  }
  c.fillStyle = '#4a554c';
  c.font = '600 15px sans-serif';
  c.textBaseline = 'alphabetic';
  var msg =
    G.phase === 'show'
      ? 'Запомни'
      : G.phase === 'input'
        ? 'Повтори ' + G.idx + '/' + G.seq.length
        : G.phase === 'next'
          ? 'верно! раунд +1'
          : 'Приготовься…';
  c.fillText(msg, G.w / 2, G.h - 8);
}

var STARTS = { catch: startCatch, fish: startFish, simon: startSimon };
var TICKS = { catch: tickCatch, fish: tickFish, simon: tickSimon };
var DRAWS = { catch: drawCatch, fish: drawFish, simon: drawSimon };

(function initGameInput() {
  var c = $('gCanvas');
  function pt(e) {
    var r = c.getBoundingClientRect();
    var s = e.touches && e.touches[0] ? e.touches[0] : e;
    return { x: s.clientX - r.left, y: s.clientY - r.top };
  }
  function onMove(e) {
    if (!G || G.done || G.id !== 'catch') return;
    e.preventDefault();
    tapCatch(pt(e).x);
  }
  function onTap(e) {
    if (!G || G.done) return;
    e.preventDefault();
    var p = pt(e);
    if (G.id === 'catch') tapCatch(p.x);
    else if (G.id === 'fish') tapFish();
    else if (G.id === 'simon') tapSimon(p.x, p.y);
  }
  c.addEventListener('touchstart', onTap, { passive: false });
  c.addEventListener('touchmove', onMove, { passive: false });
  c.addEventListener('mousedown', onTap);
  c.addEventListener('mousemove', function (e) {
    if (e.buttons) onMove(e);
  });
  window.addEventListener('resize', function () {
    if (G && !G.done) {
      fitCanvas(c);
      G.w = c._w;
      G.h = c._h;
    }
  });
  $('gClose').onclick = function () {
    closeGame(false);
  };
  $('gOkBtn').onclick = function () {
    closeGame(true);
  };
})();

/* ==================== КАРТОЧКИ ПРОГРЕССИИ ==================== */

function renderGames(p) {
  var box = $('gameList');
  box.innerHTML = '';
  var cost = META.energy_cost || 15;
  $('roundCost').textContent = !p.stage
    ? 'Сначала вылупи питомца дома.'
    : p.sleeping
      ? 'Разбуди питомца, чтобы поиграть.'
      : p.mg_games >= META.care.game_cap
        ? 'Сегодня все раунды сыграны.'
        : p.energy < cost
          ? 'Нужно ' + cost + ' энергии. Уложи питомца отдохнуть.'
          : 'За завершённый раунд спишется ' + cost + ' энергии.';
  (META.games || []).forEach(function (g) {
    var row = document.createElement('div');
    row.className = 'gamerow';
    const icon = elem(row, 'div', 'gico');
    const img = elem(icon, 'img');
    img.src = art(GAME_ICO[g.id]);
    img.alt = '';
    const info = elem(row, 'div', 'info');
    elem(info, 'div', 'gt', titleOnly(g.title));
    elem(info, 'div', 'gd', HINTS[g.id]);
    const chips = elem(info, 'div', 'gchips');
    elem(chips, 'span', 'chip', STAT_TITLES[g.stat]);
    elem(chips, 'span', 'chip', 'До ' + g.score_cap + ' очков');
    var btn = document.createElement('button');
    btn.className = 'buy';
    btn.textContent = 'Играть';
    btn.disabled =
      p.stage === 0 || p.sleeping || p.energy < cost || p.mg_games >= META.care.game_cap || !!G;
    btn.onclick = function () {
      startGame(g);
    };
    row.appendChild(btn);
    box.appendChild(row);
  });
  var cd = p.cooldowns || {};
  const caps = $('mgCaps');
  caps.replaceChildren();
  elem(caps, 'h2', '', 'Сегодня');
  for (const [title, value, cap] of [
    ['Раунды', p.mg_games, META.care.game_cap],
    ['Монеты', p.mg_coins, META.care.coin_cap],
    ['Кристаллы', cd.gcnt, META.care.gem_cap],
  ]) {
    const row = elem(caps, 'div', 'strow');
    elem(row, 'span', '', title);
    elem(row, 'span', 'v', (value || 0) + ' из ' + cap);
  }
  elem(caps, 'p', 'detail', 'Всего сыграно раундов — ' + (p.games_total || 0));
}
