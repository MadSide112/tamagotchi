"""Update routing and use cases: commands, widget queries, economy, referrals.

Server-authoritative rules implemented here:
- pet state lives in SQLite; widget chat_data is only a projection;
- the widget's action is committed only after editMessageWidgetData succeeds;
- every widget_query gets an answerWidgetQuery, even on failure;
- in groups the bot answers only commands addressed to it, mentions and replies.
"""
import asyncio
from game import neighbors
import calendar
import json
import logging
import time
from typing import Dict, Optional, Tuple

from bot.api import ApiError, TelegramApi
from game import arena
from game import engine
from game import progress
from game.balance import (
    ARENA_LEVEL_WINDOW,
    HUNGRY_NOTIFY_EVERY_SECONDS,
    MG_DAILY_COIN_CAP,
    MG_ENERGY_COST,
    NAME_MAX_LEN,
    QUEST_ALL_BONUS,
    REF_BONUS,
    SICK_NOTIFY_EVERY_SECONDS,
    SHOP,
    START_APPLES,
    START_COINS,
    STAGE_NAMES,
)
from game.promo import PROMO_CODES, normalize as promo_normalize
from game.state import PetState
from storage.db import Db

log = logging.getLogger('tg.app')

WIDGET_CAPTION = 'Твой питомец живёт здесь 🐣 Кормите, играйте и не забывайте про сон.'
HELP_TEXT = (
    'Я тамагочи-бот: питомец живёт в чате и в Mini App 🐣\n\n'
    'УХОД\n'
    '/feed [apple|fish|cake] — покормить лучшей едой из инвентаря; '
    'если еды нет — питомец ищет сам (+10 сытости, раз в 3 мин)\n'
    '/clean — помыть\n'
    '/play — игры: +настроение, −энергия\n'
    '/sleep — сон восстанавливает 18 энергии в час\n'
    '/pet — погладить (кулдаун 1 мин)\n'
    '/heal — вылечить (нужен 💊)\n\n'
    'БОЛЕЗНЬ 🤒\n'
    'Шанс заболеть растёт, если чистота ниже 25 или сытость ниже 25 — '
    'следи за ними. Лечится 💊 из /shop (/heal) или само проходит за 24 ч, '
    'но это промах ухода. Смерти нет.\n\n'
    'ЭВОЛЮЦИЯ\n'
    'Яйцо → Малыш (первое кормление) → Подросток (3 дня) → Взрослый (7 дней). '
    'Каким он станет — решает уход: без промахов — Мудрец 🎓, '
    'при хорошем уходе — Красавец ✨, запущенный — Хулиган 😈. Промахи — '
    'это нули в статах и запущенная болезнь, они не откатываются.\n\n'
    'МОНЕТЫ 🪙\n'
    'За игры, желания, походы, ежедневные подарки '
    'и за друзей (/ref).\n\n'
    'ПРОГРЕСС 2.0 🎮\n'
    'Действия дают опыт: уровни, скрытые статы (сила/ум/харизма) и класс '
    'взрослого: Воин ⚔️ +15%% монет в играх, Маг 🔮 +20%% XP, '
    'Аристократ 👑 −25%% голод.\n'
    'На 30 уровне — /prestige: питомец в семейное древо, новое яйцо, '
    'уровень дома сохраняется.\n'
    '/games — мини-игры (монеты капятся на день: %d🪙)\n'
    '/quests — 3 квеста в день, все три — бонус +%d🪙\n\n'
    'МАГАЗИН И ПРОЧЕЕ\n'
    '/shop — список товаров · /buy <id> — купить\n'
    '/wear <id>|off — надеть/снять аксессуар\n'
    '/stats — все статы · /top — лидерборд\n'
    '/ref [код] — свой код приглашения или ввод чужого\n'
    'Друзья: визиты в гости из Mini App — очки дружбы → 💍 кольцо'
    % (MG_DAILY_COIN_CAP, QUEST_ALL_BONUS)
)
GROUP_HINT = 'Я тамагочи-бот 🐣 Питомец заводится в личке — напиши мне /start.'

