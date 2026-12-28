"""Pocket world. All timers are Unix timestamps. Only the server rolls rewards."""

import random
import time
from game.balance import EXPEDITIONS
from game.pets import SPECIES

TRAITS = {
    'sleep': 'Соня',
    'food': 'Гурман',
    'mess': 'Хулиган',
    'explore': 'Следопыт',
    'shy': 'Тихоня',
    'hug': 'Ласковый',
    'tidy': 'Чистюля',
    'find': 'Собиратель',
}
ITEMS = dict(
    apple='Яблоко',
    fish='Рыба',
    cake='Торт',
    grain='Пшеница',
    rice='Рис',
    berry='Клубника',
    carrot='Морковь',
    milk='Молоко',
    honey='Мёд',
    mushroom='Гриб',
    wood='Ветки',
    shell='Ракушка',
    star='Звёздная пыль',
    ice='Льдинка',
    firefly='Светлячок',
    leaf='Лист клевера',
    pearl='Жемчуг',
    scale='Чешуйка',
    quartz='Кварц',
    rune='Руна',
    key='Старинный ключ',
)
SEEDS = {'grain': 600, 'carrot': 1200, 'berry': 1800, 'rice': 2700, 'apple': 3600}
RECIPES = {
    'apple+grain': 'Яблочный пирог',
    'fish+rice': 'Суши',
    'berry+milk': 'Коктейль',
    'carrot+mushroom': 'Грибной суп',
    'apple+honey': 'Яблоко в карамели',
    'grain+milk': 'Блинчики',
    'berry+honey': 'Варенье',
    'carrot+rice': 'Плов',
}
ROOMS = dict(
    bedroom='Спальня',
    kitchen='Кухня',
    garden='Сад',
    bath='Ванная',
    playroom='Игровая',
    workshop='Мастерская',
    pond='Аквариум',
    yard='Двор',
)
# id -> title, price, crafting ingredient
DECOR = dict(
    box=['Коробка', 0, 'wood'],
    ball=['Мяч', 12, 'leaf'],
    pot=['Цветок', 18, 'wood'],
    lamp=['Ночник', 35, 'firefly'],
    pillow=['Подушка', 20, 'grain'],
    shelf=['Полка', 40, 'wood'],
    globe=['Снежный шар', 60, 'ice'],
    nova=['Звезда', 75, 'star'],
    fountain=['Фонтан', 90, 'shell'],
    castle=['Замок', 110, 'quartz'],
    crown=['Корона', 125, 'rune'],
)
PALETTES = {
    'wall': ['Персик', 'Мята', 'Сирень', 'Небо'],
    'floor': ['Дуб', 'Орех', 'Берёза', 'Лиловый'],
    'light': ['Солнце', 'Мёд', 'Луна'],
}
MARKET = dict(
    milk=5, honey=7, mushroom=6, fish=10, wood=4, apple=5, grain=3, berry=6, carrot=4, rice=5
)
UNLOCK = dict(dog=2, bunny=3, hamster=4, duck=5, fox=8, panda=12, snow_leopard=18)
# route -> x, y, item, story, first option, second option, completed trips required
ROUTES = {
    'yard': [
        48,
        70,
        'wood',
        'Под скамейкой шуршит свёрток.',
        'Заглянуть внутрь',
        'Позвать дворника',
        0,
    ],
    'forest': [
        21,
        39,
        'mushroom',
        'В чаще горит окно заброшенной избушки.',
        'Постучать',
        'Обойти дом',
        0,
    ],
    'cave': [14, 67, 'quartz', 'В темноте отзывается эхо.', 'Спеть', 'Зажечь фонарь', 0],
    'ruins': [27, 89, 'rune', 'Статуя протягивает ладонь.', 'Дать лапу', 'Прочитать надпись', 0],
    'beach': [77, 42, 'shell', 'У берега застряла лодка.', 'Столкнуть в море', 'Осмотреть трюм', 1],
    'island': [84, 75, 'pearl', 'Пираты потеряли карту.', 'Помочь искать', 'Нарисовать новую', 3],
    'village': [49, 36, 'honey', 'Пекарь зовёт на ярмарку.', 'Замесить тесто', 'Украсить лавку', 1],
    'meadow': [
        52,
        90,
        'leaf',
        'В траве запутался воздушный змей.',
        'Распутать',
        'Найти хозяина',
        2,
    ],
    'peak': [
        52,
        11,
        'ice',
        'Снежный великан просит варежки.',
        'Связать пару',
        'Поделиться шарфом',
        4,
    ],
    'grove': [
        16,
        13,
        'star',
        'У туманной тропы светятся два глаза.',
        'Помахать',
        'Оставить угощение',
        6,
    ],
}
OUTCOMES = {
    'yard': ['В свёртке нашёлся набор для шалаша', 'Дворник показал тайник'],
    'forest': ['Лесник пригласил на чай', 'За домом нашлась грибная поляна'],
    'cave': ['Эхо ответило хрустальным звоном', 'На сводах вспыхнули созвездия'],
    'ruins': ['Статуя улыбнулась', 'В надписи скрывался звёздный путь'],
    'beach': ['Лодочник поделился уловом', 'В трюме нашёлся корабельный журнал'],
    'island': ['Пираты открыли сундук', 'Капитан назначил меня штурманом'],
    'village': ['Пекарь научил печь булочки', 'Вся деревня пришла на огоньки'],
    'meadow': ['Змей снова летает', 'Хозяин змея оказался волшебником'],
    'peak': ['Великан открыл ледяную пещеру', 'Великан показал северное сияние'],
    'grove': ['Из тумана вышел дружелюбный дух', 'Дух оставил подарок'],
}
# On repeat journeys the second encounter alternates with the first.
ENCOUNTERS = {
    'yard': (
        'Из гнезда выпал птенец.',
        'Смастерить лесенку',
        'Позвать синицу',
        'Птенец забрался в гнездо',
        'Синица научила меня свистеть',
    ),
    'forest': (
        'Лисёнок потерял дорогу в тумане.',
        'Проводить домой',
        'Зажечь маячок',
        'Лисья семья позвала обедать',
        'На огонёк слетелись светлячки',
    ),
    'cave': (
        'Капли отбивают ритм на камнях.',
        'Подпевать',
        'Подставить кружку',
        'Получился концерт для летучих мышей',
        'В кружке засверкало небо',
    ),
    'ruins': (
        'На стене видны чьи-то следы.',
        'Пройти по следам',
        'Приложить лапку',
        'За стеной нашлась библиотека',
        'Каменная дверь открылась',
    ),
    'beach': (
        'Волна уносит песочный замок.',
        'Построить дамбу',
        'Выкопать канал',
        'Крабы поселились в замке',
        'По каналу приплыл кораблик',
    ),
    'island': (
        'Попугай знает половину пароля.',
        'Отгадать конец',
        'Придумать начало',
        'Нашёл пиратский клад',
        'Попугай записал меня в команду',
    ),
    'village': (
        'На площади ищут музыканта.',
        'Выстучать ритм',
        'Спеть со сцены',
        'Площадь пустилась в пляс',
        'Пекарь принёс букет из булочек',
    ),
    'meadow': (
        'Улей затих. Где все пчёлы?',
        'Заглянуть в клевер',
        'Спросить шмеля',
        'Пчёлы собирали нектар',
        'Шмель показал медовое озеро',
    ),
    'peak': (
        'Снежный склон блестит.',
        'Скатиться на пузе',
        'Смастерить санки',
        'Оставил след до самой деревни',
        'Устроили гонки с зайцами',
    ),
    'grove': (
        'Старая сова не может уснуть.',
        'Спеть колыбельную',
        'Укрыть листьями',
        'Сова подарила сон о звёздах',
        'В листве зажглись созвездия',
    ),
}
TRIP_RECIPES = dict(
    village='grain+milk', forest='carrot+mushroom', island='fish+rice', meadow='berry+honey'
)


