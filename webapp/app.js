'use strict';
var tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
var INIT = tg && tg.initData ? String(tg.initData) : '';
var USER = tg && tg.initDataUnsafe && tg.initDataUnsafe.user ? tg.initDataUnsafe.user : {};
var BOT = '';
var pet = null;

var STAGE_NAMES = ['Яйцо', 'Малыш', 'Подросток', 'Мудрец', 'Красавец', 'Хулиган'];
let ACHV_PROG = {},
  META,
  SHOP,
  SPECIES_META,
  NAME_MAX;
let activeTab = 'home',
  busy = false,
  syncing = false,
  generation = 0;
const CHEST_ACC = { crown: '👑 Корона', ring: '💍 Кольцо дружбы' };
const art = (name) => ART[name];
function escapeText(text) {
  const span = document.createElement('span');
  span.textContent = text;
  return span.innerHTML;
}
function renderError(title, hint) {
  $('notice').hidden = false;
  $('notice').textContent = title + '. ' + hint + ' ';
  const retry = document.createElement('button');
  retry.textContent = 'Обновить';
  retry.onclick = () => location.reload();
  $('notice').append(retry);
  $('app').hidden = true;
}
function showTab(name, group = 0) {
  $('toast').classList.remove('show');
  bubble('');
  activeTab = name;
  const dest = name === 'life' ? page : name;
  const url = new URL(location.href);
  url.searchParams.delete('map');
  // Save only public page names. Never include a neighbour's ID or a form value.
  if (dest === 'home') url.searchParams.delete('view');
  else url.searchParams.set('view', dest + (group ? '/' + group : ''));
  if (url.href !== location.href) history.replaceState(null, '', url);
  $('screenTitle').textContent =
    name === 'life' ? lifePages[page] : document.querySelector('[data-tab="' + name + '"]').textContent;
  telegramBack();
  const view = $('view-' + name);
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === name);
    t.setAttribute('aria-pressed', String(t.dataset.tab === name));
  });
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v === view));
  view.querySelectorAll('.group').forEach((el, i) => (el.hidden = i !== group));
  view.querySelectorAll('[data-group]').forEach((el, i) => {
    el.classList.toggle('active', i === group);
    el.setAttribute('aria-pressed', String(i === group));
  });
  if (name === 'stats' && group === 2) loadTop();
  stopExpTicker();
  if (name === 'battle') {
    if (group === 2) loadArenaTop();
    if (group === 0) startExpTicker();
  }
  window.scrollTo(0, 0);
  $('app').scrollTop = 0;
}
function resumePage() {
  const params = new URLSearchParams(location.search);
  const [name, n] = (params.get('view') || '').split('/');
  if (params.get('map') === '1' && pet.expedition) return showTab('battle');
  if (Object.hasOwn(lifePages, name) && pet.stage)
    return openLife(name === 'neighbor' ? 'shared' : name);
  const tab = ['home', 'games', 'stats', 'shop', 'battle'].includes(name) ? name : 'home';
  const options = $('view-' + tab).querySelectorAll('[data-group]');
  showTab(tab, Number.isInteger(+n) && +n >= 0 && +n < options.length ? +n : 0);
}
function telegramBack() {
  if (!tg?.BackButton || (tg.isVersionAtLeast && !tg.isVersionAtLeast('6.1'))) return;
  if (activeTab !== 'home' || document.querySelector('dialog[open],.open')) tg.BackButton.show();
  else tg.BackButton.hide();
}
function goBack() {
  const modal = document.querySelector('dialog[open]');
  if (modal) {
    if (modal.id === 'sheet' && choiceStack.length > 1) previousChoice();
    else modal.close();
    return;
  }
  if (G) {
    closeGame(false);
    return;
  }
  if ($('battleOverlay').classList.contains('open')) {
    closeBattleOverlay();
    return;
  }
  if (activeTab === 'life') $('backHome').click();
  else if (activeTab !== 'home') showTab('home');
}
function setOverlay(id, open) {
  const el = $(id);
  el.classList.toggle('open', open);
  for (const sibling of document.querySelectorAll('#app > header, #app > main, #app > nav'))
    sibling.inert = open;
  telegramBack();
  if (open) el.querySelector('button').focus();
  else document.querySelector('.tab.active')?.focus({ preventScroll: true });
  if (!open) flushDaily();
}
function bindDialogs() {
  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('click', (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        d.close();
    });
    d.addEventListener('close', () => {
      if (!d.open && d.id === 'sheet') choiceStack = [];
      telegramBack();
      flushDaily();
    });
  }
  $('sheet').oncancel = (e) => {
    if (choiceStack.length > 1) {
      e.preventDefault();
      previousChoice();
    }
  };
  $('decline').onclick = () => $('sheet').close();
  $('prevChoice').onclick = previousChoice;
  $('hideToast').onclick = () => $('toast').classList.remove('show');
  tg?.BackButton?.onClick(goBack);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      goBack();
    }
  });
}
let choiceStack = [];
function choose(title, choices) {
  if (!$('sheet').open) choiceStack = [];
  choiceStack.push({ title, choices });
  paintChoices();
}
function previousChoice() {
  if (choiceStack.length > 1) {
    choiceStack.pop();
    paintChoices();
  }
}
function paintChoices() {
  const step = choiceStack[choiceStack.length - 1];
  const { title, choices } = step,
    sheet = $('sheet');
  $('sheetTitle').textContent = title;
  $('prevChoice').hidden = choiceStack.length < 2;
  $('decline').hidden = choices.length !== 1;
  $('choices').replaceChildren();
  for (const [label, detail, action, icon] of choices) {
    const button = elem($('choices'), 'button', 'option');
    if (icon) {
      const i = elem(button, 'img');
      i.src = icon;
      i.alt = '';
    }
    const lines = elem(button, 'span');
    elem(lines, 'b', '', label);
    if (detail) elem(lines, 'small', '', detail);
    if (['Убрать', 'Выйти', 'Закрыть'].includes(label)) button.classList.add('danger');
    button.onclick = () => {
      action();
      if (choiceStack[choiceStack.length - 1] === step) sheet.close();
    };
  }
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  telegramBack();
  $('cancel').focus({ preventScroll: true });
}
function costLabel(button, amount, currency = 'coin') {
  button.textContent = amount;
  const img = elem(button, 'img', 'priceIcon');
  img.src = art(currency + '.png');
  img.alt = currency === 'gem' ? 'кристаллов' : 'монет';
}
const limits = new Map();
function limitList(box, cls) {
  const rows = Array.from(box.children).filter((x) => x.matches(cls));
  if (rows.length <= 10) return;
  const more = elem(box, 'button', 'more', 'Показать ещё');
  const key = box.id || page + cls;
  let count = limits.get(key) || 10;
  function paint() {
    rows.forEach((el, i) => (el.hidden = i >= count));
    more.hidden = count >= rows.length;
  }
  more.onclick = () => {
    count += 10;
    limits.set(key, count);
    paint();
  };
  paint();
}
function titleOnly(title) {
  return title.replace(/^[^\p{L}\p{N}]+/u, '');
}
function describe(it) {
  const e = it.effects;
  if (it.kind !== 'food') return it.kind === 'med' ? 'Лечит болезнь' : 'Аксессуар';
  const gain = e.satiety + (pet.room.bowl || 0) * META.care.bowl;
  return (
    '+' +
    gain +
    ' сытости' +
    (e.mood ? ', +' + e.mood + ' радости' : '') +
    (e.energy ? ', +' + e.energy + ' энергии' : '')
  );
}
function foods() {
  return SHOP.filter((it) => it.kind === 'food' && pet.inv[it.id]);
}
function feed() {
  if (!pet.stage || !foods().length) return doAction('feed');
  const options = foods().map((it) => [
    titleOnly(it.title) + ' ×' + pet.inv[it.id],
    describe(it),
    () => doAction('feed', it.id),
    art(it.ico),
  ]);
  options.push(['Купить еду в лавке', '', () => showTab('shop')]);
  choose(pet.satiety >= 100 ? 'Уже сыт. Дать лакомство?' : 'Чем угостить?', options);
}
function careClock() {
  if (!pet) return;
  const p = pet,
    c = META.care,
    now = Math.floor(Date.now() / 1000);
  const left = (key) => Math.max(0, (p.cooldowns[key] || 0) + c[key + '_cd'] - now);
  const clock = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  const count = foods().reduce((sum, it) => sum + p.inv[it.id], 0);
  $('touch').disabled = !!left('pet');
  $('touch').querySelector('span').textContent = left('pet') ? clock(left('pet')) : '';
  $('btnFeed').disabled = !!p.stage && !count && !!left('scavenge');
  $('subFeed').textContent = !p.stage
    ? ''
    : count
      ? 'В запасе ' + count
      : left('scavenge')
        ? 'Поиск ' + clock(left('scavenge'))
        : 'Найти еду';
  $('btnClean').disabled = !!left('clean') || p.hygiene >= 99;
  $('subClean').textContent = left('clean')
    ? 'Через ' + clock(left('clean'))
    : p.hygiene >= 99
      ? 'Лапки чистые'
      : 'До 100%';
  updateHint(p);
}
function render(p) {
  pet = p;
  const egg = !p.stage,
    c = META.care,
    sm = speciesMeta(p.species);
  $('petName').textContent = p.name;
  $('coinVal').textContent = p.coins;
  $('gemVal').textContent = p.gems;
  $('portrait').src = art(egg ? 'egg.png' : sm.img);
  $('xpFill').style.width = (p.level >= META.max_level ? 100 : (100 * p.xp) / p.xp_need) + '%';
  $('lvlText').textContent = egg ? 'Яйцо' : 'Уровень ' + p.level;
  $('eggBox').hidden = !egg;
  $('petWrap').hidden = $('touch').hidden = egg;
  const sad = p.sick || p.satiety < 25 || p.mood < 25;
  const sprite = sad ? sm.img.replace('.png', '_sad.png') : sm.img;
  $('petBase').src = art(p.sleeping ? sm.sleep : sprite) || art(sm.img);
  $('petWrap').classList.toggle('sleeping', p.sleeping);
  $('zzz').classList.toggle('show', p.sleeping);
  $('scene').src = art(p.sleeping ? 'night.png' : 'room.png');
  renderAcc();
  for (const [id, value] of Object.entries({
    vSat: p.satiety,
    vMood: p.mood,
    vEn: p.energy,
    vHyg: p.hygiene,
  })) {
    $(id).textContent = value + '%';
    $(id).nextElementSibling.firstElementChild.style.width = value + '%';
  }
  $('btnFeed').querySelector('b').textContent = egg ? 'Вылупить' : 'Покормить';
  for (const id of ['btnClean', 'btnPlay', 'btnSleep']) $(id).hidden = egg;
  $('btnFeed').style.gridColumn = egg ? '1 / -1' : '';
  $('btnPlay').disabled = p.sleeping || p.energy < c.play_min;
  $('subPlay').textContent = p.sleeping ? 'Питомец спит' : '−' + c.play_cost + ' энергии';
  $('btnSleep').disabled = false;
  $('btnSleep').querySelector('b').textContent = p.sleeping ? 'Разбудить' : 'Уложить';
  $('subSleep').textContent = p.sleeping ? '' : 'Вернуть силы';
  careClock();
  const done = p.quests.filter((q) => q[2] >= q[1]).length;
  $('questCount').textContent = done + '/' + p.quests.length;
  $('updates').replaceChildren();
  function news(label, fn) {
    const btn = document.createElement('button');
    btn.className = 'news';
    btn.textContent = label;
    btn.onclick = fn;
    $('updates').append(btn);
  }

  if (p.pending_case) news('Открыть подарочный сундук', () => showTab('shop', 2));
  if (p.tree_pending) news('Собрать с дерева ' + p.tree_pending + ' 🪙', () => doAction('collect_tree'));
  if (p.battle) news('Продолжить бой', openBattleOverlay);
  if (p.expedition)
    news(
      p.expedition.ends_at <= Date.now() / 1000 ? 'Забрать добычу' : 'В пути. ' + p.expedition.title,
      () => showTab('battle'),
    );
  $('quickQuest').setAttribute(
    'aria-label',
    'Желания на сегодня, выполнено ' + done + ' из ' + p.quests.length,
  );
  if (done === p.quests.length && !p.q_claimed)
    news('Забрать бонус за желания', () => showTab('games', 1));
  renderShop();
  renderPets();
  renderChests();
  renderInv();
  renderStats();
  renderGames(p);
  renderQuests(p);
  renderRoom(p);
  renderRoomItems(p);
  renderFrags(p);
  renderVisit(p);
  renderProgress(p);
  renderAchv(p);
  renderWorld(p);
  renderBattle(p);
  limitList($('achvList'), '.qrow');
  for (const button of document.querySelectorAll('.gamerow .buy,.petcard .sel'))
    button.classList.add('wideTarget');
}
function $(id) {
  return document.getElementById(id);
}
function careTip(p) {
  const w = p.life;
  if (!p.stage) return ['Нажми на яйцо, чтобы познакомиться', 'btnFeed'];
  if (p.sick)
    return p.inv.med
      ? ['Дать лекарство?', () => doAction('heal')]
      : ['Купить лекарство в лавке?', () => showTab('shop')];
  if (p.sleeping) {
    const wake = ((Number(w.bedtime || 23) + 8) % 24) + ':00';
    return [p.auto_sleep ? 'Сплю до ' + wake + '. Разбудишь?' : 'Набираюсь сил. Разбудишь?', 'btnSleep'];
  }
  if (p.satiety < 35)
    return $('btnFeed').disabled
      ? ['Купить еду в лавке?', () => showTab('shop')]
      : ['А что у нас на обед?', 'btnFeed'];
  if (p.energy < META.care.play_min) return ['Хочу немного поспать', 'btnSleep'];
  if (p.hygiene < 40) return ['Пора купаться!', 'btnClean'];
  if (p.mood < 50) return ['Поиграем вместе?', 'btnPlay'];
  if (w.mess) return ['Поможешь убрать осколки?', () => doAction('interact', 'sweep')];
  if (w.fear && w.fear === w.climate?.sky) return ['Мне страшно. Обнимешь?', () => $('petWrap').click()];
  if (w.story) return ['Заглянем в дневник?', () => openLife('journal')];
  if (w.traits.includes('food') && !$('btnFeed').disabled) return ['Хочется вкусненького…', 'btnFeed'];
  if (w.traits.includes('explore')) return ['Пойдём на прогулку?', () => showTab('battle')];
  return ['Рад тебя видеть!'];
}
function updateHint(p) {
  const hint = $('hint');
  const [text, action] = careTip(p);
  const target = typeof action === 'string' ? $(action) : null;
  if (hint.textContent !== text) hint.textContent = text;
  for (const b of document.querySelectorAll('.act'))
    b.classList.toggle('suggested', b === target && !b.disabled && !p.sleeping && !!p.stage);
  hint.disabled = !action || !!target?.disabled;
  hint.onclick = target ? () => target.click() : action || null;
}
function authed() {
  return !!INIT;
}

