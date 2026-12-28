'use strict';
var GEAR_MAX_LEVEL = 3;
var GEAR_ICO = { weapon: '🧭', amulet: '🎒' };

function battleMeta() {
  return META.battle;
}

function gearById(id) {
  return (
    (battleMeta().gear || []).filter(function (g) {
      return g.id === id;
    })[0] || null
  );
}

function gearStatStr(g) {
  var parts = [];
  if (g.atk) parts.push('⚔ +' + g.atk);
  if (g.def) parts.push('🛡 +' + g.def);
  if (g.hp) parts.push('❤ +' + g.hp);
  if (g.mag) parts.push('Магия +' + g.mag);
  if (g.element) {
    var el = (battleMeta().elements[g.element] || {}).emoji || '';
    if (el) parts.push(el + ' стихия');
  }
  return parts.join(', ') || '—';
}

/* длительность из meta: «10 мин», «1 ч», «3 ч», «8 ч» */
function humanDur(sec) {
  sec = sec || 0;
  if (sec >= 3600 && sec % 3600 === 0) return sec / 3600 + ' ч';
  if (sec >= 60 && sec % 60 === 0) return sec / 60 + ' мин';
  return Math.max(1, Math.round(sec / 60)) + ' мин';
}

/* живой остаток: «1 ч 5 мин», «4 мин 20 с», «45 с» */
function humanLeft(sec) {
  sec = Math.max(0, Math.ceil(sec));
  var h = Math.floor(sec / 3600),
    m = Math.floor((sec % 3600) / 60),
    s = sec % 60;
  if (h) return h + ' ч ' + m + ' мин';
  if (m) return m + ' мин ' + s + ' с';
  return s + ' с';
}

function renderBattle(p) {
  renderDungeon(p);
  renderArena(p);
  renderExpeditions(p);
  renderGear(p);
  renderBattleHud();
}

function adventureBlock(p) {
  if (!p.stage) return 'Сначала вылупи питомца дома';
  if (p.sick) return 'Сначала вылечи питомца дома';
  if (p.sleeping) return 'Питомец спит';
  if (p.battle) return 'Сначала закончи бой';
  if (p.life.walk) return 'Идёт совместная прогулка';
  if (p.expedition) return 'Сначала заверши экспедицию';
  return '';
}

function renderDungeon(p) {
  var BM = battleMeta();
  $('dnFloor').textContent = 'этаж ' + (p.dungeon_floor || 0);
  $('dnWins').textContent = p.battle_wins || 0;
  $('dnHint').textContent =
    'Бой стоит ' + BM.bt_energy_cost + ' энергии. С каждым этажом растут сложность и награда.';
  var btn = $('dnBtn');
  const block =
    adventureBlock(p) || (p.energy < BM.bt_energy_cost ? 'Нужно энергии ' + BM.bt_energy_cost : '');
  btn.disabled = !p.battle && !!block;
  if (btn.disabled) $('dnHint').textContent = block;
  if (p.battle) {
    btn.textContent = 'Продолжить бой';
    btn.onclick = openBattleOverlay;
  } else {
    btn.textContent = 'В бой';
    btn.onclick = function () {
      doAction('battle_start', '', afterBattleStart);
    };
  }
}

function renderArena(p) {
  var am = battleMeta().arena || {};
  var a = p.arena || {};
  $('arRating').textContent = a.rating || 0;
  $('arWL').textContent = (a.wins || 0) + ' / ' + (a.losses || 0);
  $('arFights').textContent = (a.fights_today || 0) + '/' + (am.daily_cap || 10);
  var minLv = am.min_level || 3;
  var locked = (p.level || 0) < minLv;
  var capOver = (a.fights_today || 0) >= (am.daily_cap || 10);
  var noEnergy = (p.energy || 0) < (am.energy_cost || 10);
  var hint;
  if (locked) hint = 'Фестиваль откроется на уровне ' + minLv + '.';
  else if (adventureBlock(p)) hint = adventureBlock(p);
  else if (capOver) hint = 'Все старты на сегодня использованы. Приходи завтра.';
  else if (noEnergy) hint = 'Для старта нужно ' + am.energy_cost + ' энергии.';
  else
    hint =
      'Эстафета, викторина или показ мод. Старт стоит ' +
      am.energy_cost +
      ' энергии. За победу получишь ' +
      am.win_coins +
      ' монет и ' +
      am.win_xp +
      ' XP.';
  $('arHint').textContent = hint;
  var box = $('arCandidates');
  box.innerHTML = '';
  var cands = (am.candidates || []).slice(0, 3);
  if (!cands.length) box.innerHTML = '<div class="muted">Соперников пока нет.</div>';
  cands.forEach(function (c) {
    var btn = document.createElement('button');
    btn.className = 'buy';
    btn.style.display = 'block';
    btn.style.width = '100%';
    btn.style.marginTop = '6px';
    btn.textContent = 'Состязание с ' + c.name + ' (ур. ' + (c.lv || 0) + ', ★' + (c.rating || 0) + ')';
    btn.disabled = locked || capOver || noEnergy || !!adventureBlock(p);
    btn.onclick = function () {
      doAction('arena_fight', String(c.user_id));
    };
    box.appendChild(btn);
  });
}

