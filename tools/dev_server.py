"""Dev web server: serves the Mini App locally WITHOUT Telegram polling.

Run:  python tools/dev_server.py [--port 18743]
Open: http://127.0.0.1:18743/app_test

Unlike main.py this never contacts api.telegram.org, so it can run next
to the production bot without stealing getUpdates (409 Conflict).
It forces TAMAGOTCHI_DEV_TEST=1, which enables the /app_test harness
(bot/server.py): Telegram.WebApp is stubbed with a server-signed dev
user (id 900000001), so the whole UI works in a plain browser.
"""
import argparse
import asyncio
import os
import pathlib
import sys
import time
import secrets

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from bot.handlers import App  # noqa: E402
from bot.server import DEV_TEST_ENV, DEV_TEST_USER_ID, run_web_server  # noqa: E402
from game.state import PetState  # noqa: E402
from game.pets import SPECIES  # noqa: E402
from storage.db import Db  # noqa: E402


async def _serve(app: App, token: str, webapp_html: str, port: int) -> None:
    now = int(time.time())
    pet = PetState.create('Персик', now, 750, {'apple': 3, 'cake': 1, 'fish': 2})
    pet.stage, pet.lv, pet.xp = 1, 5, 45
    pet.pets = list(SPECIES)
    pet.room = {'bed': 2, 'tree': 1, 'zone': 1, 'bowl': 2}
    await app.db.save_pet(DEV_TEST_USER_ID, 1, None, pet.to_json(), 0, 0, now)
    await run_web_server(app, token, webapp_html, port,
                         assets_dir=ROOT / 'webapp' / 'assets')
    print('dev Mini App:  http://127.0.0.1:%d/app_test' % port)
    print('Ctrl+C — остановить')
    while True:
        await asyncio.sleep(3600)


def main() -> None:
    parser = argparse.ArgumentParser(description='Mini App dev server (no polling)')
    parser.add_argument('--port', type=int, default=18743)
    args = parser.parse_args()

    # Test sessions live only in this process, isolated from Telegram and real saves.
    token = secrets.token_hex(32)
    os.environ[DEV_TEST_ENV] = '1'

    webapp_html = (ROOT / 'webapp' / 'index.html').read_text(encoding='utf-8')
    app = App(None, Db(':memory:'), '',
              bot_username='dev_local', bot_id=0)
    try:
        asyncio.run(_serve(app, token, webapp_html, args.port))
    except KeyboardInterrupt:
        pass
    finally:
        app.db.close()


if __name__ == '__main__':
    main()