function toast(text, ms) {
  var t = $('toast');
  $('toastText').textContent = text;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(
    function () {
      t.classList.remove('show');
    },
    ms || Math.min(9500, Math.max(3300, text.length * 68)),
  );
}

var bubbleTimer = null;
function bubble(text, ms) {
  var b = $('bubble');
  if (!text) {
    b.classList.remove('show');
    return;
  }
  if (text.length > 80 || text.split('\n').length > 2) {
    b.classList.remove('show');
    return toast(text);
  }
  b.textContent = text;
  b.classList.add('show');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(function () {
    b.classList.remove('show');
  }, ms || 4200);
}

function hap(kind) {
  if (!tg || !tg.HapticFeedback) return;
  try {
    if (kind === 'success' || kind === 'error' || kind === 'warning') {
      tg.HapticFeedback.notificationOccurred(kind);
    } else {
      tg.HapticFeedback.impactOccurred(kind || 'light');
    }
  } catch (e) {}
}

var ACC_ASSETS = {
  bow: 'bow.png',
  scarf: 'scarf.png',
  hat: 'hat.png',
  crown: 'crown.png',
  ring: 'ring.png',
};

function renderAcc() {
  var layer = $('accLayer');
  layer.innerHTML = '';
  if (!pet || !pet.worn) return;
  var w = pet.worn;
  var file = ACC_ASSETS[w];
  if (!file) return;
  var img = document.createElement('img');
  img.className = 'accimg acc-' + w;
  img.src = art(file);
  img.alt = '';
  layer.appendChild(img);
}

