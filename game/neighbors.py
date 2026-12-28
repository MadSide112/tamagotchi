"""Two-player actions. The caller holds both user locks until the paired commit."""

import copy
import secrets
from game import world
from game.balance import FRIEND_VISIT_COOLDOWN_HOURS


def profile(st):
    return dict(
        name=st.name,
        species=st.species,
        coat=st.life['coat'],
        layout=st.life['layout'].copy(),
        theme=st.life['theme'].copy(),
        room=st.room.copy(),
    )


def setup(st):
    if not st.social:
        st.social.update(friends={}, inbox={}, sent={}, blocked=[], home=None)
    return st.social


def apply(a, b, aid, bid, cmd, data, now):
    x, y = setup(a), setup(b)
    me, them = str(aid), str(bid)
    key, _, value = data.partition(':')

    def fail(txt='Действие недоступно'):
        return txt, False

    if not a.stage or not b.stage:
        return fail('Сначала оба питомца должны вылупиться')
    if me in y['blocked'] or them in x['blocked']:
        return fail()
    linked = them in x['friends'] and me in y['friends']
    if cmd in ('friend', 'pair', 'walk', 'trade'):
        if (cmd == 'friend') == linked:
            return fail()
        if cmd == 'pair' and (x['home'] or y['home']):
            return fail('Общий дом уже есть')
        if cmd == 'trade' and (
            key == value or key not in world.ITEMS or value not in world.ITEMS or not a.inv.get(key)
        ):
            return fail('Проверь предметы')
        if len(y['inbox']) >= 12 or len(x['sent']) >= 12 or me in y['inbox']:
            return fail('Приглашение уже отправлено или почта заполнена')
        if now - a.cooldowns.get('post', 0) < 10:
            return fail('Подожди 10 секунд')
        a.cooldowns['post'] = now
        req = dict(kind=cmd, offer=data if cmd == 'trade' else '', nonce=secrets.token_hex(5))
        y['inbox'][me] = dict(req, name=a.name)
        x['sent'][them] = dict(req, name=b.name)
        return 'Предложение отправлено в игру', True
    if cmd == 'cancel' and x['sent'].get(them, {}).get('nonce') == data:
        y['inbox'].pop(me, None)
        x['sent'].pop(them, None)
        return 'Предложение отозвано', True
    if cmd in ('accept', 'decline', 'block'):
        req = x['inbox'].get(them)
        if not req or req['nonce'] != data:
            return fail('Предложение устарело')
        kind = req['kind']
        if cmd != 'accept':
            if cmd == 'block' and not linked:
                x['blocked'] = (x['blocked'] + [them])[-80:]
            msg = 'Предложение отклонено'
        elif kind == 'friend':
            if max(len(x['friends']), len(y['friends'])) >= 12:
                return fail('В поселении максимум 12 соседей')
            x['friends'][them] = profile(b)
            y['friends'][me] = profile(a)
            msg = 'Теперь вы соседи!'
        elif not linked:
            return fail()
        elif kind == 'trade':
            give, take = req['offer'].split(':')
            if not a.inv.get(take) or not b.inv.get(give):
                return fail('Не хватает предметов для обмена')
            a.inv[take] -= 1
            b.inv[give] -= 1
            world.gain(a, give)
            world.gain(b, take)
            msg = 'Обмен состоялся · ' + world.ITEMS[give] + ' ↔ ' + world.ITEMS[take]
        elif kind == 'walk':
            if any(s.ex or s.bt or s.life.get('walk') or s.sleeping or s.sick for s in (a, b)):
                return fail('Для прогулки оба питомца должны быть свободны и бодры')
            a.life['walk'] = [now + 600, b.name, b.species]
            b.life['walk'] = [now + 600, a.name, a.species]
            msg = 'Гуляем вместе · 10 минут'
        elif kind == 'pair':
            if x['home'] or y['home']:
                return fail('Общий дом уже есть')
            home = dict(
                name='Искорка',
                species=a.species,
                born=now,
                at=now,
                food=75,
                mood=80,
                bank=0,
                decor=[],
                notes=[],
                log=[],
                level=1,
                care=0,
                gen=1,
                tree=[],
            )
            x['home'] = dict(home, partner=them)
            y['home'] = dict(home, partner=me)
            msg = 'В вашем доме появился малыш!'
        else:
            return fail()
        del x['inbox'][them]
        y['sent'].pop(me, None)
        if cmd == 'accept':
            for s, t in [(a, b), (b, a)]:
                world.log(s, now, msg, True, t.species)
        return msg, True
    if not linked:
        return fail('Сначала подружитесь')
    x['friends'][them] = profile(b)
    y['friends'][me] = profile(a)
    if cmd == 'remove':
        if x['home'] and x['home']['partner'] == them:
            return fail('Сначала выйди из общего дома')
        for s, uid in [(x, them), (y, me)]:
            for field in ('friends', 'inbox', 'sent'):
                s[field].pop(uid, None)
        return 'Вы больше не соседи', True
    if cmd == 'visit':
        k = 'vis_' + them
        if now - a.cooldowns.get(k, 0) < FRIEND_VISIT_COOLDOWN_HOURS * 3600:
            return 'Вид комнаты обновлён', True
        a.cooldowns[k] = now
        a.friend_pts += 1
        if a.friend_pts >= 10 and 'ring' not in a.acc:
            a.acc.append('ring')
        b.life['visitor'] = [now + 900, a.name, a.species]
        b.satiety = min(100, b.satiety + 3)
        for s, t in [(a, b), (b, a)]:
            world.log(s, now, 'Встреча с ' + t.name, True, t.species)
        return 'Фото в альбоме · +1 к дружбе', True
    if cmd == 'recipe':
        if key not in world.RECIPES or key not in a.life['recipes']:
            return fail('Сначала открой рецепт')
        if key in b.life['recipes']:
            return fail('Друг уже знает этот рецепт')
        b.life['recipes'].append(key)
        world.log(b, now, a.name + ' делится рецептом · ' + world.RECIPES[key], True, a.species)
        return 'Рецепт добавлен в книгу друга', True
    if cmd == 'gift':
        if key in world.ITEMS and a.inv.get(key):
            a.inv[key] -= 1
            world.gain(b, key)
            name = world.ITEMS[key]
        elif (
            key in world.DECOR
            and key != 'box'
            and a.life['decor'].get(key)
            and not b.life['decor'].get(key)
        ):
            del a.life['decor'][key]
            a.life['layout'].pop(key, None)
            b.life['decor'][key] = 1
            name = world.DECOR[key][0]
        else:
            return fail('Этого предмета нет или у друга уже есть такая мебель')
        world.log(b, now, a.name + ' дарит подарок · ' + name, True, a.species)
        return 'Подарок доставлен · ' + name, True
    h = x['home']
    if not h or h['partner'] != them or not y['home'] or y['home']['partner'] != me:
        return fail()
    dt = max(0, now - h['at']) / 3600
    h.update(food=max(0, h['food'] - dt * 3), mood=max(0, h['mood'] - dt * 2), at=now)
    if cmd == 'leave':
        for s in (a, b):
            world.log(s, now, 'На память · ' + h['name'], True, h['species'])
            s.social['archive'] = dict(s.social['home'], notes=[], log=[])
            s.social['home'] = None
        return 'Общий дом закрыт. Воспоминания остались у обоих', True
    if cmd == 'note' and data.strip():
        h['notes'] = ([a.name + ' · ' + data.strip()[:80]] + h['notes'])[:6]
        msg = 'Записка на холодильнике'
    elif cmd == 'name' and data.strip():
        h['name'] = data.strip()[:15]
        msg = 'Новое имя · ' + h['name']
    elif cmd == 'save' and a.coins >= 10:
        a.coins -= 10
        h['bank'] += 10
        msg = 'В копилке ещё 10 монет'
    elif (
        cmd == 'buy'
        and key in world.DECOR
        and key not in h['decor']
        and h['bank'] >= world.DECOR[key][1]
        and len(h['decor']) < 6
    ):
        h['decor'].append(key)
        h['bank'] -= world.DECOR[key][1]
        msg = 'Новая мебель · ' + world.DECOR[key][0]
    elif cmd in ('snack', 'hug'):
        if now - a.cooldowns.get('shared', 0) < 60:
            return fail('Подожди минуту')
        a.cooldowns['shared'] = now
        field = 'food' if cmd == 'snack' else 'mood'
        h[field] = min(100, h[field] + 20)
        h['care'] += 1
        h['level'] = 1 + h['care'] // 5
        msg = 'Время обеда' if cmd == 'snack' else 'Обнимашки'
    elif cmd == 'egg' and h['level'] >= 5:
        h['tree'].append(h['name'])
        h.update(
            gen=h['gen'] + 1,
            name='Крошка',
            species=a.species,
            born=now,
            care=0,
            level=1,
            food=80,
            mood=80,
        )
        msg = 'Новое поколение!'
    else:
        return fail('Проверь баланс и свободные места')
    h['log'] = ([a.name + ' · ' + msg] + h['log'])[:8]
    y['home'] = dict(copy.deepcopy(h), partner=me)
    return msg, True