function renderExpeditions(p) {
  var box = $('expList');
  box.innerHTML = '';
  var act = p.expedition;
  renderAtlas(p);
  if (act) box.hidden = true;
  else box.hidden = false;
  if (!act && adventureBlock(p)) box.textContent = adventureBlock(p);
  (battleMeta().expeditions || []).forEach(function (e) {
    if (e.id !== selectedRoute) return;
    var row = document.createElement('div');
    row.className = 'gamerow';
    row.innerHTML =
      '<div class="gico"><img alt="" src="' +
      pixel(wd().routes[e.id][2]) +
      '"></div>' +
      '<div class="info"><div class="gt">' +
      titleOnly(e.title) +
      '</div>' +
      '<div class="gchips"><span>' +
      humanDur(e.sec) +
      '</span><span class="chip"><img class="priceIcon" alt="Монеты" src="' +
      art('coin.png') +
      '">' +
      e.coins +
      '</span><span>' +
      e.xp +
      ' XP</span></div></div>';
    var btn = document.createElement('button');
    btn.className = 'buy';
    btn.textContent = 'В путь';
    btn.classList.add('wideTarget');
    const need = META.world.routes[e.id][6];
    if (need > p.expeditions_done) btn.textContent = 'Походы ' + p.expeditions_done + '/' + need;
    btn.disabled = !!adventureBlock(p) || need > p.expeditions_done;
    btn.onclick = function () {
      doAction('expedition_start', e.id);
    };
    row.appendChild(btn);
    box.appendChild(row);
  });
  var ab = $('expActive');
  if (!act) {
    ab.hidden = true;
    return;
  }
  var em =
    (battleMeta().expeditions || []).filter(function (x) {
      return x.id === act.id;
    })[0] || {};
  ab.hidden = false;
  $('expActiveTitle').textContent = em.title || act.title || 'Экспедиция';
  updateExpCountdown();
}