function renderShop() {
  var list = $('shopList');
  list.innerHTML = '';
  SHOP.forEach(function (it) {
    var row = document.createElement('div');
    row.className = 'shoprow';
    var owned = it.kind === 'accessory' && pet && pet.acc.indexOf(it.id) >= 0;
    var worn = pet && pet.worn === it.id;
    var icoHtml = it.ico ? '<img src="' + art(it.ico) + '" alt="">' : '👓';
    row.innerHTML =
      '<div class="sico">' +
      icoHtml +
      '</div>' +
      '<div class="info"><div class="t">' +
      it.title.split(' ').slice(1).join(' ') +
      '</div>' +
      '<div class="d">' +
      describe(it) +
      '</div></div>';
    var btn = document.createElement('button');
    btn.className = 'buy' + (owned ? ' wear' : '');
    if (owned) {
      btn.textContent = worn ? 'Снять' : 'Надеть';
      btn.onclick = function () {
        doAction('wear', it.id);
      };
    } else {
      costLabel(btn, it.price);
      btn.disabled = !pet || pet.coins < it.price;
      btn.onclick = function () {
        doAction('buy', it.id);
      };
    }
    row.appendChild(btn);
    list.appendChild(row);
  });
  // наряды из сундуков/визитов, которых нет в магазине (корона, кольцо дружбы)
  if (pet) {
    pet.acc.forEach(function (id) {
      if (
        !CHEST_ACC[id] ||
        SHOP.some(function (x) {
          return x.id === id;
        })
      )
        return;
      var row = document.createElement('div');
      row.className = 'shoprow';
      var worn = pet.worn === id;
      row.innerHTML =
        '<div class="sico">' +
        '<img src="' +
        art(id + '.png') +
        '" alt="">' +
        '</div>' +
        '<div class="info"><div class="t">' +
        CHEST_ACC[id].split(' ').slice(1).join(' ') +
        '</div>' +
        '<div class="d">Аксессуар</div></div>';
      var btn = document.createElement('button');
      btn.className = 'buy wear';
      btn.textContent = worn ? 'Снять' : 'Надеть';
      btn.onclick = function () {
        doAction('wear', id);
      };
      row.appendChild(btn);
      list.appendChild(row);
    });
  }
}

