'use strict';
let page = 'journal',
  selectedRoute = 'yard',
  recipeFirst = '',
  placing = '',
  clockOffset = 0,
  selectedFriend = '',
  backFrom = 'home';
const lifePages = {
  journal: 'Дневник',
  album: 'Альбом',
  traits: 'Характер',
  family: 'Семья',
  rooms: 'Дом',
  decor: 'Мебель',
  paint: 'Отделка',
  garden: 'Сад',
  kitchen: 'Кухня',
  storage: 'Кладовая',
  workshop: 'Мастерская',
  pond: 'Аквариум',
  bath: 'Ванная',
  yard: 'Двор',
  playroom: 'Игровая',
  weather: 'Погода',
  collection: 'Коллекции',
  neighbor: 'В гостях',
  shared: 'Общий дом',
};
const groups = [
  ['journal', 'album', 'traits', 'family'],
  ['rooms', 'decor', 'paint'],
  ['garden', 'kitchen', 'storage', 'collection'],
  ['weather', 'yard', 'pond'],
  ['neighbor', 'shared'],
];
const formIcon = (id) => ({ trail: 'plant', hearth: 'friends', hunter: 'crown', comet: 'star' })[id];
const nowWorld = () => Math.floor(Date.now() / 1000 + clockOffset);
function elem(parent, tag, cls, label) {
  const e = document.createElement(tag);
  e.className = cls || '';
  if (label != null) e.textContent = label;
  parent.append(e);
  return e;
}
function btn(parent, label, fn, disabled = false, cls = 'chipBtn') {
  const b = elem(parent, 'button', cls, label);
  b.disabled = !!disabled;
  b.onclick = fn;
  return b;
}
function iconBtn(parent, label, icon, fn) {
  const b = btn(parent, label, fn, false, 'short');
  b.prepend(tile(icon));
  return b;
}
const copyLine = (parent, t) => elem(parent, 'div', 'detail', t);
const wd = () => META.world;
const start = (action, arg) => () => doAction(action, arg);
function row(parent, title, detail, icon) {
  const r = elem(parent, 'div', 'lifeRow');
  if (icon) r.append(tile(icon));
  const m = elem(r, 'div', 'desc');
  elem(m, 'b', '', title);
  if (detail) copyLine(m, detail);
  return r;
}
function card(title, info, root = $('lifeBody')) {
  const box = elem(root, 'div', 'card lifeCard');
  if (title) elem(box, 'h2', '', title);
  if (info) copyLine(box, info);
  return box;
}
function until(box, time, done = 'Готово') {
  const node = elem(box, 'span', 'clock', time > nowWorld() ? humanLeft(time - nowWorld()) : done);
  if (time > nowWorld()) node.dataset.until = time;
  return node;
}
function openLife(name) {
  page = name;
  backFrom = ['neighbor', 'shared'].includes(name) ? 'stats' : 'home';
  showTab('life');
  drawPage();
}
function goWish(id) {
  const dest = { garden: 'garden', forage: 'weather', meal: 'kitchen' }[id];
  if (dest) openLife(dest);
  else showTab(id === 'exp1' ? 'battle' : id === 'mg2' ? 'games' : 'home');
}
function initWorld() {
  $('backHome').onclick = () => showTab(backFrom, backFrom === 'stats' ? 2 : 0);
  $('weather').onclick = () => openLife('weather');
  for (const [label, id, icon] of [
    ['Дневник', 'journal', 'book'],
    ['Домик', 'rooms', 'house'],
    ['Сад', 'garden', 'plant'],
    ['Друзья', 'friends', 'friends'],
  ]) {
    iconBtn($('shortcuts'), label, icon, () =>
      id === 'friends' ? showTab('stats', 2) : openLife(id),
    ).id = 'shortcut-' + id;
  }
  setInterval(() => {
    let refresh = false;
    for (const n of document.querySelectorAll('[data-until]')) {
      const dt = +n.dataset.until - nowWorld();
      n.textContent = dt > 0 ? humanLeft(dt) : 'Готово';
      if (dt <= 0) {
        delete n.dataset.until;
        refresh = true;
      }
    }
    if (refresh) sync();
  }, 1000);
  setInterval(() => {
    if (
      activeTab !== 'home' ||
      !pet?.stage ||
      pet.sleeping ||
      document.hidden ||
      matchMedia('(prefers-reduced-motion:reduce)').matches
    )
      return;
    const values = Object.values(pet.life.layout),
      pos = values.length ? +values[Math.floor(Math.random() * values.length)] : null;
    const target =
      pos == null ? (Math.random() > 0.5 ? 62 : 38) : Math.max(26, Math.min(74, spots[pos][0]));
    const actor = $('petWrap');
    const from = parseFloat(actor.style.left) || 50;
    const dest = from === 50 ? target : 50;
    actor.style.left = dest + '%';
    actor.animate([{ translate: '0 0' }, { translate: '0 -5px' }, { translate: '0 0' }], {
      duration: 320,
      iterations: 5,
    });
    for (let i = 1; i < 5; i++) {
      const foot = tile('paw');
      foot.className = 'print';
      foot.style.left = from + ((dest - from) * i) / 5 + '%';
      foot.style.top = 84 + (i % 2) * 3 + '%';
      foot.style.animationDelay = i * 0.28 + 's';
      $('atmos').append(foot);
      setTimeout(() => foot.remove(), 4000);
    }
    if (dest !== 50 && pos != null) {
      const id = Object.keys(pet.life.layout).find((k) => +pet.life.layout[k] === pos);
      const obj = [...$('objects').children].find((el) => el.dataset.item === id);
      obj?.firstChild.animate([{ translate: '0 0' }, { translate: '0 -15px' }, { translate: '0 0' }], {
        duration: 520,
        delay: 1500,
        iterations: id === 'ball' ? 3 : 1,
      });
    }
  }, 8500);
}
function renderWorld(p) {
  const w = p.life,
    sky = w.climate || {},
    z = $('atmos');
  clockOffset = w.now - Date.now() / 1000;
  for (const id of ['weather', 'shortcuts', 'headline']) $(id).hidden = !p.stage;
  $('weather').textContent = sky.sky || 'Погода';
  tint(z, w.theme);
  if (p.stage && (sky.night || p.sleeping)) $('scene').src = art('night.png');
  const dusk = [6, 7, 18, 19].includes(sky.hour);
  z.style.backgroundColor = dusk ? '#fc9d6240' : sky.night ? '#39307a30' : 'transparent';
  const sceneKey = sky.sky + ':' + sky.night + ':' + p.sleeping;
  if (z.dataset.sky !== sceneKey) {
    z.replaceChildren();
    z.dataset.sky = sceneKey;
    const win = elem(z, 'div', 'windowFx');
    if (sky.sky === 'Туман') win.style.background = '#ebefff88';
    if (['Снег', 'Дождь', 'Гроза', 'Звездопад'].includes(sky.sky))
      for (let i = 0; i < 19; i++) {
        const drop = elem(
          win,
          'i',
          sky.sky === 'Снег' ? 'flake' : sky.sky === 'Звездопад' ? 'meteor' : 'rain',
        );
        drop.style.left = ((i * 37) % 100) + '%';
        drop.style.animationDelay = -i * 0.39 + 's';
      }
    if (!p.sleeping && !sky.night && sky.sky === 'Ясно') {
      const insect = tile('flutter');
      insect.className = 'bug';
      win.append(insect);
    }
  }
  $('petBase').style.filter = $('portrait').style.filter = coatFilter(w.coat);
  const petNode = $('petWrap');
  petNode.dataset.pattern = w.pattern;
  petNode.dataset.age = p.stage;
  if (p.sleeping) petNode.style.left = '50%';
  petNode.querySelector('.formBadge')?.remove();
  if (w.form && !p.sleeping) {
    const i = tile(formIcon(w.form), wd().forms[w.form]);
    i.className = 'formBadge';
    petNode.append(i);
  }
  objects($('objects'), p.stage ? w : {}, true);
  if (w.used_at && nowWorld() - w.used_at < 4 && w.layout[w.used] != null)
    petNode.style.left = Math.min(74, Math.max(26, spots[w.layout[w.used]][0])) + '%';
  $('shortcut-journal').classList.toggle('dot', !!w.story);
  $('shortcut-friends').classList.toggle('dot', Object.keys(p.social.inbox || {}).length > 0);
  const lead = $('headline');
  lead.replaceChildren();
  if (p.stage) {
    const event = w.story?.[1] || w.diary[0]?.[1];
    if (event) {
      const b = btn(lead, event, () => openLife('journal'), false, 'news lead');
      b.prepend(tile(w.story?.[0] === 'frog' ? 'frog' : 'book'));
    }
  }
  const identity = $('identity');
  identity.replaceChildren();
  if (p.stage) {
    const r = row(
      identity,
      w.traits.map((k) => wd().traits[k]).join(', '),
      'Привязанность ' + w.bond + '/100',
      'friends',
    );
    btn(r, 'Паспорт', () => openLife('traits'));
  }
  renderNeighbors(p);
  if (activeTab === 'life' && !document.activeElement?.matches('input')) drawPage();
}
function drawPage() {
  const tabs = $('lifeTabs');
  tabs.replaceChildren();
  $('lifeBody').replaceChildren();
  $('lifeTitle').textContent = lifePages[page];
  for (const k of groups.find((g) => g.includes(page)) || ['rooms', page])
    btn(tabs, lifePages[k], () => openLife(k), false, k === page ? 'picked' : '').setAttribute(
      'aria-pressed',
      String(k === page),
    );
  const w = pet.life,
    m = wd(),
    now = nowWorld();
  if (!pet.stage) {
    card('Вылупи питомца', 'Нажми на яйцо дома.');
    return;
  }
  if (m.rooms[page] && !w.rooms.includes(page)) {
    const cost = (w.rooms.length - 2) * 20;
    const b = card('Расширить дом', 'После покупки комната останется у всех поколений.');
    btn(b, 'Открыть за ' + cost + ' 🪙', start('expand', page), pet.coins < cost);
    return;
  }
  if (page === 'journal') {
    if (w.story) {
      const [id, txt, options] = w.story,
        b = card('Твой ход', txt);
      b.classList.add('story');
      b.prepend(tile(id === 'frog' ? 'frog' : 'book'));
      options.forEach((opt, i) => btn(b, opt, start('story', id + ':' + i)));
      copyLine(b, 'Через сутки питомец решит сам.');
    }
    if (w.follow) until(card('История продолжается', 'Следующая весточка придёт через'), w.follow[0]);
    if (w.walk) until(card('Гуляем вместе', w.walk[1]), w.walk[0]);
    const b = card('Пока тебя не было');
    for (const [t, msg] of w.diary) {
      const r = elem(b, 'div', 'entry');
      elem(
        r,
        'time',
        '',
        new Date(t * 1000).toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
      elem(r, 'span', '', msg);
    }
    limitList(b, '.entry');
  } else if (page === 'album') {
    const grid = elem($('lifeBody'), 'div', 'photos');
    for (const shot of w.album) {
      const b = btn(grid, '', () => viewPhoto(shot), false, 'photo');
      const i = new Image();
      i.src = art(speciesMeta(shot[2]).img);
      i.style.filter = coatFilter(shot[5]);
      const p = elem(b, 'div', 'polaroid');
      p.style.backgroundImage = 'url(' + art('room.png') + ')';
      p.append(i);
      if (shot[6]) {
        const guest = new Image();
        guest.src = art(speciesMeta(shot[6]).img);
        p.append(guest);
      }
      elem(b, 'b', '', shot[1]);
      copyLine(b, new Date(shot[0] * 1000).toLocaleDateString('ru-RU'));
    }
    limitList(grid, '.photo');
  } else if (page === 'traits') {
    const b = card(pet.name, w.traits.map((t) => m.traits[t]).join(', '));
    row(b, 'Привязанность ' + w.bond + '/100', '', 'friends');
    row(b, 'Люблю ' + m.items[w.like], 'Не люблю ' + m.items[w.dislike]);
    row(b, 'Любимая игрушка. ' + m.decor[w.toy][0], 'Страх. ' + w.fear, w.toy);
    row(b, m.coats[w.coat], ['Однотонный', 'Веснушки', 'Ромб', 'Пятнышки'][w.pattern]);
    const f = card(
      m.forms[w.form] || 'Кем я вырасту?',
      'С трёх дней можно выбрать форму. На седьмой день привычки определят её сами.',
    );
    const tips = {
      trail: 'Походы помогают находить ещё один предмет.',
      hearth: 'Кормление и ласка дают бонус. Объятия приносят ещё 5 радости.',
      hunter: 'Игры и рыбалка возвращают 3 энергии за раунд.',
      comet: 'Посети 5 мест, найди руну и звёздную пыль. Сможешь находить звёзды во дворе.',
    };
    for (const [id, name] of Object.entries(m.forms)) {
      const r = row(f, name, tips[id], formIcon(id));
      const need = id === 'comet' ? 1 : 3,
        score = w.scores[id];
      btn(
        r,
        w.form === id ? 'Моя' : score >= need ? 'Выбрать' : score + '/' + need,
        start('evolve', id),
        pet.stage < 2 || score < need || w.form === id || (w.form && id !== 'comet'),
      );
    }
    const s = card('Режим сна', 'Выбери местное время отбоя. Сон длится 8 часов.');
    for (const k of ['21', '23', '1', 'off'])
      btn(
        s,
        k === 'off' ? 'Вручную' : k + ':00',
        start('schedule', k),
        k === (w.bedtime || '23'),
      ).setAttribute('aria-pressed', String(k === (w.bedtime || '23')));
    const n = card(
      'Весточки из похода',
      'Одно сообщение в личный чат при развилке. Можно отключить в любой момент.',
    );
    btn(n, w.bell ? 'Выключить' : 'Включить', start('bell', w.bell ? 'off' : 'on'));
  } else if (page === 'family') {
    const b = card(
      'Семейное древо',
      'Новое поколение наследует черту характера и может получить окрас родителя. Старшие иногда заглядывают домой.',
    );
    for (const [name, id, gen, form, coat] of [
      [pet.name, pet.species, pet.gen, w.form, w.coat],
      ...w.family,
    ]) {
      const r = row(b, name, 'Поколение ' + gen + ', ' + (m.forms[form] || m.coats[coat]));
      const i = new Image();
      i.src = art(speciesMeta(id).img);
      i.style.filter = coatFilter(coat);
      r.prepend(i);
    }
    limitList(b, '.lifeRow');
    btn(b, 'Условия нового поколения', () => showTab('stats'));
  } else if (page === 'weather') {
    const c = w.climate || {},
      b = card(
        (c.season || 'Сегодня') + ', ' + (c.sky || 'Ясно').toLowerCase(),
        c.festival || 'За окном погода меняется каждые три часа.',
      );
    scene(b, 'yard');
    copyLine(b, 'В дождь можно найти грибы, ночью светлячков, а зимой льдинки.');
    if (c.season === 'Зима')
      btn(
        b,
        'Слепить снеговика за льдинку',
        start('snowman'),
        !pet.inv.ice || w.snowman === new Date().getUTCFullYear(),
      );
    if (c.trader) copyLine(b, 'Торговец во дворе угощает мёдом.');
    if (w.forage + 3600 > now) until(b, w.forage + 3600);
    else btn(b, 'Поискать сокровища', start('explore'));
    copyLine(b, 'Уже видели ' + (w.trophies.join(', ') || 'пока ничего'));
  } else if (page === 'neighbor' || page === 'shared') socialPage();
  else homePage(w, m, now);
}
async function viewPhoto(shot) {
  const cv = await postcard(shot);
  const blob = await new Promise((resolve) => cv.toBlob(resolve));
  const file = new File([blob], 'pet.png', { type: 'image/png' });
  const actions = [
    [
      'Сохранить PNG',
      '720 × 820',
      () => {
        const a = document.createElement('a');
        a.download = file.name;
        a.href = URL.createObjectURL(file);
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 15000);
      },
    ],
  ];
  const idx = pet.life.album.indexOf(shot);
  if (idx >= 0) actions.unshift(['Отправить в чат с ботом', '', start('postcard', idx + ':' + shot[0])]);
  if (navigator.canShare?.({ files: [file] }))
    actions.unshift(['Поделиться', '', () => navigator.share({ files: [file] }).catch(() => {})]);
  choose('Воспоминание', actions);
  const im = new Image();
  im.src = cv.toDataURL();
  im.alt = shot[1];
  im.className = 'previewImage';
  $('choices').prepend(im);
}
function scene(parent, id) {
  const box = elem(parent, 'div', 'landscape');
  landscape(elem(box, 'canvas'), id);
  return box;
}
function preview(parent, w, sp, coat, interactive = false) {
  const room = elem(parent, 'div', 'miniRoom');
  room.style.backgroundImage = 'url(' + art('room.png') + ')';
  tint(elem(room, 'div', 'tint'), w.theme);
  const img = elem(room, 'img', 'miniPet');
  img.src = art(speciesMeta(sp).img);
  img.style.filter = coatFilter(coat);
  const layer = elem(room, 'div', 'objects');
  objects(layer, w, interactive);
  return room;
}
function homePage(w, m, now) {
  if (page === 'rooms') {
    const b = card(
      'Мои комнаты',
      w.rooms.length === 8
        ? 'Все комнаты открыты'
        : w.rooms.length + ' из 8. Новая комната стоит ' + 20 * (w.rooms.length - 2) + ' 🪙',
    );
    const grid = elem(b, 'div', 'roomGrid');
    const icons = {
      bedroom: 'house',
      garden: 'plant',
      kitchen: 'cake',
      playroom: 'ball',
      workshop: 'box',
      pond: 'fish',
      bath: 'fountain',
      yard: 'tree',
    };
    for (const [id, title] of Object.entries(m.rooms)) {
      const r = iconBtn(grid, title, icons[id], () =>
        id === 'bedroom' ? showTab('home') : openLife(id),
      );
      if (!w.rooms.includes(id)) r.classList.add('locked');
    }
    btn(b, 'Улучшить миску и кровать', () => showTab('shop', 1));
  } else if (page === 'decor' || page === 'paint') {
    const box = card(
      '',
      page === 'decor' ? 'Выбери предмет, затем точку в комнате.' : 'Изменения сразу появятся дома.',
    );
    const room = preview(box, w, pet.species, w.coat);
    if (page === 'paint') {
      for (const [key, arr] of Object.entries(m.palettes)) {
        elem(box, 'h3', '', { wall: 'Обои', floor: 'Пол', light: 'Освещение' }[key]);
        arr.forEach((name, i) =>
          btn(box, name, start('decorate', key + ':' + i), (w.theme[key] || 0) === i).setAttribute(
            'aria-pressed',
            String((w.theme[key] || 0) === i),
          ),
        );
      }
      return;
    }
    if (placing && w.decor[placing]) {
      spots.forEach(([x, y], i) => {
        const p = btn(
          room,
          '+',
          () => {
            const k = placing;
            placing = '';
            doAction('place', k + ':' + i);
          },
          Object.values(w.layout).includes(String(i)),
          'spot',
        );
        p.setAttribute('aria-label', 'Место ' + (i + 1));
        p.style.left = x + '%';
        p.style.top = y + '%';
      });
      copyLine(box, 'Выбрано ' + m.decor[placing][0]);
      btn(box, 'Отмена', () => {
        placing = '';
        drawPage();
      });
    }
    for (const [id, [name, price]] of Object.entries(m.decor)) {
      const has = w.decor[id],
        on = w.layout[id] != null,
        r = row(box, name, has ? (on ? 'В комнате' : 'На складе') : '', id);
      if (has) {
        btn(r, 'Поставить', () => {
          placing = id;
          drawPage();
          $('app').scrollTop = 0;
        });
        if (on) btn(r, 'Убрать', start('place', id + ':off'));
      } else btn(r, price + ' 🪙', start('furnish', id), pet.coins < price);
    }
  } else if (page === 'garden') {
    const b = card('Три грядки', 'Выбери семена и полей грядку. Созревший урожай не пропадёт.');
    const picture = scene(b, 'garden');
    for (let i = 0; i < 3; i++) {
      const [seed, at] = w.garden[i] || [];
      const r = row(b, seed ? m.items[seed] : 'Грядка ' + (i + 1), seed ? 'Урожай × 2' : 'Земля готова');
      if (!seed) {
        btn(r, 'Посадить', () =>
          choose(
            'Бесплатные семена',
            Object.entries(m.seeds).map(([k, t]) => [
              m.items[k],
              humanDur(t),
              start('plant', i + ':' + k),
            ]),
          ),
        );
        continue;
      }
      const img = tile('plant');
      img.style.left = 21 + i * 29 + '%';
      img.style.width = (at && at <= now ? 20 : at ? 12 : 6) + '%';
      picture.append(img);
      if (!at) btn(r, 'Полить', start('water', String(i)));
      else if (at > now) until(r, at);
      else btn(r, 'Собрать', start('harvest', String(i)));
    }
    btn(b, 'На кухню', () => openLife('kitchen'));
  } else if (page === 'kitchen') {
    const b = card(
      w.dish ? m.recipes[w.dish[0]] : 'Что приготовим?',
      w.dish
        ? 'Блюдо восстановит 50 сытости, 20 настроения и 10 энергии.'
        : 'Выбери два продукта. Неудачная проба ничего не тратит.',
    );
    scene(b, 'kitchen');
    if (w.dish) {
      if (w.dish[1] > now) until(b, w.dish[1]);
      else btn(b, 'Угостить питомца', start('eat'));
    } else {
      if (!pet.inv[recipeFirst]) recipeFirst = '';
      for (const k of [...new Set(Object.keys(m.recipes).flatMap((key) => key.split('+')))])
        if (pet.inv[k])
          btn(
            b,
            m.items[k] + ' ×' + pet.inv[k],
            () => {
              if (recipeFirst === k) {
                recipeFirst = '';
                drawPage();
                return;
              }
              if (!recipeFirst) {
                recipeFirst = k;
                drawPage();
                return;
              }
              const first = recipeFirst;
              recipeFirst = '';
              doAction('cook', first + ':' + k);
            },
            false,
            recipeFirst === k ? 'chipBtn chosen' : 'chipBtn',
          );
      btn(b, 'За продуктами', () => openLife('storage'));
    }
    const recipes = card('Рецепты ' + w.recipes.length + '/' + Object.keys(m.recipes).length);
    for (const [key, name] of Object.entries(m.recipes)) {
      const known = w.recipes.includes(key),
        pair = key.split('+');
      const r = row(
        recipes,
        known ? name : 'Неизвестное блюдо',
        pair.map((k) => m.items[k]).join(' + '),
      );
      if (!w.dish)
        btn(
          r,
          known ? 'Готовить' : 'Проба',
          start('cook', pair.join(':')),
          pair.some((k) => !pet.inv[k]),
        );
    }
  } else if (page === 'storage' || page === 'collection') {
    const book = page === 'collection';
    const b = card(
      book
        ? 'Находки ' +
            Object.keys(m.items).filter((k) => w.seen.includes(k)).length +
            '/' +
            Object.keys(m.items).length
        : 'Кладовая',
      'В походах встречаются редкие материалы.',
    );
    for (const [k, name] of Object.entries(m.items)) {
      const seen = w.seen.includes(k) || pet.inv[k];
      if (!book && !pet.inv[k] && !m.market[k]) continue;
      const r = row(b, !seen && book ? '???' : name, book ? '' : 'В запасе ' + (pet.inv[k] || 0), k);
      if (book && !seen) r.firstChild.style.filter = 'brightness(0) opacity(.18)';
      if (book) {
        const route = Object.keys(m.routes).find((id) => m.routes[id][2] === k);
        copyLine(
          r,
          seen
            ? 'Найдено'
            : route
              ? battleMeta().expeditions.find((e) => e.id === route).title
              : 'Предстоит открыть',
        );
      } else if (m.market[k])
        btn(r, 'Купить за ' + m.market[k] + ' 🪙', start('market', k), pet.coins < m.market[k]);
    }
    limitList(b, '.lifeRow');
  } else if (page === 'workshop') {
    const b = card('Собери своими лапами', 'На каждый предмет понадобится два материала.');
    scene(b, page);
    for (const [id, [name, price, item]] of Object.entries(m.decor)) {
      const r = row(b, name, m.items[item] + ' ' + (pet.inv[item] || 0) + '/2', id);
      btn(r, w.decor[id] ? 'Есть' : 'Создать', start('craft', id), w.decor[id] || !(pet.inv[item] >= 2));
    }
    btn(b, 'К расстановке', () => openLife('decor'));
  } else {
    const b = card('');
    const picture = scene(b, page);
    if (page === 'pond') {
      w.fish.forEach((name, i) => {
        const f = tile('fish', name);
        f.className = 'swim';
        f.style.left = 15 + i * 17 + '%';
        f.style.bottom = 10 + (i % 3) * 20 + '%';
        f.style.filter = 'hue-rotate(' + i * 65 + 'deg)';
        picture.append(f);
      });
      copyLine(b, 'Улов ' + w.fish.length + '/5. Выиграй хотя бы один заброс в рыбалке.');
      for (const fish of m.fish) row(b, w.fish.includes(fish) ? fish : '???');
      btn(b, 'На рыбалку', () => showTab('games'));
    } else {
      const i = new Image();
      i.src = art(speciesMeta(pet.species).img);
      i.className = 'scenePet';
      picture.append(i);
      if (page === 'playroom') btn(b, 'К мини-играм', () => showTab('games'));
      if (page === 'yard') btn(b, 'К соседям', () => showTab('stats', 2));
    }
    btn(
      b,
      { bath: 'Искупаться', yard: 'Собрать ветки', pond: 'Считать рыбок', playroom: 'Поиграть' }[page],
      start('interact', page),
    );
  }
}
function renderAtlas(p) {
  const box = $('atlas'),
    story = $('encounter'),
    w = p.life,
    trip = w.trip;
  box.replaceChildren();
  story.replaceChildren();
  landscape(elem(box, 'canvas'), 'map');
  const places = {
    yard: 'Двор',
    forest: 'Лес',
    grove: 'Чаща',
    village: 'Деревня',
    peak: 'Горы',
    beach: 'Пляж',
    cave: 'Пещера',
    island: 'Остров',
    ruins: 'Руины',
    meadow: 'Поляна',
  };
  const route = p.expedition?.id || selectedRoute;
  for (const [k, [x, y, item, q, a, b, need]] of Object.entries(wd().routes)) {
    const point = btn(
      box,
      places[k],
      () => {
        selectedRoute = k;
        renderExpeditions(p);
      },
      !!p.expedition,
      'pin',
    );
    point.style.left = x + '%';
    point.style.top = y + '%';
    point.setAttribute('aria-pressed', String(k === route));
    if (p.expeditions_done < need) {
      const lock = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      lock.setAttribute('viewBox', '0 0 24 24');
      lock.setAttribute('aria-hidden', 'true');
      lock.innerHTML =
        '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>';
      point.prepend(lock);
      point.setAttribute('aria-label', places[k] + ', нужно походов ' + need);
    }
    point.classList.toggle('current', k === route);
    point.classList.toggle('locked', p.expeditions_done < need);
  }
  const item = wd().routes[route][2];
  const [question, a, b] = trip?.prompt || wd().routes[route].slice(3, 6);
  if (trip?.weather) copyLine(story, places[route] + ', ' + trip.weather);
  if (!p.expedition) {
    const line = elem(story, 'div', 'strow');
    elem(line, 'span', '', wd().items[item]);
    elem(line, 'span', 'v', w.raids[route] ? 'Походов сюда ' + w.raids[route] : 'Здесь ещё не были');
    return;
  }
  if (!trip) return;
  if (trip.done) copyLine(story, 'Питомец вернулся. Новая запись уже в дневнике.');
  else if (trip.pick != null) copyLine(story, 'Выбрано. ' + [a, b][trip.pick]);
  else if (trip.decision > nowWorld()) {
    copyLine(story, 'До развилки');
    until(story, trip.decision);
  } else {
    elem(story, 'b', '', question);
    btn(story, a + ' (×2)', start('decide', trip.start + ':0'));
    btn(story, b + ' (пыль)', start('decide', trip.start + ':1'));
    copyLine(story, 'Двойная находка или находка и звёздная пыль. Если занят, я решу сам.');
  }
}
function social(cmd, id, data = '') {
  return start('social', cmd + ':' + id + ':' + data);
}
function renderNeighbors(p) {
  const root = $('neighbors'),
    s = p.social;
  root.replaceChildren();
  elem(root, 'h2', '', 'Поселение');
  if (s.home) btn(root, 'Общий дом с питомцем ' + s.home.name, () => openLife('shared'));
  const kinds = {
    friend: 'Давай дружить',
    pair: 'Давай заведём общего малыша',
    walk: 'Прогулка на 10 минут',
    trade: 'Обмен',
  };
  for (const [key, req] of Object.entries(s.inbox || {})) {
    const box = card(req.name, kinds[req.kind], root);
    if (req.kind === 'trade') {
      const [a, b] = req.offer.split(':');
      copyLine(box, 'Получишь ' + wd().items[a] + ', отдашь ' + wd().items[b]);
    }
    btn(box, 'Принять', social('accept', key, req.nonce));
    btn(box, 'Отклонить', social('decline', key, req.nonce));
    if (req.kind === 'friend') btn(box, 'Блокировать', social('block', key, req.nonce));
  }
  for (const [key, req] of Object.entries(s.sent || {})) {
    const r = row(root, req.name, 'Отправлено. ' + kinds[req.kind]);
    btn(r, 'Отозвать', social('cancel', key, req.nonce));
  }
  if (!Object.keys(s.friends || {}).length)
    copyLine(root, 'Пока нет соседей. Пригласи друга по его коду.');
  for (const [key, f] of Object.entries(s.friends || {})) {
    const r = row(root, f.name, speciesMeta(f.species).title);
    const i = new Image();
    i.src = art(speciesMeta(f.species).img);
    r.prepend(i);
    btn(r, 'В гости', () => {
      selectedFriend = key;
      openLife('neighbor');
      social('visit', key)();
    });
  }
}
function socialPage() {
  const s = pet.social,
    m = wd(),
    id = selectedFriend,
    f = s.friends?.[id],
    h = s.home;
  if (page === 'neighbor') {
    if (!f) {
      btn(card('Выбери соседа'), 'К друзьям', () => showTab('stats', 2));
      return;
    }
    const b = card(f.name, 'Визит даёт очко дружбы раз в 20 часов.');
    preview(b, f, f.species, f.coat);
    btn(b, 'Гулять вместе', social('walk', id));
    btn(b, 'Совместное фото', () =>
      viewPhoto([
        nowWorld(),
        'На прогулке с ' + f.name,
        pet.species,
        pet.name,
        pet.gen,
        pet.life.coat,
        f.species,
      ]),
    );
    const goods = Object.keys(m.items).filter((k) => pet.inv[k] > 0);
    const available = goods.concat(Object.keys(pet.life.decor).filter((k) => k !== 'box'));
    btn(
      b,
      'Подарить',
      () =>
        choose(
          'Что подарить?',
          available.map((k) => [
            m.items[k] || m.decor[k][0],
            '',
            () =>
              choose('Отправить подарок?', [
                ['Подарить', (m.items[k] || m.decor[k][0]) + ' → ' + f.name, social('gift', id, k)],
              ]),
          ]),
        ),
      !available.length,
    );
    if (pet.life.recipes.length)
      btn(b, 'Поделиться рецептом', () =>
        choose(
          'В книгу друга',
          pet.life.recipes.map((k) => [m.recipes[k], 'Получатель — ' + f.name, social('recipe', id, k)]),
        ),
      );
    btn(
      b,
      'Обменяться',
      () =>
        choose(
          'Что отдаёшь?',
          goods.map((k) => [
            m.items[k],
            '1 шт.',
            () =>
              choose(
                'Что хочешь взамен?',
                Object.keys(m.items)
                  .filter((t) => t !== k)
                  .map((t) => [m.items[t], 'Отдашь ' + m.items[k], social('trade', id, k + ':' + t)]),
              ),
          ]),
        ),
      !goods.length,
    );
    if (!h)
      btn(b, 'Завести общего питомца', () =>
        choose('Общий дом на двоих', [['Пригласить', 'Личные питомцы останутся', social('pair', id)]]),
      );
    btn(b, 'Убрать из соседей', () =>
      choose('Перестать дружить?', [['Убрать', f.name, social('remove', id)]]),
    );
    return;
  }
  if (!h) {
    const b = card('Общий дом', 'Открой комнату соседа и предложи завести общего питомца.');
    btn(b, 'К друзьям', () => showTab('stats', 2));
    if (s.archive) copyLine(b, 'Воспоминание о ' + s.archive.name + ', поколение ' + s.archive.gen);
    return;
  }
  const run = (cmd, data) => social(cmd, h.partner, data);
  const b = card(
    h.name,
    'Вместе с ' + s.friends[h.partner].name + ', уровень ' + h.level + ', поколение ' + h.gen,
  );
  preview(b, { layout: Object.fromEntries(h.decor.map((x, i) => [x, i])) }, h.species, 0);
  const dt = Math.max(0, nowWorld() - h.at) / 3600;
  row(
    b,
    'Сытость ' +
      Math.max(0, Math.round(h.food - 3 * dt)) +
      '%, радость ' +
      Math.max(0, Math.round(h.mood - 2 * dt)) +
      '%',
    'Один уход в минуту от каждого. Пять действий дают уровень.',
  );
  btn(b, 'Покормить', run('snack'));
  btn(b, 'Обнять', run('hug'));
  const input = (box, cmd, hint, max) => {
    const r = elem(box, 'div', 'promorow'),
      text = elem(r, 'input');
    text.id = 'shared-' + cmd;
    const label = elem(r, 'label', '', hint);
    label.htmlFor = text.id;
    r.prepend(label);
    text.maxLength = max;
    const send = btn(
      r,
      cmd === 'name' ? 'Сменить' : 'Оставить',
      () => {
        if (text.value.trim()) {
          text.blur();
          run(cmd, text.value.trim())();
        }
      },
      true,
    );
    text.oninput = () => (send.disabled = !text.value.trim());
    text.onkeydown = (e) => {
      if (e.key === 'Enter') send.click();
    };
  };
  input(b, 'name', 'Новое имя', 15);
  const fridge = card('На холодильнике');
  input(fridge, 'note', 'Записка', 80);
  h.notes.forEach((t) => copyLine(fridge, t));
  const bank = card(
    'В копилке ' + h.bank + ' 🪙',
    'Взнос из личного кошелька. Вместе можно купить до шести предметов.',
  );
  btn(bank, 'Внести 10 🪙', run('save'), pet.coins < 10);
  for (const [k, [name, cost]] of Object.entries(m.decor))
    if (!h.decor.includes(k) && h.decor.length < 6)
      btn(bank, name + ' за ' + cost, run('buy', k), h.bank < cost);
  const diary = card('Семейные дела', h.tree.join(' → '));
  h.log.forEach((t) => copyLine(diary, t));
  btn(
    diary,
    'Новое поколение с уровня 5',
    () => choose('Начать новое поколение?', [['Начать', 'Дом и копилка сохранятся', run('egg')]]),
    h.level < 5,
  );
  btn(diary, 'Выйти из дома', () =>
    choose('Закрыть общий дом для обоих?', [
      ['Закрыть', 'Копилка и мебель останутся в архиве', run('leave')],
    ]),
  );
}
