import base64
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from game import balance, engine, progress
from game.pets import SPECIES
from game.state import PetState

NOON = 1699963200


class PixelRoomTests(unittest.TestCase):
    def setUp(self):
        self.pet = PetState.create('Мята', NOON, 12, {'apple': 2, 'cake': 1})
        self.pet.stage = 1

    @patch('game.engine.random.random', return_value=1)
    def test_short_ticks_survive_real_save_cycles(self, _random):
        self.pet.sleeping = True
        self.pet.room = {'tree': 1}
        self.pet.hygiene = 100
        expected = PetState.from_json(self.pet.to_json())
        engine.tick(expected, NOON + 3600)
        for t in range(30, 3601, 30):
            engine.tick(self.pet, NOON + t)
            self.pet = PetState.from_json(self.pet.to_json())
        for key in ('coins', 'energy', 'hygiene', 'satiety', 'mood', 'tree_pending', 'ch'):
            self.assertAlmostEqual(getattr(self.pet, key), getattr(expected, key), msg=key)
        self.assertEqual(self.pet.web_dict()['tree_pending'], 3)
        self.assertEqual(self.pet.web_dict()['coins'], 12)

    def test_tree_does_not_round_up_or_lose_change(self):
        self.pet.tree_pending = 1.9
        engine.apply(self.pet, 'collect_tree', '', NOON)
        self.assertAlmostEqual(self.pet.tree_pending, .9)
        self.assertEqual(self.pet.coins, 13)
        self.assertFalse(engine.apply(self.pet, 'collect_tree', '', NOON)[2])

    def test_no_instant_adult_or_egg_wash(self):
        self.pet.stage = 0
        self.assertFalse(engine.apply(self.pet, 'clean', '', NOON)[2])
        later = NOON + 90 * 86400
        engine.apply(self.pet, 'feed', '', later)
        engine.tick(self.pet, later + 1)
        self.assertEqual(self.pet.stage, 1)

    def test_selected_food_and_actual_gain(self):
        self.pet.room = {'bowl': 2}
        self.pet.satiety = 70
        _, msg, _ = engine.apply(self.pet, 'feed', 'apple', NOON)
        self.assertIn('+30', msg)
        self.assertEqual(self.pet.inv, {'apple': 1, 'cake': 1})

    def test_cooldown_matches_server_after_reload(self):
        engine.apply(self.pet, 'pet', '', NOON)
        self.assertEqual(PetState.from_json(self.pet.to_json()).web_dict()['cooldowns']['pet'], NOON)
        self.assertFalse(engine.apply(self.pet, 'pet', '', NOON + 1)[2])

    def test_new_quest_pool(self):
        for day in range(90):
            progress.ensure_quests(self.pet, NOON + day * 86400)
            ids = {q[0] for q in self.pet.quests}
            self.assertEqual(len(ids), 3)
            self.assertFalse(ids.intersection(('heal1', 'arena1')))

    def test_keep_earned_quests(self):
        self.pet.q_day = progress.day_of(NOON)
        self.pet.quests = [['heal1', 1, 1], ['arena1', 1, 0], ['pet5', 5, 3]]
        engine.apply(self.pet, 'pet', '', NOON)
        self.assertEqual(self.pet.quests, [['heal1', 1, 1], ['play2', 2, 0], ['pet5', 5, 4]])

    def test_new_day_unlocks_games_and_arena(self):
        self.pet.mg_games = balance.MG_GAMES_DAILY_CAP
        self.pet.an = balance.ARENA_DAILY_CAP
        self.pet.cooldowns['gcnt'] = 5
        engine.tick(self.pet, NOON)
        self.assertEqual((self.pet.mg_games, self.pet.an, self.pet.cooldowns['gcnt']), (0, 0, 0))

    def test_no_reward_for_superseded_round(self):
        engine.apply(self.pet, 'game_start', 'fish', NOON)
        engine.apply(self.pet, 'game_start', 'catch', NOON + 1)
        self.assertFalse(engine.apply(self.pet, 'game_end', 'fish:4:32', NOON + 32)[2])

    def test_complete_art_set(self):
        atlas = json.loads((Path(__file__).resolve().parents[1] / 'webapp/art.json').read_text())
        for sp in SPECIES.values():
            for key in (sp['img'], sp['sleep'], sp['img'].replace('.png', '_sad.png')):
                self.assertIn(key, atlas)
        for prop, row in balance.ROOM.items():
            for level in range(1, len(row['prices']) + 1):
                self.assertIn('room/%s_%d.png' % (prop, level), atlas)
        for uri in atlas.values():
            self.assertTrue(base64.b64decode(uri.split(',')[1], validate=True).startswith(b'\x89PNG'))