function speciesMeta(id) {
  for (var i = 0; i < SPECIES_META.length; i++) if (SPECIES_META[i].id === id) return SPECIES_META[i];
  return SPECIES_META[0];
}

function renderPets() {
  var grid = $('petGrid');
  grid.innerHTML = '';
  var owned = pet ? pet.pets || [] : [];
  SPECIES_META.forEach(function (sp) {
    var has = owned.indexOf(sp.id) >= 0;
    // промо-питомцы скрыты, пока не получены
    var card = document.createElement('div');
    card.className = 'petcard' + (has ? '' : ' locked');
    var img = document.createElement('img');
    img.src = art(sp.img);
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    card.appendChild(img);
    var nm = document.createElement('div');
    nm.textContent = sp.title.split(' ').slice(1).join(' ');
    card.appendChild(nm);
    if (has) {
      var active = pet.species === sp.id;
      var btn = document.createElement('button');
      btn.className = 'sel' + (active ? ' active' : '');
      btn.textContent = active ? 'Активен' : 'Выбрать';
      btn.disabled = active;
      btn.onclick = function () {
        doAction('setpet', sp.id);
      };
      card.appendChild(btn);
    } else {
      var lock = document.createElement('div');
      lock.className = 'lock';
      lock.textContent = 'Походы ' + pet.expeditions_done + '/' + META.world.unlock[sp.id];
      card.appendChild(lock);
    }
    grid.appendChild(card);
  });
}

function renderChests() {
  var wrap = $('chestsList');
  const expanded = new Set([...wrap.querySelectorAll('details[open]')].map((d) => d.dataset.kind));
  wrap.innerHTML = '';
  META.cases.forEach(function (c) {
    var box = document.createElement('div');
    box.className = 'card';

    var head = document.createElement('div');
    head.className = 'chestrow';
    head.innerHTML =
      '<div class="info"><div class="ct">' +
      titleOnly(c.title) +
      '</div>' +
      '<div class="cd">' +
      c.desc +
      '</div></div>';
    var btn = document.createElement('button');
    btn.className = 'buy';
    var gems = c.currency === 'gems';
    var free = !!pet && pet.pending_case === c.id; // сундук из ежедневной награды
    if (free) btn.textContent = 'Открыть';
    else costLabel(btn, c.price, gems ? 'gem' : 'coin');
    btn.disabled = !pet || (!free && (gems ? (pet.gems || 0) < c.price : pet.coins < c.price));
    btn.onclick = function () {
      const open = () => doAction('open_case', c.id);
      if (free) open();
      else
        choose('Открыть сундук?', [
          ['Открыть за ' + c.price + (gems ? ' кристаллов' : ' монет'), titleOnly(c.title), open],
        ]);
    };
    head.appendChild(btn);
    box.appendChild(head);
    var drops = document.createElement('details');
    drops.className = 'drops';
    drops.dataset.kind = c.id;
    drops.open = expanded.has(c.id);
    elem(drops, 'summary', '', 'Возможные подарки');
    const list = elem(drops, 'ul');
    for (const item of c.drops || []) elem(list, 'li', '', item);
    box.appendChild(drops);
    wrap.appendChild(box);
  });
}