function renderGear(p) {
  var gear = p.gear || {};
  var owned = gear.owned || [];
  var levels = gear.levels || {};
  var worn = gear.worn || {};

  var wornParts = [];
  ['weapon', 'amulet'].forEach(function (slot) {
    var g = worn[slot] ? gearById(worn[slot]) : null;
    wornParts.push((GEAR_ICO[slot] || '') + ' ' + (g ? titleOnly(g.title) : 'пусто'));
  });
  $('gearWorn').textContent = 'Надето: ' + wornParts.join(', ');
  var box = $('gearList');
  box.innerHTML = '';
  if (!owned.length) {
    box.innerHTML = '<div class="muted">Купи компас или найди снаряжение в подземелье.</div>';
  }
  owned.forEach(function (gid) {
    var g = gearById(gid);
    if (!g) return;
    var lvl = levels[gid] || 1;
    var isWorn = Object.keys(worn).some(function (s) {
      return worn[s] === gid;
    });
    var row = document.createElement('div');
    row.className = 'shoprow';
    row.innerHTML =
      '<div class="sico">' +
      (GEAR_ICO[g.slot] || '⚔️') +
      '</div>' +
      '<div class="info"><div class="t">' +
      titleOnly(g.title) +
      ', ур. ' +
      lvl +
      '</div>' +
      '<div class="d">' +
      gearStatStr(g) +
      '</div></div>';
    var btns = document.createElement('div');
    btns.style.display = 'flex';
    btns.style.flexDirection = 'column';
    btns.style.gap = '4px';
    var wear = document.createElement('button');
    wear.className = 'buy' + (isWorn ? ' wear' : '');
    if (isWorn) {
      wear.textContent = 'Надето';
      wear.disabled = true;
    } else {
      wear.textContent = 'Надеть';
      wear.onclick = function () {
        doAction('gear_equip', gid);
      };
    }
    btns.appendChild(wear);
    var up = document.createElement('button');
    up.className = 'buy';
    var cost = (g.up_cost || [])[lvl - 1];
    if (lvl >= GEAR_MAX_LEVEL || !cost) {
      up.textContent = 'MAX';
      up.disabled = true;
    } else {
      up.textContent = '⬆ Апгрейд (' + cost + '🪙)';
      up.disabled = p.coins < cost;
      up.onclick = function () {
        doAction('gear_up', gid);
      };
    }
    btns.appendChild(up);
    row.appendChild(btns);
    box.appendChild(row);
  });
  var shop = $('gearShopList');
  shop.innerHTML = '';
  (battleMeta().gear || []).forEach(function (g) {
    if (!g.price || owned.indexOf(g.id) >= 0) return;
    var row = document.createElement('div');
    row.className = 'shoprow';
    row.innerHTML =
      '<div class="sico">' +
      (GEAR_ICO[g.slot] || '⚔️') +
      '</div>' +
      '<div class="info"><div class="t">' +
      titleOnly(g.title) +
      '</div>' +
      '<div class="d">' +
      gearStatStr(g) +
      '</div></div>';
    var btn = document.createElement('button');
    btn.className = 'buy';
    btn.textContent = 'Купить (' + g.price + '🪙)';
    btn.disabled = p.coins < g.price;
    btn.onclick = function () {
      doAction('gear_buy', g.id);
    };
    row.appendChild(btn);
    shop.appendChild(row);
  });
  if (!shop.children.length) {
    shop.innerHTML = '<div class="muted">Всё снаряжение куплено.</div>';
  }
}

/* --- оверлей боя: HUD обновляется точечно, лог живёт между рендерами --- */
function renderBattleHud() {
  if (!$('battleOverlay').classList.contains('open')) return;
  var b = pet && pet.battle;
  var btns = [$('bAtk'), $('bSkill'), $('bDef'), $('bPot'), $('bFlee')];
  $('bDone').hidden = !!b;
  $('bMyName').textContent = pet ? pet.name : 'Питомец';
  if (!b) {
    btns.forEach(function (x) {
      x.disabled = true;
    });
    $('bVs').textContent = 'Бой завершён';
    $('bEnemyHp').textContent = '—';
    $('bMyHp').textContent = '—';
    $('bEnemyBar').style.width = '0%';
    $('bMyBar').style.width = '0%';
    $('bTurn').textContent = '—';
    $('bPotChip').textContent = '🧪 ×0';
    return;
  }
  var BM = battleMeta();
  var ee = (BM.elements[b.enemy_element] || {}).emoji || '❔';
  var me = (BM.elements[b.my_element] || {}).emoji || '🐾';
  $('bVs').textContent = (b.boss ? '👑 ' : '') + b.enemy_title + ' ' + ee + ' vs ' + me;
  $('bEnemyHp').textContent = b.enemy_hp + '/' + b.enemy_max;
  $('bEnemyBar').style.width =
    Math.max(0, Math.min(100, Math.round((b.enemy_hp / (b.enemy_max || 1)) * 100))) + '%';
  $('bMyHp').textContent = b.hp + '/' + b.max;
  $('bMyBar').style.width = Math.max(0, Math.min(100, Math.round((b.hp / (b.max || 1)) * 100))) + '%';
  $('bTurn').textContent = 'Ход ' + b.turn;
  $('bPotChip').textContent = '🧪 ×' + (b.potions_left || 0);
  $('bTitle').textContent = 'Этаж ' + (b.floor || 0);
  $('bAtk').disabled = false;
  $('bDef').disabled = false;
  $('bFlee').disabled = false;
  $('bPot').disabled = (b.potions_left || 0) <= 0;
  var sk = b.skill;
  var sb = $('bSkill');
  if (!sk) {
    sb.textContent = 'Умение';
    sb.disabled = true;
  } else if ((b.skill_cd || 0) > 0) {
    sb.textContent = '⏳ ' + b.skill_cd;
    sb.disabled = true;
  } else {
    sb.textContent = (sk.emoji || '✨') + ' ' + sk.title;
    sb.disabled = false;
  }
}