def encounter(site, trip):
    if trip.get('alternate'):
        return ENCOUNTERS[site]
    return (*ROUTES[site][3:6], *OUTCOMES[site])


FISH = ['Золотой карась', 'Лунный окунь', 'Пятнистый сом', 'Синий хвост', 'Радужный карп']
FORMS = dict(trail='Искатель', hearth='Хранитель дома', hunter='Охотник', comet='Звёздный дух')
COATS = ['Мандарин', 'Сирень', 'Мята', 'Розовый кварц', 'Северное сияние']
META = dict(
    traits=TRAITS,
    items=ITEMS,
    seeds=SEEDS,
    recipes=RECIPES,
    rooms=ROOMS,
    decor=DECOR,
    palettes=PALETTES,
    market=MARKET,
    unlock=UNLOCK,
    routes=ROUTES,
    fish=FISH,
    forms=FORMS,
    coats=COATS,
)


def log(st, now, text, photo=False, guest=''):
    w = st.life
    w['diary'] = ([[now, text]] + w.get('diary', []))[:24]
    if photo:
        snap = [
            now,
            text,
            st.species,
            st.name,
            st.gen,
            w.get('coat', 0),
            guest,
            w.get('form', ''),
            w.get('pattern', 0),
        ]
        photos = w.setdefault('album', [])
        photos.insert(0, snap)
        # Retain the first meeting and milestones across generations.
        if len(photos) > 120:
            photos.pop(-2)