function renderInv() {
  var names = { apple: 'apple', fish: 'fish', cake: 'cake', med: 'potion' };
  var parts = [];
  Object.keys(pet.inv).forEach(function (k) {
    if (pet.inv[k] > 0 && names[k])
      parts.push(
        '<span><img src="' +
          art(names[k] + '.png') +
          '" alt="' +
          SHOP.find((it) => it.id === k).title +
          '"> ×' +
          pet.inv[k] +
          '</span>',
      );
  });
  $('invLine').innerHTML = parts.length
    ? parts.join('  ')
    : 'Еды нет. Нажми «Покормить», чтобы питомец поискал еду.';
}

function pluralRu(n, one, few, many) {
  var m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

function renderStats() {
  if (!pet) return;
  var now = Math.floor(Date.now() / 1000);
  var days = Math.floor((now - pet.born) / 86400);
  $('stName').textContent = pet.name;
  $('stStage').textContent = STAGE_NAMES[pet.stage];
  $('stAge').textContent =
    days === 0 ? 'меньше дня' : days + ' ' + pluralRu(days, 'день', 'дня', 'дней');
  $('stCare').textContent = pet.care_score;
  $('stMiss').textContent = pet.care_miss;
  $('stStreak').textContent = pet.streak;
  var wornItem = pet.worn
    ? SHOP.filter(function (x) {
        return x.id === pet.worn;
      })[0]
    : null;
  if (!wornItem && pet.worn && CHEST_ACC[pet.worn]) wornItem = { title: CHEST_ACC[pet.worn] };
  $('stWorn').textContent = wornItem ? wornItem.title : 'без наряда';
}

function localTz() {
  // часы восточнее UTC (MSK = 3) — сервер считает локальный день пользователя по ним
  return -new Date().getTimezoneOffset() / 60;
}

async function request(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const body = await res.json();
    return { status: res.status, ok: res.ok, body };
  } finally {
    clearTimeout(timeout);
  }
}
function apiState() {
  return request('/api/state?initData=' + encodeURIComponent(INIT) + '&tz=' + localTz());
}

function apiAction(action, arg) {
  return request('/api/pet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData: INIT, action: action, arg: arg || '', tz: localTz() }),
  });
}

function handleAuthOrMissing(res) {
  if (res.status === 404) {
    renderError('Питомец не найден', 'Отправь боту /start 🐣');
    return true;
  }
  if (res.status === 401) {
    renderError('Открой мини-апп через бота', 'Нажми кнопку «🐣 Питомец» в чате');
    return true;
  }
  return false;
}

async function doAction(action, arg, after) {
  if (!pet || busy) return;
  const previous = pet.rev;
  busy = true;
  generation++;
  $('app').setAttribute('aria-busy', 'true');
  try {
    const res = await apiAction(action, arg);
    if (handleAuthOrMissing(res)) return;
    if (!res.ok) throw Error(res.status);
    const data = res.body;
    if (!data.state) throw Error('Missing state');
    render(data.state);
    if (after) after({ ...data, previous });
    else if (data.message) {
      if (activeTab === 'home') bubble(data.message);
      else toast(data.message);
    }
    if (data.state.rev > previous) hap('light');
    if (data.daily) showDaily(data.daily);
  } catch (err) {
    console.error(err);
    toast('Не удалось подтвердить действие. Обновляем данные…');
    setTimeout(sync, 500);
  } finally {
    busy = false;
    $('app').removeAttribute('aria-busy');
  }
}
function loadTop() {
  request('/api/top?initData=' + encodeURIComponent(INIT))
    .then(function (r) {
      return r.body;
    })
    .then(function (res) {
      var box = $('topList');
      var rows = res.rows || [];
      if (!rows.length) {
        box.textContent = 'Питомцев ещё нет — позови друзей!';
        return;
      }
      var medals = ['🥇', '🥈', '🥉'];
      box.innerHTML = '';
      box.classList.remove('muted');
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
          STAGE_NAMES[Math.min(row.stage || 0, 5)] +
          '</span>' +
          '<span class="pts">' +
          row.care_score +
          ptsWord(row.care_score) +
          '</span>';
        box.appendChild(div);
      });
    })
    .catch(function () {
      $('topList').textContent = 'Нет связи 😿';
    });
}

function ptsWord(n) {
  var m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return ' очко';
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return ' очка';
  return ' очков';
}

function initFriends() {
  if (!USER.id) return;
  var code = 'ref_' + USER.id;
  var link = 'https://t.me/' + BOT + '?start=' + code;
  $('refCode').textContent = code;
  $('refLink').textContent = link;
  $('copyBtn').onclick = function () {
    var done = function () {
      $('copyBtn').textContent = 'Ссылка скопирована';
      setTimeout(function () {
        $('copyBtn').textContent = 'Скопировать приглашение';
      }, 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(link)
        .then(done)
        .catch(() => toast('Скопируй ссылку ниже вручную'));
    } else {
      var ta = document.createElement('textarea');
      ta.value = link;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        done();
      } catch (e) {}
      document.body.removeChild(ta);
    }
  };
  $('promoBtn').onclick = submitPromo;
  $('promoInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') submitPromo();
  });
}

function submitPromo() {
  var input = $('promoInput');
  var code = (input.value || '').trim();
  if (!code) {
    toast('Введи промокод');
    return;
  }
  doAction('promo', code);
  input.value = '';
}

/* ==================== РЕНЕЙМ ==================== */