GAMES_TEXT = (
    '🎮 Мини-игры — по одному пальцу:\n'
    '🍎 Ловец вкусняшек: ловь еду, уворачивайся от бомб (сила)\n'
    '🎣 Тайминг-рыбалка: останови ползунок в зелёной зоне (сила)\n'
    '🧪 Алхимия памяти: повтори последовательность колб (ум и 💎)\n\n'
    'Одна игра стоит %d энергии; монеты за игры капятся на день (%d🪙).\n'
    'Играть — в Mini App во вкладке 🎮.'
    % (MG_ENERGY_COST, MG_DAILY_COIN_CAP)
)

_TEXT_ANSWER_LIMIT = 1024


def classify(msg: dict, bot_username: str, bot_id: int):
    """Route an incoming message. Returns (kind, cmd, args).

    kind: 'ignored' | 'command' | 'private_text' | 'mention'.
    Groups: only commands addressed to this bot (plain /cmd or /cmd@me),
    mentions of @bot_username and replies to the bot's own messages count;
    everything else is ignored (the bot is usually an admin and sees all traffic).
    Private chats: every message is answered, as before.
    """
    text = (msg.get('text') or '').strip()
    if not text:
        return 'ignored', '', ''
    chat_type = msg.get('chat', {}).get('type', 'private')
    tokens = text.split(None, 1)
    first = tokens[0]
    args = tokens[1] if len(tokens) > 1 else ''

    if first.startswith('/'):
        cmd, _, target = first[1:].partition('@')
        cmd = cmd.lower()
        if target and target.lower() != bot_username.lower():
            return 'ignored', '', ''  # команда чужому боту
        return 'command', cmd, args

    mention = ('@' + bot_username.lower()) in text.lower()
    reply = msg.get('reply_to_message') or {}
    replied_to_me = (reply.get('from') or {}).get('id') == bot_id
    if chat_type != 'private':
        if mention or replied_to_me:
            return 'mention', '', text
        return 'ignored', '', text
    return 'private_text', '', text