def gain(st, key, n=1):
    st.inv[key] = st.inv.get(key, 0) + n
    seen = st.life.setdefault('seen', [])
    if key not in seen:
        seen.append(key)


def init(st, now):
    w = st.life
    if not w.get('rooms'):
        w.update(
            rooms=['bedroom', 'kitchen', 'garden'],
            decor={'box': 1},
            layout={},
            theme={},
            garden={},
            seen=list(st.inv),
            recipes=[],
            fish=[],
            album=[],
            diary=[],
            raids={},
            trophies=[],
            claimed=[],
            family=[],
            bell=False,
        )
        w['pantry'] = False
    if w.get('generation') != st.gen:
        w.pop('tried', None)
        w.pop('awake', None)
        rng = random.Random('%s/%s/%s' % (st.name, st.born, st.gen))
        traits = rng.sample(list(TRAITS), 2)
        prior = w.get('traits', [])
        if prior:
            traits = [prior[0], next(t for t in traits if t != prior[0])]
        like, dislike = rng.sample(['apple', 'fish', 'cake'], 2)
        coat = rng.choice([0, 0, 0, 1, 2, 3, 4 if rng.random() < 0.08 else 0])
        w.update(
            generation=st.gen,
            traits=traits,
            like=like,
            dislike=dislike,
            toy=rng.choice(['box', 'ball', 'pillow']),
            fear=rng.choice(['Гроза', 'Туман', 'Снег']),
            coat=w.get('coat', coat) if rng.random() < 0.6 else coat,
            pattern=rng.randrange(4),
            bond=0,
            habits={},
            form='',
            cycle=now,
            story=None,
            follow=None,
            introduced=False,
        )
    if st.stage and not w['introduced']:
        w['climate'] = climate(st, now)
        w['introduced'] = True
        log(st, now, 'Наша первая встреча', True)
        w['story'] = ['frog', now]
    return w