function openRename() {
  if (!pet) return;
  $('rnInput').value = pet.name || '';
  $('renameModal').showModal();
  telegramBack();
  updateRenameUi();
  $('rnInput').focus();
  $('rnInput').select();
}

/* «Сохранить» подсвечена только при реально изменённом имени;
   ошибка — когда ввод упёрся в лимит длины */
function updateRenameUi() {
  var raw = $('rnInput').value || '';
  var name = raw.trim().replace(/\s+/g, ' ');
  var changed = !!name && !!pet && name !== pet.name;
  $('rnSave').disabled = !changed;
  $('rnSave').classList.toggle('changed', changed);
  $('rnErr').textContent = raw.length + ' из ' + NAME_MAX + ' символов';
}

function closeRename() {
  $('renameModal').close();
}

function submitRename() {
  var name = ($('rnInput').value || '').trim().replace(/\s+/g, ' ');
  if (!name) {
    toast('Имя не может быть пустым 🙃');
    return;
  }
  if (name.length > NAME_MAX) {
    toast('Имя длиннее ' + NAME_MAX + ' символов 🤏');
    return;
  }
  closeRename();
  if (pet && name === pet.name) return;
  doAction('rename', name);
}

function questMeta(id) {
  return (
    (META.quests_pool || []).filter(function (q) {
      return q.id === id;
    })[0] || { id: id, title: id, reward: 0 }
  );
}

function renderQuests(p) {
  var box = $('questList');
  box.innerHTML = '';
  var qs = p.quests || [];
  var total = 0,
    all = qs.length > 0;
  qs.forEach(function (q) {
    var m = questMeta(q[0]);
    var done = q[2] >= q[1];
    if (!done) all = false;
    if (!p.life.claimed.includes(q[0])) total += m.reward || 0;
    var row = document.createElement('div');
    row.className = 'qrow';
    row.innerHTML =
      '<div class="qt"><span>' +
      (done ? '✓ ' : '') +
      m.title +
      '</span>' +
      '<span class="qr">+' +
      m.reward +
      '🪙</span></div>' +
      '<div class="qbar"><div class="qfill' +
      (done ? ' done' : '') +
      '" style="width:' +
      Math.min(100, Math.round((q[2] / q[1]) * 100)) +
      '%"></div></div>' +
      '<div class="qmeta">' +
      Math.min(q[2], q[1]) +
      ' из ' +
      q[1] +
      '</div>';
    if (!done) {
      row.classList.add('go');
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.onclick = () => goWish(q[0]);
      row.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          row.click();
        }
      };
    }
    box.appendChild(row);
  });
  if (!qs.length) box.innerHTML = '<div class="muted">Желания появятся позже.</div>';
  var btn = $('questClaim');
  btn.disabled = !all || !!p.q_claimed;
  btn.textContent = p.q_claimed
    ? 'Бонус получен'
    : all
      ? 'Забрать ' + (total + META.quest_bonus) + ' монет'
      : 'Бонус за три желания +' + META.quest_bonus + '🪙';
}

function renderRoom(p) {
  var box = $('roomList');
  box.innerHTML = '';
  var room = p.room || {};
  (META.room || []).forEach(function (r) {
    var lvl = room[r.id] || 0;
    var maxed = lvl >= (r.prices || []).length;
    var row = document.createElement('div');
    row.className = 'shoprow';
    // картинка текущего уровня; на нуле — превью 1-го уровня приглушённая
    var show = Math.max(1, Math.min(lvl, (r.prices || []).length));
    row.innerHTML =
      '<div class="sico' +
      (lvl ? '' : ' locked') +
      '"><img class="sico-img" src="' +
      art('room/' + r.id + '_' + show + '.png') +
      '" alt=""></div>' +
      '<div class="info"><div class="t">' +
      titleOnly(r.title) +
      ', ур. ' +
      lvl +
      '</div>' +
      '<div class="d">' +
      r.desc +
      '</div></div>';
    var btn = document.createElement('button');
    btn.className = 'buy';
    if (maxed) {
      btn.textContent = 'MAX';
      btn.disabled = true;
    } else {
      var price = r.prices[lvl];
      btn.textContent = price + '🪙';
      btn.disabled = p.coins < price;
      btn.onclick = function () {
        doAction('buy', r.id);
      };
    }
    row.appendChild(btn);
    box.appendChild(row);
  });
  var pend = Math.round(p.tree_pending || 0);
  var tb = $('treeBtn');
  tb.hidden = !(room.tree > 0);
  tb.disabled = pend < 1;
  tb.textContent = pend >= 1 ? 'Собрать ' + pend + '🪙' : '🌳 Дерево копит монеты…';
}

var ROOM_MAX_LVL = { bowl: 3, bed: 3, zone: 3, tree: 2 };

// оверлеи улучшений на картинке комнаты (домашний экран)
function renderRoomItems(p) {
  var box = $('roomItems');
  if (!box) return;
  var room = p.room || {};
  var html = '';
  ['bowl', 'zone', 'tree', 'bed'].forEach(function (id) {
    var lvl = room[id] || 0;
    if (lvl > 0) {
      html +=
        '<img class="ritem r-' +
        id +
        '" src="' +
        art('room/' + id + '_' + Math.min(lvl, ROOM_MAX_LVL[id]) + '.png') +
        '" alt="">';
    }
  });
  box.innerHTML = html;
}