function openBattleOverlay() {
  setOverlay('battleOverlay', true);
  renderBattleHud();
}

function closeBattleOverlay() {
  setOverlay('battleOverlay', false);
}

function battleLogClear() {
  $('bLog').innerHTML = '';
}

function battleLogAppend(msg) {
  if (!msg) return;
  var log = $('bLog');
  String(msg)
    .split('\n')
    .forEach(function (line) {
      var d = document.createElement('div');
      d.textContent = line;
      log.appendChild(d);
    });
  log.scrollTop = log.scrollHeight; // автопрокрутка к свежей строке
}

/* колбэки doAction для боевых действий (сообщения — в лог оверлея) */
function afterBattleStart(data) {
  if (pet && pet.battle) {
    battleLogClear();
    if (data.message) battleLogAppend(data.message);
    openBattleOverlay();
  } else if (data.message) {
    toast(data.message); // бой не начался — показываем отказ как обычно
  }
}

function afterBattleMove(data) {
  if (data.message) battleLogAppend(data.message);
  if (!pet || !pet.battle) hap('success'); // бой закончился — «Закрыть» уже показана
}

function afterBattleFlee(data) {
  if (data.message) battleLogAppend(data.message);
  if (pet && pet.battle) return; // убежать не удалось — бой продолжается
  if (data.message) toast(data.message);
  closeBattleOverlay();
}

/* --- экспедиция: тикает раз в секунду, пока открыта вкладка «Бой» --- */
var expTimer = null;

function startExpTicker() {
  stopExpTicker();
  expTimer = setInterval(updateExpCountdown, 1000);
  updateExpCountdown();
}

function stopExpTicker() {
  if (expTimer) {
    clearInterval(expTimer);
    expTimer = null;
  }
}

function updateExpCountdown() {
  var el = $('expLeft');
  if (!el || !pet || !pet.expedition) return;
  var left = (pet.expedition.ends_at || 0) - nowWorld();
  el.textContent = left > 0 ? '⏳ ' + humanLeft(left) : '✅ можно забирать!';
  var btn = $('expCollect');
  if (btn) btn.disabled = left > 0;
}

/* --- топ арены: тот же паттерн, что loadTop --- */
function loadArenaTop() {
  fetch('/api/arena_top?initData=' + encodeURIComponent(INIT))
    .then(function (r) {
      return r.json();
    })
    .then(function (res) {
      var box = $('arenaTopList');
      var rows = res.rows || [];
      if (!rows.length) {
        box.classList.add('muted');
        box.textContent = 'Пока пусто';
        return;
      }
      var medals = ['🥇', '🥈', '🥉'];
      box.classList.remove('muted');
      box.innerHTML = '';
      rows.forEach(function (row, i) {
        var div = document.createElement('div');
        div.className = 'toprow';
        div.innerHTML =
          '<span class="medal">' +
          (medals[i] || i + 1 + '.') +
          '</span>' +
          '<span class="nm">' +
          escapeText(row.name) +
          '</span>' +
          '<span class="stg">' +
          speciesMeta(row.species).title.split(' ')[0] +
          ', ур. ' +
          (row.lv || 0) +
          '</span>' +
          '<span class="pts">★ ' +
          (row.rating || 0) +
          '</span>';
        box.appendChild(div);
      });
    })
    .catch(function () {
      $('arenaTopList').textContent = 'Нет связи 😿';
    });
}

(function initBattleUi() {
  $('bClose').onclick = closeBattleOverlay;
  $('bDone').onclick = closeBattleOverlay;
  $('bAtk').onclick = function () {
    doAction('battle_move', 'atk', afterBattleMove);
  };
  $('bSkill').onclick = function () {
    doAction('battle_move', 'skill', afterBattleMove);
  };
  $('bDef').onclick = function () {
    doAction('battle_move', 'def', afterBattleMove);
  };
  $('bPot').onclick = function () {
    doAction('battle_move', 'potion', afterBattleMove);
  };
  $('bFlee').onclick = function () {
    doAction('battle_flee', '', afterBattleFlee);
  };
  $('expCollect').onclick = function () {
    doAction('expedition_collect', '');
  };
})();