class App:
    def __init__(self, api: TelegramApi, db: Db, widget_html: str,
                 bot_username: str, bot_id: int, web_app_url: str = '') -> None:
        self.api = api
        self.db = db
        self.widget_html = widget_html
        self.bot_username = bot_username
        self.bot_id = bot_id
        self.web_app_url = web_app_url
        self._locks: Dict[int, asyncio.Lock] = {}

    def _lock(self, user_id: int) -> asyncio.Lock:
        return self._locks.setdefault(user_id, asyncio.Lock())

    async def handle_update(self, update: dict) -> None:
        if 'widget_query' in update:
            await self._on_widget_query(update['widget_query'])
        elif 'message' in update:
            await self._on_message(update['message'])

    # --- text commands ---------------------------------------------------

    async def _on_message(self, msg: dict) -> None:
        chat_id = msg['chat']['id']
        user_id = msg['from']['id']
        kind, cmd, args = classify(msg, self.bot_username, self.bot_id)
        if kind == 'ignored':
            return
        private = msg['chat']['type'] == 'private'
        if kind == 'command':
            if cmd == 'start':
                await self._send_pet(user_id, chat_id, ref_arg=args)
            elif cmd == 'feed':
                await self._action(user_id, chat_id, 'feed', args.strip().lower())
            elif cmd == 'clean':
                await self._action(user_id, chat_id, 'clean')
            elif cmd == 'heal':
                await self._action(user_id, chat_id, 'heal')
            elif cmd == 'play':
                await self._action(user_id, chat_id, 'play')
            elif cmd == 'sleep':
                await self._action(user_id, chat_id, 'sleep')
            elif cmd == 'pet':
                await self._action(user_id, chat_id, 'pet')
            elif cmd == 'shop':
                await self._shop(user_id, chat_id)
            elif cmd == 'buy':
                await self._run_action(user_id, chat_id, 'buy', args.strip().lower())
            elif cmd == 'wear':
                await self._run_action(user_id, chat_id, 'wear', args.strip().lower())
            elif cmd == 'top':
                await self._top(chat_id)
            elif cmd == 'ref':
                await self._ref(user_id, chat_id, args.strip())
            elif cmd == 'name':
                await self._rename(user_id, chat_id, args)
            elif cmd == 'stats':
                await self._stats(user_id, chat_id)
            elif cmd == 'quests':
                if args.strip().lower() == 'claim':
                    await self._run_action(user_id, chat_id, 'quest_claim')
                else:
                    await self._quests(user_id, chat_id)
            elif cmd == 'games':
                await self.api.send_message(chat_id, GAMES_TEXT)
            elif cmd == 'prestige':
                await self._run_action(user_id, chat_id, 'prestige', '')
            elif cmd == 'help':
                await self.api.send_message(chat_id, HELP_TEXT)
            elif private:
                await self.api.send_message(chat_id, 'Я тамагочи-бот. Отправь /start 🐣')
            # неизвестная команда в группе — молчание
        elif kind == 'mention':
            await self.api.send_message(chat_id, GROUP_HINT)
        else:  # private_text
            st = await self._load_state(user_id)
            reply = engine.phrase(st) if st else 'Я тамагочи-бот. Отправь /start 🐣'
            await self.api.send_message(chat_id, reply)

    # --- state helpers ----------------------------------------------------

    async def _load_state(self, user_id: int) -> Optional[PetState]:
        row = await self.db.get_pet(user_id)
        if row is None:
            return None
        return PetState.from_json(row['state'])

    async def _run_action(self, user_id: int, chat_id: int, action: str,
                          arg: str = '') -> None:
        """Shared path for chat care commands: load, tick, streak, apply, save."""
        async with self._lock(user_id):
            row = await self.db.get_pet(user_id)
            if row is None:
                await self.api.send_message(chat_id, 'Сначала заведи питомца: /start 🐣')
                return
            now = int(time.time())
            st = PetState.from_json(row['state'])
            engine.tick(st, now, st.tz_offset)
            reward = engine.update_streak(st, now, st.tz_offset)
            st, message, changed = engine.apply(st, action, arg, now)
            if changed:
                st.rev += 1
                if reward:
                    message = '%s\n🔥 Стрик %d: %s' % (message, st.streak, reward['label'])
                if row['message_id']:
                    try:
                        await self.api.edit_widget_data(
                            chat_id, row['message_id'], st.widget_json()
                        )
                    except ApiError as err:
                        log.warning('editMessageWidgetData failed: %s', err.description)
            await self.db.save_pet(user_id, chat_id, row['message_id'], st.to_json(),
                                   row['warn_ts'], row.get('sick_warn', 0), now)
            await self.api.send_message(chat_id, message)

    # kept for backward compatibility of call sites that pass an explicit action
    async def _action(self, user_id: int, chat_id: int, action: str, arg: str = '') -> None:
        await self._run_action(user_id, chat_id, action, arg)

    async def web_action(self, user_id: int, action: str, arg: str = '',
                         tz_offset: float = 0):
        """Care action coming from the Mini App (authenticated via initData).

        Same pipeline as chat commands (tick, streak, apply, save, widget edit),
        but without Telegram messages: the HTTP response carries the result.
        Returns (public_state_dict, message, daily) where daily is the reward
        granted for today's first visit (or None), or (None, hint, None)
        when no pet exists.
        """
        if action in ('social', 'visit'):
            return await self._social_action(
                user_id, 'friend:' + arg if action == 'visit' else arg, tz_offset
            )
        async with self._lock(user_id):
            row = await self.db.get_pet(user_id)
            if row is None:
                return None, 'Сначала заведи питомца: /start 🐣', None
            now = int(time.time())
            st = PetState.from_json(row['state'])
            st.tz_offset = tz_offset  # запоминаем пояс для ночных тиков из чата
            engine.tick(st, now, tz_offset)
            reward = engine.update_streak(st, now, tz_offset)
            if reward:
                # награда за вход сохраняется сразу: часть действий выходит
                # раньше хвоста (визит, промокод) и не сохраняет состояние
                await self.db.save_pet(user_id, row['chat_id'], row['message_id'],
                                       st.to_json(), row['warn_ts'], row['sick_warn'], now)
            if action == 'postcard':
                from bot.postcards import compose

                index, _, stamp = arg.partition(':')
                album = st.life['album']
                if (
                    not index.isascii()
                    or not index.isdigit()
                    or int(index) >= len(album)
                    or str(album[int(index)][0]) != stamp
                ):
                    return st.web_dict(), 'Альбом обновился. Выбери снимок ещё раз', reward
                if row['chat_id'] != user_id or now - st.cooldowns.get('photo', 0) < 15:
                    return st.web_dict(), 'Отправка доступна в личном чате раз в 15 секунд', reward
                shot = album[int(index)]
                st.cooldowns['photo'] = now
                await self.db.save_pet(
                    user_id,
                    user_id,
                    row['message_id'],
                    st.to_json(),
                    row['warn_ts'],
                    row['sick_warn'],
                    now,
                )
                try:
                    photo = await asyncio.to_thread(compose, shot)
                    await self.api.send_postcard(user_id, shot[3] + ' · ' + shot[1], photo)
                    message = 'Открытка отправлена в чат с ботом'
                except Exception:
                    message = 'Не удалось отправить. Сохрани PNG из альбома'
                return st.web_dict(), message, reward
            if action == 'arena_fight':
                st, message = await self._arena_fight(user_id, st, row, arg, now)
                return st.web_dict(), message, reward
            if action == 'promo':
                arg = promo_normalize(arg)
                if not arg:
                    return st.web_dict(), 'Введи промокод', reward
                if await self.db.promo_redeemed(user_id, arg):
                    return st.web_dict(), 'Этот промокод уже активирован 🙈', reward
                pdata = PROMO_CODES.get(arg)
                if pdata and 'active_until' in pdata:
                    deadline = calendar.timegm(
                        time.strptime(pdata['active_until'], '%Y-%m-%d')) + 86400
                    if now >= deadline:
                        return st.web_dict(), 'Срок действия этого промокода истёк.', reward
                if pdata and 'max_uses' in pdata:
                    if await self.db.promo_uses(arg) >= pdata['max_uses']:
                        return st.web_dict(), 'Лимит активаций этого промокода исчерпан.', reward
            st, message, changed = engine.apply(st, action, arg, now)
            round_started = action == 'game_start' and changed
            if changed:
                st.rev += 1
                if action == 'promo':
                    await self.db.promo_mark(user_id, arg, now)
                    await self.db.promo_inc(arg)
            if reward:
                message = (message + '\n' if message else '') + \
                    '🔥 Стрик %d: %s' % (st.streak, reward['label'])
                changed = True
            if row['message_id'] and changed:
                try:
                    await self.api.edit_widget_data(
                        row['chat_id'], row['message_id'], st.widget_json()
                    )
                except ApiError as err:
                    log.warning('editMessageWidgetData failed: %s', err.description)
            await self.db.save_pet(user_id, row['chat_id'], row['message_id'],
                                   st.to_json(), row['warn_ts'], row['sick_warn'], now)
            state = st.web_dict()
            if action == 'game_start':
                state['round_started'] = round_started
            return state, message, reward

    # --- /start flow --------------------------------------------------------

    async def _send_pet(self, user_id: int, chat_id: int, ref_arg: str = '') -> None:
        async with self._lock(user_id):
            now = int(time.time())
            row = await self.db.get_pet(user_id)
            ref_id = self._parse_ref(ref_arg)
            fresh = row is None
            if row:
                if row['message_id']:
                    await self.api.delete_message(chat_id, row['message_id'])
                st = PetState.from_json(row['state'])
                engine.tick(st, now, st.tz_offset)
            else:
                st = PetState.create('Пуся', now, START_COINS, {'apple': START_APPLES})
                if ref_id and ref_id != user_id and await self.db.get_pet(ref_id):
                    st.ref_by = ref_id
                    st.coins += REF_BONUS
            try:
                msg = await self.api.send_widget(
                    chat_id, self.widget_html, st.widget_json(), WIDGET_CAPTION
                )
            except ApiError:
                log.info('Widget unavailable, using the Mini App button')
                reply_markup = None
                if self.web_app_url:
                    reply_markup = {
                        'inline_keyboard': [
                            [{'text': '🐣 Открыть питомца', 'web_app': {'url': self.web_app_url}}]
                        ]
                    }
                await self.api.send_message(
                    chat_id,
                    '🐾 Добро пожаловать домой! Открой игру, чтобы увидеть питомца. '
                    'В дневнике тебя ждут истории, а на карте — прогулки. /help',
                    reply_markup=reply_markup,
                )
                # persist the pet even without a widget: text-mode care commands
                # (feed/clean/heal/...) must work regardless of widget availability
                await self.db.save_pet(user_id, chat_id, None, st.to_json(), 0, 0, now)
            else:
                await self.api.pin_message(chat_id, msg['message_id'])
                await self.db.save_pet(user_id, chat_id, msg['message_id'], st.to_json(), 0, 0, now)
        if st.ref_by and fresh:
            await self._grant_ref(user_id, st.ref_by)
            await self.api.send_message(chat_id, '🎁 Бонус за приглашение · +%d🪙' % REF_BONUS)

    async def _grant_ref(self, invitee_id: int, referrer_id: int) -> None:
        """Only called after releasing the inviting player's counterpart lock."""
        async with self._lock(referrer_id):
            row = await self.db.get_pet(referrer_id)
            if row is None:
                return
            now = int(time.time())
            st = PetState.from_json(row['state'])
            st.coins += REF_BONUS
            st.rev += 1
            await self.db.save_pet(
                referrer_id,
                row['chat_id'],
                row['message_id'],
                st.to_json(),
                row['warn_ts'],
                row['sick_warn'],
                now,
            )
        try:
            await self.api.send_message(
                row['chat_id'], '🎁 По твоему приглашению завёлся питомец: +%d🪙!' % REF_BONUS)
        except ApiError as err:
            log.warning('ref notify failed: %s', err.description)

    async def _ref(self, user_id: int, chat_id: int, args: str) -> None:
        if not args:
            await self.api.send_message(
                chat_id,
                '🎁 Твой код: ref_%d\nПриглашение: t.me/%s?start=ref_%d\n'
                'Новый игрок получает +%d🪙 и ты получаешь +%d🪙. '
                'Чужой код можно ввести здесь: /ref ref_<id>' % (
                    user_id, self.bot_username, user_id, REF_BONUS, REF_BONUS))
            return
        code = args.lower().removeprefix('ref_')
        try:
            ref_id = int(code)
        except ValueError:
            await self.api.send_message(chat_id, 'Код выглядит так: ref_123456789')
            return
        if ref_id == user_id:
            await self.api.send_message(chat_id, 'Это твой же код 🙂')
            return
        async with self._lock(user_id):
            row = await self.db.get_pet(user_id)
            if row is None:
                await self.api.send_message(chat_id, 'Сначала заведи питомца: /start 🐣')
                return
            st = PetState.from_json(row['state'])
            if st.ref_by:
                await self.api.send_message(chat_id,
                                            'Питомец уже привязан к коду ref_%d' % st.ref_by)
                return
            if not await self.db.get_pet(ref_id):
                await self.api.send_message(chat_id,
                                            'У этого кода нет питомца — код недействителен')
                return
            now = int(time.time())
            st.ref_by = ref_id
            st.coins += REF_BONUS
            st.rev += 1
            state_json = st.to_json()
            if row['message_id']:
                try:
                    await self.api.edit_widget_data(chat_id, row['message_id'], st.widget_json())
                except ApiError as err:
                    log.warning('editMessageWidgetData failed: %s', err.description)
            await self.db.save_pet(user_id, chat_id, row['message_id'], state_json,
                                   row['warn_ts'], row['sick_warn'], now)
            await self.api.send_message(chat_id, '🎁 Код принят: +%d🪙!' % REF_BONUS)
        await self._grant_ref(user_id, ref_id)

    @staticmethod
    def _parse_ref(args: str) -> int:
        args = (args or '').strip()
        if args.startswith('ref_'):
            try:
                return int(args[4:])
            except ValueError:
                return 0
        return 0

    # --- shop / inventory ---------------------------------------------------

    async def _shop(self, user_id: int, chat_id: int) -> None:
        async with self._lock(user_id):
            st = await self._load_state(user_id)
            if st is None:
                await self.api.send_message(chat_id, 'Сначала заведи питомца: /start 🐣')
                return
            lines = ['🛒 Магазин — баланс: %d🪙' % int(st.coins), '']
            for item_id, item in SHOP.items():
                owned = ''
                if item['kind'] == 'accessory' and item_id in st.acc:
                    owned = ' (есть)'
                lines.append('/buy %s — %s · %d🪙%s' % (item_id, item['title'],
                                                        item['price'], owned))
            lines.append('')
            inv = ', '.join('%s×%d' % (SHOP[i]['title'], q) for i, q in st.inv.items() if q > 0)
            lines.append('Инвентарь: %s' % (inv or 'пусто — /feed ищет еду сам'))
            await self.api.send_message(chat_id, '\n'.join(lines))

    async def _quests(self, user_id: int, chat_id: int) -> None:
        async with self._lock(user_id):
            row = await self.db.get_pet(user_id)
            if row is None:
                await self.api.send_message(chat_id, 'Сначала заведи питомца: /start 🐣')
                return
            now = int(time.time())
            st = PetState.from_json(row['state'])
            progress.ensure_quests(st, now)
            lines = ['📋 Квесты дня:']
            for qid, need, prog in st.quests:
                meta = next((q for q in progress.QUEST_POOL if q['id'] == qid), None)
                title = meta['title'] if meta else qid
                reward = meta['reward'] if meta else 10
                done = prog >= need
                lines.append('%s %s — %d/%d (награда %d🪙)'
                             % ('✅' if done else '⬜', title, prog, need, reward))
            if st.q_claimed:
                lines.append('Награды за день уже получены ✅')
            else:
                lines.append('Забрать: /quests claim (все три → бонус +%d🪙)'
                             % QUEST_ALL_BONUS)
            await self.db.save_pet(user_id, chat_id, row['message_id'],
                                   st.to_json(), row['warn_ts'], row['sick_warn'], now)
            await self.api.send_message(chat_id, '\n'.join(lines))

    async def _social_action(self, uid, arg, tz):
        cmd, _, rest = arg.partition(':')
        target, _, data = rest.partition(':')
        other = int(target) if target.isascii() and target.isdigit() and len(target) <= 16 else 0
        if not other or uid == other:
            state, _, daily = await self.web_action(uid, 'sync', tz_offset=tz)
            return state, 'Проверь ID друга', daily
        async with self._lock(min(uid, other)), self._lock(max(uid, other)):
            now = int(time.time())
            rows = [await self.db.get_pet(i) for i in (uid, other)]
            if not rows[0]:
                return None, 'Сначала /start', None
            a = PetState.from_json(rows[0]['state'])
            a.tz_offset = tz
            engine.tick(a, now, tz)
            engine.apply(a, 'sync', '', now)
            daily = engine.update_streak(a, now, tz)
            msg = 'У друга пока нет питомца'
            updates = []
            if rows[1]:
                b = PetState.from_json(rows[1]['state'])
                engine.tick(b, now, b.tz_offset)
                msg, ok = neighbors.apply(a, b, uid, other, cmd, data, now)
                if ok:
                    a.rev += 1
                    b.rev += 1
                    updates.append((b.to_json(), now, other))
            updates.append((a.to_json(), now, uid))
            await self.db.save_pair(updates)
            return a.web_dict(), msg, daily

    async def _arena_fight(self, user_id: int, st: PetState, row, arg: str,
                           now: int) -> Tuple[PetState, str]:
        """Compare festival scores with a nearby player or the village guest."""
        target = arg.strip()
        if not st.stage:
            return st, 'Сначала вылупись'
        if target == 'guest':
            opp_uid = 0
            opponent = arena.local_guest(st.lv)
        else:
            if not target.isascii() or not target.isdigit() or len(target) > 16:
                return st, 'Выбери участника'
            opp_uid = int(target)
            if opp_uid == user_id:
                return st, 'Выбери другого участника'
            opp_row = await self.db.get_pet(opp_uid)
            if not opp_row:
                return st, 'Участник не найден'
            other = PetState.from_json(opp_row['state'])
            lo, hi = ARENA_LEVEL_WINDOW
            if not other.stage or not lo <= other.lv - st.lv <= hi:
                return st, 'Выбери участника своего уровня'
            opponent = arena.snapshot_of(other)
        st, message, changed = arena.fight(st, opp_uid, opponent, now)
        if changed:
            progress.ensure_quests(st, now)
            progress.on_action(st, 'arena_fight')
            for line in progress.check_achievements(st):
                message = (message + '\n' if message else '') + line
            st.rev += 1
            await self.db.save_pet(user_id, row['chat_id'], row['message_id'],
                                   st.to_json(), row['warn_ts'], row['sick_warn'], now)
        return st, message

    # --- leaderboard / rename / stats ----------------------------------------

    async def _top(self, chat_id: int) -> None:
        rows = await self.db.list_pets()
        if not rows:
            await self.api.send_message(chat_id, 'Питомцев ещё нет — /start 🐣')
            return
        lines = ['🏆 Топ попечителей:']
        for i, r in enumerate(rows, 1):
            lines.append('%d. %s %s — %d pts' % (i, STAGE_NAMES[min(r['stage'], 5)],
                                                 r['name'], r['care_score']))
        await self.api.send_message(chat_id, '\n'.join(lines))

    async def _rename(self, user_id: int, chat_id: int, name: str) -> None:
        name = (name or '').strip()
        if not name or name.startswith('/'):
            await self.api.send_message(chat_id, 'Как его назвать? Например: /name Пуся')
            return
        if len(name) > NAME_MAX_LEN:
            await self.api.send_message(chat_id, 'Имя длиннее %d символов 🤏' % NAME_MAX_LEN)
            return
        async with self._lock(user_id):
            row = await self.db.get_pet(user_id)
            if row is None:
                await self.api.send_message(chat_id, 'Сначала заведи питомца: /start 🐣')
                return
            now = int(time.time())
            st = PetState.from_json(row['state'])
            engine.tick(st, now, st.tz_offset)
            st.name = name
            st.rev += 1
            state_json = st.to_json()
            if row['message_id']:
                await self.api.edit_widget_data(chat_id, row['message_id'], st.widget_json())
            await self.db.save_pet(user_id, chat_id, row['message_id'], state_json,
                                   row['warn_ts'], row['sick_warn'], now)
            await self.api.send_message(chat_id, 'Теперь его зовут %s!' % name)

    async def _stats(self, user_id: int, chat_id: int) -> None:
        async with self._lock(user_id):
            row = await self.db.get_pet(user_id)
            if row is None:
                await self.api.send_message(chat_id, 'Сначала заведи питомца: /start 🐣')
                return
            now = int(time.time())
            st = PetState.from_json(row['state'])
            engine.tick(st, now, st.tz_offset)
            await self.db.save_pet(user_id, chat_id, row['message_id'], st.to_json(),
                                   row['warn_ts'], row['sick_warn'], now)
            worn = (' · ' + SHOP[st.worn]['title']) if st.worn else ''
            await self.api.send_message(chat_id, '\n'.join([
                '%s (%s%s)' % (st.name, STAGE_NAMES[st.stage], worn),
                'Сытость:    %d/100' % round(st.satiety),
                'Настроение: %d/100' % round(st.mood),
                'Энергия:    %d/100' % round(st.energy),
                'Чистота:    %d/100' % round(st.hygiene),
                '%sБолезнь: %s' % ('🤒 ' if st.sick else '',
                                   'да — /heal' if st.sick else 'нет'),
                '🪙 %d · уход %d · промахи %d · 🔥 стрик %d' % (
                    int(st.coins), st.care_score, st.care_miss, st.streak),
                'Спит: %s' % ('да 😴' if st.sleeping else 'нет'),
            ]))

    # --- widget queries ---------------------------------------------------

    async def _on_widget_query(self, query: dict) -> None:
        try:
            await self._process_widget_query(query)
        except ApiError as err:
            log.warning('widget query failed: %s', err.description)
            await self._safe_answer(query['id'], 'Ой, ошибка 😿 Попробуй ещё раз')
        except Exception:
            log.exception('widget query crashed')
            await self._safe_answer(query['id'], 'Ой, ошибка 😿 Попробуй ещё раз')

    async def _process_widget_query(self, query: dict) -> None:
        query_id = query['id']
        user_id = query['from']['id']
        action = query.get('data') or ''
        chat_id = (query.get('chat') or {}).get('id')
        message_id = query.get('message_id')

        async with self._lock(user_id):
            row = await self.db.get_pet(user_id)
            if row is None:
                await self._safe_answer(query_id, 'Питомец не найден. Отправь /start 🐣')
                return
            if action not in engine.ACTIONS:
                await self._safe_answer(query_id, 'Не понимаю 🤔')
                return

            now = int(time.time())
            st = PetState.from_json(row['state'])
            events = engine.tick(st, now, st.tz_offset)
            reward = engine.update_streak(st, now, st.tz_offset)
            message = ''
            changed = False
            if action != 'sync':
                st, message, changed = engine.apply(st, action, '', now)
                if changed:
                    st.rev += 1
            if reward:
                changed = True
                message = (message + '\n' if message else '') + \
                    '🔥 Стрик %d: %s' % (st.streak, reward['label'])

            state_json = st.to_json()

            warn_ts = row['warn_ts']
            sick_warn = row.get('sick_warn', 0)
            if 'hungry' in events and now - warn_ts > HUNGRY_NOTIFY_EVERY_SECONDS:
                warn_ts = now
                changed = True
            if 'sick' in events and now - sick_warn > SICK_NOTIFY_EVERY_SECONDS:
                sick_warn = now
                changed = True

            if chat_id and message_id and state_json != row['state']:
                try:
                    await self.api.edit_widget_data(chat_id, message_id, st.widget_json())
                except ApiError as err:
                    if 'not found' in err.description.lower():
                        # Widget message was deleted by the user: keep server state,
                        # drop the stale pointer. /start will send a fresh widget.
                        message_id = None
                    else:
                        log.warning('editMessageWidgetData failed: %s', err.description)
                        await self._safe_answer(
                            query_id, 'Слишком много действий, подожди минуту 🙂'
                        )
                        return

            await self.db.save_pet(user_id, chat_id, message_id, state_json,
                                   warn_ts, sick_warn, now)

            payload = {'s': st.public_dict()}
            if message:
                payload['m'] = message
            answer = json.dumps(payload, ensure_ascii=False, separators=(',', ':'))
            if len(answer.encode('utf-8')) > _TEXT_ANSWER_LIMIT:
                answer = json.dumps({'s': st.public_dict()}, ensure_ascii=False,
                                    separators=(',', ':'))
            await self._safe_answer(query_id, answer)

            # Side-effect notifications, after the query is answered.
            if 'hungry' in events and warn_ts == now:
                await self.api.send_message(
                    chat_id, '⚠️ %s проголодался! Загляни покормить 🍎' % st.name)
            if 'sick' in events and sick_warn == now:
                await self.api.send_message(
                    chat_id, '🤒 %s заболел! Купи лекарство: /buy med и /heal' % st.name)
            if 'adult' in events:
                await self.api.send_message(
                    chat_id, '🎉 %s повзрослел и стал %s!' % (st.name, STAGE_NAMES[st.stage]))

    async def _safe_answer(self, query_id: str, data: str) -> None:
        try:
            await self.api.answer_widget_query(query_id, data)
        except ApiError as err:
            log.warning('answerWidgetQuery failed: %s', err.description)
