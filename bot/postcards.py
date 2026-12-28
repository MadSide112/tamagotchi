"""Compose only server-owned album snapshots for private Telegram delivery."""

import base64
import io
import json
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw
from game.pets import SPECIES


@lru_cache(maxsize=16)
def sprite(name):
    atlas = json.loads((Path(__file__).resolve().parents[1] / 'webapp' / 'art.json').read_text())
    return Image.open(io.BytesIO(base64.b64decode(atlas[name].split(',')[1]))).convert('RGBA')


def compose(shot):
    _, _, sp, _, _, coat, guest, form, pattern = shot[:9]
    frame = Image.new('RGBA', (720, 702), '#fff5df')
    frame.alpha_composite(sprite('room.png').resize((672, 630), Image.Resampling.NEAREST), (24, 24))
    pet = sprite(SPECIES[sp]['img']).copy()
    if coat:
        h, s, v = pet.convert('RGB').convert('HSV').split()
        h = h.point(lambda x: (x + [0, 175, 82, 220, 125][coat]) % 256)
        rgb = Image.merge('HSV', (h, s, v)).convert('RGB')
        rgb.putalpha(pet.getchannel('A'))
        pet = rgb
    x = 76 if guest else 186
    frame.alpha_composite(pet.resize((348, 348), Image.Resampling.NEAREST), (x, 262))
    if guest:
        frame.alpha_composite(
            sprite(SPECIES[guest]['img']).resize((264, 264), Image.Resampling.NEAREST), (385, 346)
        )
    if form:
        icon = {'trail': 'apple', 'hearth': 'heart', 'hunter': 'crown', 'comet': 'gem'}[form]
        frame.alpha_composite(
            sprite(icon + '.png').resize((70, 70), Image.Resampling.NEAREST), (x + 139, 214)
        )
    if pattern:
        draw = ImageDraw.Draw(frame)
        for n in range(pattern):
            draw.rectangle(
                (x + 163 + n * 12, 366 + 6 * (n % 2), x + 171 + n * 12, 374 + 6 * (n % 2)),
                fill='#ffdfb1',
            )
    buf = io.BytesIO()
    frame.convert('RGB').save(buf, 'PNG')
    return buf.getvalue()