function renderFrags(p) {
  var box = $('fragsList');
  box.innerHTML = '';
  var frags = p.frags || {};
  var any = false;
  Object.keys(META.frag_need).forEach(function (id) {
    var have = frags[id] || 0;
    var owned = (p.pets || []).indexOf(id) >= 0;
    if (have > 0 && !owned) any = true;
    var sm = speciesMeta(id);
    var row = document.createElement('div');
    row.className = 'qrow';
    row.innerHTML =
      '<div class="qt"><span>' +
      sm.title +
      '</span>' +
      '<span class="qr">' +
      (owned ? '✅ в коллекции' : have + '/' + META.frag_need[id] + ' 🧩') +
      '</span></div>' +
      '<div class="qbar"><div class="qfill' +
      (owned ? ' done' : '') +
      '" style="width:' +
      (owned ? 100 : Math.min(100, Math.round((have / META.frag_need[id]) * 100))) +
      '%"></div></div>';
    box.appendChild(row);
  });
  $('fragsHint').textContent = any
    ? 'Собери все осколки, чтобы получить питомца.'
    : 'Осколки есть в мифическом сундуке. За повторного питомца получишь 150 монет.';
}

function renderVisit(p) {
  var fr = (META.friend || [])[0] || { need: 10, title: '💍 Кольцо дружбы' };
  var pts = p.friend_pts || 0;
  var owned = (p.acc || []).indexOf('ring') >= 0;

  $('friendBar').style.width = (owned ? 100 : Math.min(100, Math.round((pts / fr.need) * 100))) + '%';
  $('friendLabel').textContent = owned
    ? 'Кольцо можно надеть в лавке.'
    : pts + ' из ' + fr.need + ' очков дружбы';
}

function renderProgress(p) {
  var maxL = META.max_level || 30;
  $('prLevel').textContent = p.level + ' из ' + maxL;
  $('prFill').style.width =
    (p.level >= maxL ? 100 : Math.min(100, Math.round(((p.xp || 0) / (p.xp_need || 1)) * 100))) + '%';
  $('prXp').textContent =
    p.level >= maxL
      ? 'Дом достиг высшего уровня'
      : (p.xp || 0) + ' / ' + (p.xp_need || 1) + ' XP до уровня ' + (p.level + 1);
  $('prGen').textContent = p.gen;
  var cls = (META.classes || []).filter(function (x) {
    return x.id === p.cls;
  })[0];
  $('prClass').textContent = cls ? cls.title : 'пока без класса';
  $('prClassDesc').textContent = cls ? cls.desc : 'Класс определится, когда питомец вырастет';
  var nowS = Math.floor(Date.now() / 1000);
  var boostEl = $('prBoost');
  if (p.boost_until && p.boost_until > nowS) {
    boostEl.hidden = false;
    boostEl.textContent = 'Бонус опыта действует ещё ' + Math.ceil((p.boost_until - nowS) / 60) + ' мин';
  } else {
    boostEl.hidden = true;
  }

  var box = $('hallList');
  box.innerHTML = '';
  var hall = p.hall || [];
  if (!hall.length) {
    box.replaceChildren();
  } else {
    hall
      .slice()
      .reverse()
      .forEach(function (h) {
        var sm = speciesMeta(h[0]);
        var hc = (META.classes || []).filter(function (x) {
          return x.id === h[1];
        })[0];
        var row = document.createElement('div');
        row.className = 'strow';
        row.innerHTML =
          '<span>' +
          sm.title +
          (hc ? ', ' + hc.title : '') +
          '</span>' +
          '<span class="v">поколение ' +
          h[2] +
          '</span>';
        box.appendChild(row);
      });
  }
  var btn = $('prestigeBtn');
  var ready = p.stage >= 3 && p.level >= maxL;
  btn.disabled = !ready;
  btn.textContent = ready
    ? 'Новое поколение'
    : p.stage < 3
      ? 'Нужен взрослый питомец'
      : 'Нужен ' + maxL + '-й уровень (сейчас ' + p.level + ')';
}

function renderAchv(p) {
  var box = $('achvList');
  box.innerHTML = '';
  var got = p.achv || [];
  (META.achv || []).forEach(function (a) {
    var done = got.indexOf(a.id) >= 0;
    var pr = ACHV_PROG[a.id] || [0, 1];
    var pct = done ? 100 : Math.min(100, Math.round(((pr[0] || 0) / (pr[1] || 1)) * 100));
    var row = document.createElement('div');
    row.className = 'qrow';
    row.innerHTML =
      '<div class="qt"><span>' +
      (done ? '🏅 ' : '🔒 ') +
      a.title +
      (a.title_reward ? ' <b>' + a.title_reward + '</b>' : '') +
      '</span>' +
      '<span class="qr">+' +
      a.gems +
      '💎</span></div>' +
      '<div class="qbar"><div class="qfill' +
      (done ? ' done' : '') +
      '" style="width:' +
      pct +
      '%"></div></div>' +
      '<div class="qmeta">' +
      (done ? 'получено' : Math.min(pr[0], pr[1]) + '/' + pr[1]) +
      ' ' +
      a.desc +
      '</div>';
    box.appendChild(row);
  });
}

function submitVisit() {
  var input = $('visitInput');
  var v = input.value.trim().replace(/^ref_/i, '');
  if (!/^\d{3,}$/.test(v)) {
    toast('Введи код друга, например ref_123456.');
    return;
  }
  doAction('visit', v);
  input.value = '';
}

function initProgress() {
  $('questClaim').onclick = function () {
    doAction('quest_claim');
  };
  $('treeBtn').onclick = function () {
    doAction('collect_tree');
  };
  $('visitBtn').onclick = submitVisit;
  $('visitInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') submitVisit();
  });
  $('prestigeBtn').onclick = () =>
    choose('Начать новое поколение?', [
      [
        'Начать новое поколение',
        'Питомец станет наставником. Уровень дома сохранится.',
        () => doAction('prestige'),
      ],
    ]);
}
let dailyShownKey = null,
  pendingDaily = null;