def climate(st, now):
    local = time.gmtime(now + st.tz_offset * 3600)
    season = ('Зима', 'Весна', 'Лето', 'Осень')[local.tm_mon % 12 // 3]
    sky = random.Random(now // 10800).choice(
        ['Ясно', 'Ясно', 'Туман', 'Снег' if season == 'Зима' else 'Дождь', 'Гроза', 'Звездопад']
    )
    festival = {
        (12, 31): 'Ночь желаний',
        (1, 1): 'Новый год',
        (10, 31): 'Праздник тыквы',
        (2, 14): 'День дружбы',
    }.get((local.tm_mon, local.tm_mday), '')
    return dict(
        season=season,
        sky=sky,
        hour=local.tm_hour,
        festival=festival,
        trader=local.tm_hour % 3 == 0,
        night=local.tm_hour >= 20 or local.tm_hour < 7,
    )


def remember(st, key, now):
    w = st.life
    h = w['habits']
    h[key] = h.get(key, 0) + 1
    if h[key] >= 5 and key not in w['traits'] and key in TRAITS:
        w['traits'] = w['traits'][:2] + [
            max((k for k in h if k in TRAITS and k not in w['traits'][:2]), key=h.get)
        ]
    if now - w.get('bond_at', -1000) >= 180:
        w['bond_at'] = now
        w['bond'] = min(100, w['bond'] + (3 if 'hug' in w['traits'] else 2))
        if w['bond'] >= 50 and not w.get('friends_at') == st.gen:
            w['friends_at'] = st.gen
            log(st, now, 'Теперь мы лучшие друзья!', True)


STORIES = {
    'frog': [
        'В кармане куртки сидит маленький лягушонок. Что будем делать?',
        ['Оставить дома', 'Отнести к пруду', 'Построить домик'],
        [
            'Квак теперь живёт у окна.',
            'Лягушонок прыгнул в пруд и помахал лапкой.',
            'Квак поселился в маленьком домике.',
        ],
    ],
    'letter': [
        'К почтовому ящику привязана записка с картой.',
        ['Искать клад', 'Ответить автору'],
        ['В саду нашлась банка звёздной пыли.', 'Письмо отправилось в деревню.'],
    ],
    'kit': [
        'У двери промокший котёнок.',
        ['Дать плед', 'Помочь найти дом'],
        ['Котёнок согрелся и замурлыкал.', 'Хозяин котёнка нашёлся у булочной.'],
    ],
    'door': [
        'Ночью под полом открылась дверца.',
        ['Спуститься', 'Оставить записку'],
        ['Под домом живёт мышиная семья!', 'Под дверью зашуршала бумага.'],
    ],
    'map': [
        'Что делать с ключом из домика в лесу?',
        ['Открыть сундук', 'Вернуть леснику'],
        ['Внутри лежала старинная руна.', 'Лесник подарил мешочек мёда.'],
    ],
}
FOLLOW = {
    'frog': [
        ('Квак притащил светлячка', 'firefly'),
        ('Из пруда приплыл подарок', 'pearl'),
        ('У домика выросли грибы', 'mushroom'),
    ],
    'letter': [('Звёзды указали на тайник', 'rune'), ('Пекарь прислал гостинец', 'cake')],
    'kit': [('На пледе осталась бусина', 'pearl'), ('Соседи принесли торт', 'cake')],
    'door': [('Мыши поделились запасами', 'grain'), ('Пришёл ответ из подвала', 'quartz')],
    'map': [('Руна засветилась', 'star'), ('Лесник принёс дрова', 'wood')],
}


def settle_trip(st, now):
    w = st.life
    trip = w.get('trip')
    if not st.ex or not trip or trip.get('done') or now < trip['end']:
        return
    pick = trip.get('pick', int('shy' in w['traits'] or 'explore' not in w['traits']))
    site = st.ex['i']
    resource = ROUTES[site][2]
    gain(st, resource, 2 if pick == 0 else 1)
    if pick:
        gain(st, 'star')
    if site == 'forest' and not w.get('keyFound'):
        w['keyFound'] = True
        gain(st, 'key')
        w['next_story'] = 'map'
    if 'explore' in w['traits'] or st.gw.get('weapon') or w['form'] == 'trail':
        gain(st, resource)
    if st.gw.get('amulet'):
        st.energy = min(100, st.energy + 5)
    recipe = TRIP_RECIPES.get(site)
    if recipe and recipe not in w['recipes']:
        w['recipes'].append(recipe)
        log(st, trip['end'], 'Рецепт из похода · ' + RECIPES[recipe], True)
    trip['done'] = True
    log(
        st,
        trip['end'],
        encounter(site, trip)[3 + pick]
        + ' · '
        + ITEMS[resource]
        + (' и звёздная пыль' if pick else ''),
        True,
    )


def tick(st, now, events):
    w = init(st, now)
    if not st.stage:
        w['cycle'] = now
        return
    for item in st.inv:
        if item not in w['seen']:
            w['seen'].append(item)
    if not w['pantry']:
        for i in ['grain', 'milk', 'wood', 'wood', 'berry']:
            gain(st, i)
        w['pantry'] = True
    c = climate(st, now)
    w['climate'] = c
    if w.get('away_at') and now - w['away_at'] >= 86400:
        st.mood = max(st.mood, 45)
        st.energy = max(st.energy, 35)
        st.satiety = max(st.satiety, 25)
        st.hygiene = max(st.hygiene, 30)
        log(st, now, 'Ты дома! Я так ждал нашей встречи.', True)
    w['away_at'] = now
    if w.get('walk') and now >= w['walk'][0]:
        _, name, sp = w.pop('walk')
        gain(st, 'leaf', 2)
        log(st, now, 'Прогулка с ' + name + ' · нашли клевер', True, sp)
    if w['follow'] and now >= w['follow'][0]:
        when, key, choice = w['follow']
        msg, item = FOLLOW[key][choice]
        gain(st, item)
        log(st, when, msg + ' · ' + ITEMS[item], True)
        w['follow'] = None
    settle_trip(st, now)
    if w.get('next_story') and not w['story'] and not w['follow']:
        w['story'] = [w.pop('next_story'), now]
    if w['story'] and now - w['story'][1] >= 86400:
        resolve(st, 1 if 'shy' in w['traits'] else 0, now)
    if 'teen' in events or 'adult' in events:
        log(st, now, 'Взросление · ' + ('взрослый' if st.stage >= 3 else 'подросток'), True)
    if st.stage >= 3 and not w['form']:
        w['form'] = max(('hearth', 'trail', 'hunter'), key=lambda k: form_score(st, k))
        log(st, now, 'Новая форма · ' + FORMS[w['form']], True)
    count = max(0, (now - w['cycle']) // 3600)
    w['cycle'] += count * 3600
    for i in reversed(range(min(4, count))):
        at = w['cycle'] - 3600 * i
        rng = random.Random('%d.%d' % (st.born, at))
        if st.ex and at >= st.ex['s'] and at < st.ex['s'] + EXPEDITIONS[st.ex['i']]['sec']:
            continue
        setting = w.get('bedtime', '23')
        night = (
            setting != 'off'
            and at >= w.get('awake', 0)
            and ((at / 3600 + st.tz_offset) - int(setting)) % 24 < 8
        )
        if (st.sleeping and not st.auto_sleep) or night:
            text = rng.choice(
                [
                    'Во сне гоняюсь за бабочкой.',
                    'Снится целая гора подушек.',
                    'Нашёл во сне спрятанную звезду.',
                ]
            )
        else:
            act = rng.choice(w['traits'] + ['butterfly', 'find', 'mess', 'hug', 'sleep'])
            text = {
                'sleep': 'Дремлю в коробке.',
                'food': 'Пересчитал печенье. Одного не хватает!',
                'mess': 'Уронил горшок. Кажется, нужен веник.',
                'explore': 'Нашёл ракушку у порога.',
                'shy': 'Уютно спрятался за шторой.',
                'hug': 'Соскучился. Жду у окна.',
                'tidy': 'Сам вымыл лапки!',
                'find': 'Нашёл веточку под диваном.',
                'butterfly': 'Бегал за бабочкой по комнате.',
            }[act]
            if act == 'mess':
                w['mess'] = True
            if act == 'tidy':
                st.hygiene = min(100, st.hygiene + 5)
            if act in ('find', 'explore'):
                gain(st, 'wood' if act == 'find' else 'shell')
            if not w['story'] and not w['follow'] and rng.random() < 0.35:
                w['story'] = [rng.choice(['kit', 'letter', 'door']), at]
            if w['family'] and rng.random() < 0.25:
                guest = rng.choice(w['family'])
                w['visitor'] = [now + 900, guest[0], guest[1]]
                text = guest[0] + ' заглянул в гости из старшего поколения.'
        log(st, at, text)
    if count and c['sky'] == w['fear']:
        log(st, now, 'Мне страшно. Побудешь со мной?')
    w['diary'].sort(key=lambda a: a[0], reverse=True)


def form_score(st, key):
    w = st.life
    h = w['habits']
    return {
        'trail': h.get('explore', 0) + len(w['raids']),
        'hearth': h.get('food', 0) + h.get('hug', 0) + st.friend_pts,
        'hunter': h.get('game', 0) + h.get('play', 0) + len(w['fish']),
        'comet': int(len(w['raids']) >= 5 and st.inv.get('rune') and st.inv.get('star') or 0),
    }[key]


def resolve(st, n, now):
    w = st.life
    key = w['story'][0]
    w['story'] = None
    w['follow'] = [now + 7200, key, n]
    if key == 'frog':
        w['frog'] = n != 1
        w['frogHouse'] = n == 2
    if key == 'letter' and not n:
        gain(st, 'star')
    if key == 'map':
        gain(st, 'rune' if not n else 'honey')
    msg = STORIES[key][2][n]
    log(st, now, msg, True)
    return msg


def after(st, action, arg, now):
    w = init(st, now)
    if action == 'expedition_start':
        sec = EXPEDITIONS[st.ex['i']]['sec']
        w['trip'] = {
            'start': now,
            'decision': now + sec // 3,
            'end': now + sec,
            'care': (st.satiety + st.mood) / 200,
        }
        site = st.ex['i']
        trip = w['trip']
        trip['alternate'] = bool(w['raids'].get(site, 0) % 2)
        trip['prompt'] = encounter(site, trip)[:3]
        trip['weather'] = {
            'peak': 'Снег',
            'grove': 'Туман',
            'cave': 'Прохладно',
            'island': 'Бриз',
        }.get(site, climate(st, now)['sky'])
        log(st, now, 'В путь! ' + EXPEDITIONS[st.ex['i']]['title'])
    if action == 'expedition_collect':
        w.pop('trip', None)
        remember(st, 'explore', now)
        for species, need in UNLOCK.items():
            if st.ec >= need and species not in st.pets:
                st.pets.append(species)
                log(st, now, 'Новый друг · ' + SPECIES[species]['title'], True, species)
    if action == 'game_end':
        remember(st, 'game', now)
        if arg.lower().startswith('fish:') and int(arg.split(':')[1]) > 0:
            fish = random.Random(now).choice(FISH)
            if fish not in w['fish']:
                w['fish'].append(fish)
                log(st, now, 'Первая находка · ' + fish, True)
            gain(st, 'fish')
            gain(st, 'scale')
    if action == 'pet' and w['form'] == 'hearth':
        st.mood = min(100, st.mood + 5)
    if action == 'game_end' and w['form'] == 'hunter':
        st.energy = min(100, st.energy + 3)
    if action in ('feed', 'play', 'pet', 'clean', 'sleep'):
        remember(st, {'feed': 'food', 'pet': 'hug', 'clean': 'tidy'}.get(action, action), now)
    if action == 'feed' and arg in (w['like'], w['dislike']):
        if arg == w['like']:
            st.mood = min(100, st.mood + 7)
            return 'Моё любимое!'
        return 'В следующий раз давай что-нибудь другое?'
    return ''


ACTIONS = frozenset(
    'snowman story decide plant water harvest cook eat market craft furnish place decorate expand interact explore evolve schedule bell'.split()
)


def act(st, action, arg, now):
    w = init(st, now)
    c = climate(st, now)
    key, _, other = arg.partition(':')

    def no(msg='Сейчас это недоступно'):
        return st, msg, False

    def pay(n):
        if st.coins < n:
            return False
        st.coins -= n
        return True

    if not st.stage:
        return no('Сначала вылупи питомца')
    if action == 'snowman':
        if (
            c['season'] != 'Зима'
            or w.get('snowman') == time.gmtime(now).tm_year
            or not st.inv.get('ice')
        ):
            return no('Найди льдинку зимой')
        st.inv['ice'] -= 1
        w['snowman'] = time.gmtime(now).tm_year
        msg = 'Слепили снеговика!'
        log(st, now, msg, True)
    elif action == 'story':
        if (
            not w['story']
            or key != w['story'][0]
            or other not in map(str, range(len(STORIES[key][1])))
        ):
            return no()
        msg = resolve(st, int(other), now)
    elif action == 'decide':
        t = w.get('trip')
        if (
            not st.ex
            or not t
            or 'pick' in t
            or not t['decision'] <= now < t['end']
            or key != str(t['start'])
            or other not in ('0', '1')
        ):
            return no()
        t['pick'] = int(other)
        msg = encounter(st.ex['i'], t)[1 + t['pick']]
        log(st, now, msg)
    elif action in ('plant', 'water', 'harvest'):
        if key not in ('0', '1', '2'):
            return no()
        patch = w['garden'].get(key)
        if action == 'plant':
            if patch or other not in SEEDS:
                return no()
            w['garden'][key] = [other, 0]
            msg = 'Семечко в земле. Осталось полить!'
        elif action == 'water':
            if not patch or patch[1]:
                return no()
            patch[1] = now + SEEDS[patch[0]]
            msg = 'Грядка полита'
        else:
            if not patch or not patch[1] or now < patch[1]:
                return no()
            gain(st, patch[0], 2)
            del w['garden'][key]
            msg = 'Урожай · ' + ITEMS[patch[0]] + ' × 2'
            if not w.get('first_crop'):
                log(st, now, msg, True)
                w['first_crop'] = True
    elif action == 'market':
        if key not in MARKET or not pay(MARKET[key]):
            return no('Не хватает монет')
        gain(st, key)
        msg = 'В кладовой · ' + ITEMS[key]
    elif action == 'cook':
        pair = '+'.join(sorted([key, other]))
        if w.get('dish'):
            return no('На плите уже есть блюдо')
        if pair not in RECIPES:
            return no('Не получилось. Продукты остались в кладовой')
        if any(st.inv.get(i, 0) < 1 for i in (key, other)):
            return no('Не хватает продуктов')
        for i in (key, other):
            st.inv[i] -= 1
        w['dish'] = [pair, now + 600]
        if pair not in w['recipes']:
            w['recipes'].append(pair)
            log(st, now, 'Открыт рецепт · ' + RECIPES[pair], True)
        msg = 'Готовим · ' + RECIPES[pair]
    elif action == 'eat':
        if not w.get('dish') or now < w['dish'][1]:
            return no()
        msg = RECIPES[w.pop('dish')[0]] + ' · как вкусно!'
        st.satiety = min(100, st.satiety + 50)
        st.mood = min(100, st.mood + 20)
        st.energy = min(100, st.energy + 10)
        remember(st, 'food', now)
    elif action in ('furnish', 'craft'):
        if key not in DECOR or w['decor'].get(key):
            return no()
        name, price, item = DECOR[key]
        if action == 'craft':
            if 'workshop' not in w['rooms'] or st.inv.get(item, 0) < 2:
                return no('Нужно два предмета · ' + ITEMS[item])
            st.inv[item] -= 2
        elif not pay(price):
            return no('Не хватает монет')
        w['decor'][key] = 1
        msg = name + ' · выбери место в комнате'
    elif action == 'place':
        if not w['decor'].get(key) or other not in ('0', '1', '2', '3', '4', '5', 'off'):
            return no()
        if other != 'off' and other in w['layout'].values() and w['layout'].get(key) != other:
            return no('Место занято')
        if other == 'off':
            w['layout'].pop(key, None)
        else:
            w['layout'][key] = other
        msg = 'Готово!'
    elif action == 'decorate':
        if key not in PALETTES or other not in map(str, range(len(PALETTES[key]))):
            return no()
        w['theme'][key] = int(other)
        msg = 'Комната обновлена'
    elif action == 'expand':
        if key not in ROOMS or key in w['rooms']:
            return no()
        if not pay(20 * (len(w['rooms']) - 2)):
            return no('Не хватает монет')
        w['rooms'].append(key)
        msg = 'Открыта новая комната · ' + ROOMS[key]
        log(st, now, msg, True)
    elif action == 'interact':
        if key == 'sweep' and w.get('mess'):
            w['mess'] = False
            gain(st, 'wood')
            msg = 'Осколки убраны. Нашлась ветка!'
        elif key in w['layout'] or key in w['rooms']:
            if now - w.get('used_at', -300) < 300:
                return no('Дай мне немного отдохнуть')
            w.update(used_at=now, used=key)
            if key == 'bath':
                st.hygiene = 100
            elif key in ('pillow', 'box'):
                st.energy = min(100, st.energy + 6)
            elif key == 'yard':
                gain(st, 'wood')
            st.mood = min(100, st.mood + (12 if key == w['toy'] else 4))
            remember(st, 'play', now)
            msg = {
                'box': 'Спрятался в коробке!',
                'ball': 'Лови мячик!',
                'bath': 'Целое море пены!',
                'yard': 'Нашёл веточку!',
                'pond': 'Считаем рыбок 🐟',
                'pillow': 'Полежим вместе?',
            }.get(key, 'Как уютно!')
            log(st, now, msg)
        else:
            return no()
    elif action == 'explore':
        if now - w.get('forage', -3600) < 3600:
            return no('Следующая находка через час')
        w['forage'] = now
        item = (
            'star'
            if c['festival'] or c['sky'] == 'Звездопад'
            else 'mushroom'
            if c['sky'] in ('Дождь', 'Гроза')
            else 'firefly'
            if c['night']
            else 'ice'
            if c['season'] == 'Зима'
            else 'leaf'
        )
        gain(st, item)
        if w['form'] == 'comet':
            gain(st, 'star')
        if c['trader']:
            gain(st, 'honey')
        msg = 'Находка · ' + ITEMS[item] + (' · торговец подарил мёд' if c['trader'] else '')
        if c['sky'] not in w['trophies']:
            w['trophies'].append(c['sky'])
            log(st, now, c['sky'] + ' · ' + msg, True)
    elif action == 'evolve':
        if st.stage < 2 or key not in FORMS or (w['form'] and key != 'comet') or w['form'] == key:
            return no()
        if form_score(st, key) < (1 if key == 'comet' else 3):
            return no('Пока мало опыта для этой формы')
        w['form'] = key
        msg = 'Выбрана форма · ' + FORMS[key]
        log(st, now, msg, True)
    elif action == 'schedule':
        if key not in ('21', '23', '1', 'off'):
            return no()
        w['bedtime'] = key
        w.pop('awake', None)
        if st.auto_sleep:
            st.sleeping = st.auto_sleep = False
        msg = 'Режим сна обновлён'
    elif action == 'bell':
        w['bell'] = arg == 'on'
        msg = 'Уведомления включены' if w['bell'] else 'Уведомления выключены'
    else:
        return no()
    return st, msg, True


def public(st):
    w = st.life.copy()
    if not w.get('rooms'):
        return {}
    if w.get('story'):
        k = w['story'][0]
        w['story'] = [k, *STORIES[k][:2]]
    w['scores'] = {k: form_score(st, k) for k in FORMS}
    w['now'] = st.last_tick
    return w
