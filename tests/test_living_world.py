import asyncio
import unittest
from unittest.mock import AsyncMock, patch

from bot.handlers import App
from bot.postcards import compose
from bot.reminders import notify
from game import engine, world, progress, balance
from game.state import PetState
from storage.db import Db

T = 1699963200


def baby(name='Мята'):
    s = PetState.create(name, T, 1000, {'apple': 3, 'fish': 1})
    s.stage = 1
    engine.tick(s, T)
    return s


class WorldTests(unittest.TestCase):
    def setUp(self):
        self.st = baby()

    def act(self, op, arg='', dt=0, ok=True):
        _, msg, changed = engine.apply(self.st, op, arg, T + dt)
        self.assertEqual(changed, ok, (op, msg))
        self.st = PetState.from_json(self.st.to_json())
        return self.st.life

    def test_old_save_reload_no_repeat(self):
        raw = self.st.to_dict()
        del raw['life'], raw['social']
        raw['iv'] = {'fish': 3}
        raw['ex'] = {'i': 'yard', 's': T - 600}
        self.st = PetState.from_dict(raw)
        engine.tick(self.st, T)
        self.act('expedition_collect')
        inv = self.st.inv.copy()
        engine.tick(self.st, T)
        self.assertEqual(inv, self.st.inv)
        self.assertEqual(self.st.inv['fish'], 3)
        self.assertEqual(len(self.st.life['album']), 1)

    def test_story_replay_and_delayed_event(self):
        self.assertTrue(self.act('story', 'frog:2')['frogHouse'])
        self.act('story', 'frog:2', ok=False)
        engine.tick(self.st, T + 7200)
        gifts = self.st.inv.get('mushroom', 0)
        self.assertGreaterEqual(gifts, 1)
        engine.tick(self.st, T + 7200)
        self.assertEqual(self.st.inv['mushroom'], gifts)
        self.assertIsNone(self.st.life['follow'])

    def test_plant_and_cooking(self):
        self.act('plant', '0:grain')
        self.act('plant', '0:rice', ok=False)
        self.act('harvest', '0', ok=False)
        self.act('water', '0')
        self.act('harvest', '0', 599, False)
        self.act('harvest', '0', 600)
        self.act('harvest', '0', 600, False)
        self.assertEqual(self.st.inv['grain'], 3)
        self.act('cook', 'grain:apple', 601)
        self.act('cook', 'grain:milk', 602, False)
        self.act('eat', '', 1200, False)
        self.act('eat', '', 1201)
        self.act('eat', '', 1202, False)
        self.assertEqual(self.st.inv['apple'], 2)
        self.assertEqual(self.st.life['recipes'], ['apple+grain'])

    def test_recipes_and_routes_reachable(self):
        for pair in world.RECIPES:
            self.assertEqual(pair, '+'.join(sorted(pair.split('+'))))
            self.assertTrue(all(k in world.MARKET for k in pair.split('+')))
        self.assertEqual(set(balance.EXPEDITIONS), set(world.ROUTES))
        for k in world.ROUTES:
            self.st = baby()
            self.st.ec = 18
            self.act('expedition_start', k)
            end = self.st.life['trip']['end']
            engine.tick(self.st, end)
            self.assertTrue(self.st.life['trip']['done'])
            self.act('expedition_collect', '', end - T)
            self.assertEqual(len(self.st.pets), 8)

    def test_decision_and_loot_once(self):
        self.act('expedition_start', 'island', ok=False)
        self.act('expedition_start', 'yard')
        choice = f'{T}:1'
        self.act('decide', choice, 199, False)
        self.act('decide', choice, 200)
        self.act('decide', choice, 201, False)
        engine.tick(self.st, T + 600)
        self.act('expedition_collect', '', 600)
        self.act('expedition_collect', '', 601, False)
        self.assertEqual(self.st.inv['star'], 1)
        self.assertEqual(self.st.life['raids'], {'yard': 1})

    def test_furniture_and_character(self):
        self.act('expand', 'workshop')
        self.act('craft', 'pot')
        self.act('craft', 'pot', ok=False)
        self.act('place', 'pot:0')
        self.act('place', 'box:0', ok=False)
        self.act('place', 'pot:off')
        self.act('place', 'box:0')
        self.act('interact', 'box')
        self.act('interact', 'box', 299, False)
        self.act('interact', 'box', 300)
        self.assertGreater(self.st.life['bond'], 0)
        self.st.acc = ['bow']
        for _ in range(5):
            self.act('wear', 'bow')
        self.assertEqual(self.st.ch, balance.WEAR_CHARISMA)

    def test_individual_rewards_and_bonus(self):
        self.st.q_day = progress.day_of(T)
        self.st.quests = [['hug', 1, 0], ['garden', 1, 0], ['forage', 1, 0]]
        self.act('pet')
        self.assertEqual(self.st.coins, 1010)
        self.act('pet', '', 65)
        self.assertEqual(self.st.coins, 1010)
        self.act('plant', '0:rice', 65)
        self.act('water', '0', 65)
        self.act('explore', '', 66)
        self.assertEqual(self.st.coins, 1032)
        self.act('quest_claim', '', 67)
        self.act('quest_claim', '', 68, False)
        self.assertEqual(self.st.coins, 1032 + balance.QUEST_ALL_BONUS)

    def test_family_forms_and_album(self):
        self.st.stage = 2
        self.st.life['habits']['play'] = 3
        self.act('evolve', 'hunter')
        self.act('evolve', 'comet', ok=False)
        self.st.stage = 3
        self.st.lv = 30
        old = self.st.life['traits'][0]
        self.act('prestige')
        w = self.act('feed')
        self.assertEqual(w['traits'][0], old)
        self.assertEqual(w['family'][0][3], 'hunter')
        self.assertEqual(self.st.lv, 30)
        self.assertTrue(compose(w['album'][1]).startswith(b'\x89PNG'))

    def test_second_trip_and_travel_recipe(self):
        self.assertEqual(set(world.ENCOUNTERS), set(world.ROUTES))
        self.st.life['raids']['forest'] = 1
        trip = self.act('expedition_start', 'forest')['trip']
        self.assertEqual(trip['prompt'][0], world.ENCOUNTERS['forest'][0])
        self.act('decide', f'{T}:0', trip['decision'] - T)
        w = self.act('expedition_collect', '', trip['end'] - T)
        self.assertIn('carrot+mushroom', w['recipes'])
        self.assertTrue(any(world.ENCOUNTERS['forest'][3] in msg for _, msg in w['diary']))

    def test_hatch_starter_kit_once(self):
        self.st = PetState.create('Облако', T)
        self.act('feed', '', 86400)
        self.assertEqual(self.st.inv['wood'], 2)
        engine.tick(self.st, T + 86401)
        self.assertEqual(self.st.inv['wood'], 2)
        self.assertEqual(len(self.st.life['diary']), 1)

    def test_sleep_schedules(self):
        self.act('schedule', '1')
        engine.tick(self.st, T + 12 * 3600)
        self.assertFalse(self.st.sleeping)
        engine.tick(self.st, T + 13 * 3600)
        self.assertTrue(self.st.sleeping)
        self.act('schedule', 'off', 13 * 3600)
        engine.tick(self.st, T + 14 * 3600)
        self.assertFalse(self.st.sleeping)


class NeighborsTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = Db(':memory:')
        self.app = App(AsyncMock(), self.db, '', 'pet', 1, 'https://example.test/app')
        self.clock = patch('bot.handlers.time.time', return_value=T)
        self.timer = self.clock.start()
        for i in (111, 222, 333):
            await self.db.save_pet(i, i, None, baby(str(i)).to_json(), 0, 0, T)

    async def asyncTearDown(self):
        self.clock.stop()
        self.db.close()

    async def state(self, i):
        return PetState.from_json((await self.db.get_pet(i))['state'])

    async def act(self, i, cmd, other, data=''):
        self.timer.return_value += 11
        return (await self.app.web_action(i, 'social', f'{cmd}:{other}:{data}'))[1]

    async def invite(self, kind='friend', data=''):
        await self.act(111, kind, 222, data)
        nonce = (await self.state(222)).social['inbox']['111']['nonce']
        await self.act(222, 'accept', 111, nonce)
        return nonce

    async def test_concurrent_trade_and_consent(self):
        await self.act(111, 'gift', 222, 'fish')
        self.assertEqual((await self.state(111)).inv['fish'], 1)
        await self.invite()
        await self.act(111, 'trade', 222, 'fish:apple')
        nonce = (await self.state(222)).social['inbox']['111']['nonce']
        await self.act(222, 'accept', 111, 'wrong')
        self.assertEqual((await self.state(111)).inv['fish'], 1)
        await asyncio.wait_for(
            asyncio.gather(
                self.act(222, 'accept', 111, nonce),
                self.act(222, 'accept', 111, nonce),
                self.act(111, 'visit', 222),
            ),
            3,
        )
        a, b = await self.state(111), await self.state(222)
        self.assertEqual(
            (a.inv['fish'], b.inv['fish'], a.inv['apple'], b.inv['apple']), (0, 2, 4, 2)
        )
        self.assertEqual(a.friend_pts, 1)
        self.assertEqual(b.life['visitor'][1], '111')

    async def test_shared_pet_and_private_data(self):
        await self.invite()
        await self.invite('pair')
        await self.act(111, 'note', 222, 'Торт на кухне!')
        await self.act(111, 'save', 222)
        await self.act(222, 'hug', 111)
        await self.act(333, 'note', 111, 'unknown')
        a, b = await self.state(111), await self.state(222)
        self.assertEqual(a.social['home']['care'], 1)
        self.assertEqual(a.social['home']['bank'], 10)
        self.assertEqual(b.social['home']['notes'], ['111 · Торт на кухне!'])
        self.assertNotIn('notes', a.widget_json())
        self.assertNotIn('home', a.social['friends']['222'])
        self.assertEqual(a.coins, b.coins - 10)
        await self.act(222, 'leave', 111)
        self.assertIsNone((await self.state(111)).social['home'])

    async def test_share_recipe(self):
        await self.invite()
        await self.act(111, 'recipe', 222, 'berry+milk')
        self.assertFalse((await self.state(222)).life['recipes'])
        await self.app.web_action(111, 'cook', 'berry:milk')
        for _ in range(2):
            await self.act(111, 'recipe', 222, 'berry+milk')
        for user in (111, 222):
            self.assertEqual((await self.state(user)).life['recipes'], ['berry+milk'])

    async def test_walk(self):
        await self.invite()
        await self.invite('walk')
        for uid in (111, 222):
            s = await self.state(uid)
            self.assertFalse(engine.apply(s, 'expedition_start', 'yard', T + 90)[2])
            engine.tick(s, T + 900)
            self.assertEqual(s.inv.get('leaf'), 2)
            self.assertNotIn('walk', s.life)

    async def test_photo_and_opt_in(self):
        await self.app.web_action(111, 'postcard', '0:' + str(T))
        self.app.api.send_postcard.assert_awaited_once()
        await self.app.web_action(111, 'expedition_start', 'yard')
        await notify(self.app, 111, T + 210)
        self.app.api.send_message.assert_not_called()
        await self.app.web_action(111, 'bell', 'on')
        self.assertEqual(await self.db.reminder_ids(), [111])
        await notify(self.app, 111, T + 210)
        await notify(self.app, 111, T + 220)
        self.app.api.send_message.assert_awaited_once()

    async def test_festival_guest_and_level_range(self):
        a = await self.state(111)
        a.lv = 10
        await self.db.save_pet(111, 111, None, a.to_json(), 0, 0, T)
        state, _, _ = await self.app.web_action(111, 'arena_fight', '222')
        self.assertEqual(state['arena']['fights_today'], 0)
        state, msg, _ = await self.app.web_action(111, 'arena_fight', 'guest')
        self.assertIn('Ива', msg)
        self.assertEqual(state['arena']['fights_today'], 1)


class TimingTests(unittest.TestCase):
    def test_custom_hours_never_exceed_day(self):
        for hour in (1, 21, 23):
            self.assertAlmostEqual(engine._night_hours(T, T + 86400, 5.5, hour), 8)

    def test_no_repeat_welcome(self):
        s = baby()
        engine.tick(s, T + 86400)
        self.assertGreaterEqual(s.satiety, 25)
        engine.tick(s, T + 86401)
        self.assertEqual(sum('Ты дома' in ph[1] for ph in s.life['album']), 1)