function flushDaily() {
  if (pendingDaily && !document.querySelector('dialog[open],.open')) showDaily(pendingDaily);
}
function showDaily(daily) {
  if (!daily || !META.daily_rewards.length) return;
  if (document.querySelector('dialog[open],.open')) {
    pendingDaily = daily;
    return;
  }
  pendingDaily = null;
  const key = daily.cycle_day + ':' + pet.streak;
  if (dailyShownKey === key) return;
  dailyShownKey = key;
  const grid = $('dailyGrid'),
    gift = $('giftToday');
  grid.replaceChildren();
  gift.replaceChildren();
  META.daily_rewards.forEach((reward, i) => {
    const today = i + 1 === daily.cycle_day;
    const cell = elem(
      grid,
      'div',
      'dcell' + (today ? ' today' : i + 1 < daily.cycle_day ? ' done' : ''),
    );
    const title = reward.coins
      ? reward.coins + ' ' + pluralRu(reward.coins, 'монета', 'монеты', 'монет')
      : titleOnly(reward.label);
    cell.setAttribute('aria-label', 'День ' + (i + 1) + ', ' + title);
    elem(cell, 'div', 'dday', i + 1);
    const icon = elem(cell, 'img');
    icon.src = reward.coins ? art('coin.png') : reward.item ? art(reward.item + '.png') : pixel('box');
    icon.alt = '';
    elem(cell, 'div', 'drw', reward.coins || '×1');
    if (today) {
      cell.setAttribute('aria-current', 'date');
      gift.append(icon.cloneNode(), title);
    }
  });
  $('dailyStreak').textContent =
    pet.streak === 1
      ? 'Подарок получен. Загляни завтра за следующим!'
      : 'Подарок получен. Ты заходишь ' +
        pet.streak +
        ' ' +
        pluralRu(pet.streak, 'день', 'дня', 'дней') +
        ' подряд.';
  $('dailyModal').showModal();
  telegramBack();
}
function closeDaily() {
  $('dailyModal').close();
}

async function sync() {
  if (
    syncing ||
    busy ||
    (pet && document.hidden) ||
    document.activeElement?.matches('input,select') ||
    G ||
    document.querySelector('dialog[open]')
  )
    return;
  const version = generation;
  syncing = true;
  try {
    const res = await apiState();
    if (handleAuthOrMissing(res)) return;
    if (!res.ok) throw Error(res.status);
    const data = res.body;
    if (version !== generation) {
      if (data.daily) showDaily(data.daily);
      return;
    }
    const initial = !pet;
    META = data.meta;
    NAME_MAX = META.care.name_limit;
    $('rnInput').maxLength = NAME_MAX;

    $('rnErr').textContent = 'Максимум ' + NAME_MAX + ' символов';
    SPECIES_META = META.species;
    SHOP = META.shop.map((it) => ({ ...it, ico: (it.id === 'med' ? 'potion' : it.id) + '.png' }));
    ACHV_PROG = data.achv_progress || {};
    BOT = data.bot;
    render(data.pet);
    if (initial) {
      initFriends();
      initProgress();
      resumePage();
      $('app').hidden = false;
      $('notice').hidden = true;
    }
    if (data.daily) showDaily(data.daily);
  } catch (err) {
    console.error(err);
    if ($('app').hidden) renderError('Не удалось загрузить комнату', 'Проверь соединение');
    else toast('Нет связи. Повторим обновление позже.');
  } finally {
    syncing = false;
  }
}
function boot() {
  if (!authed()) return renderError('Нет данных Telegram', 'Открой игру через меню бота');
  document.querySelectorAll('[data-icon]').forEach((img) => (img.src = art(img.dataset.icon + '.png')));
  tg.ready();
  tg.expand();
  try {
    tg.setHeaderColor('#faf8f1');
    tg.setBackgroundColor('#faf8f1');
  } catch (_) {}
  document.querySelectorAll('[data-tab]').forEach((t) => (t.onclick = () => showTab(t.dataset.tab)));
  document
    .querySelectorAll('[data-group]')
    .forEach((t) => (t.onclick = () => showTab(activeTab, +t.dataset.group)));
  initWorld();
  bindDialogs();
  $('btnRename').onclick = openRename;
  $('rnCancel').onclick = closeRename;
  $('rnSave').onclick = submitRename;
  $('rnInput').oninput = updateRenameUi;
  $('rnInput').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      if (!$('rnSave').disabled) submitRename();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeRename();
    }
  };
  $('cancel').onclick = () => $('sheet').close();
  $('dailyClaim').onclick = closeDaily;
  $('avatar').onclick = () => showTab('shop', 3);
  $('wallet').onclick = () => showTab('shop');
  $('quickQuest').onclick = () => showTab('games', 1);
  $('btnFeed').onclick = $('eggBox').onclick = feed;
  $('petWrap').onclick = () => ($('touch').disabled ? bubble('Ещё немного…') : $('touch').click());
  for (const [id, action] of Object.entries({
    btnClean: 'clean',
    btnSleep: 'sleep',
    btnPlay: 'play',
    touch: 'pet',
  })) {
    $(id).onclick = () => doAction(action);
  }
  document.addEventListener('visibilitychange', sync);
  setInterval(careClock, 1000);
  setInterval(sync, 30000);
  sync();
}
