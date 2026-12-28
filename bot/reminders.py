"""Opt-in route decisions. Reserve a single delivery in the save before sending."""

import asyncio
import logging
import time
from game.state import PetState
from game.world import encounter


async def notify(app, uid, now):
    async with app._lock(uid):
        row = await app.db.get_pet(uid)
        if not row or row['chat_id'] != uid or not app.web_app_url:
            return
        st = PetState.from_json(row['state'])
        trip = st.life.get('trip')
        if not (st.ex and st.life.get('bell') and trip and trip['decision'] <= now < trip['end']):
            return
        if 'pick' in trip or trip.get('notified'):
            return
        trip['notified'] = True
        await app.db.save_pet(
            uid, uid, row['message_id'], st.to_json(), row['warn_ts'], row['sick_warn'], now
        )
        question, first, second = encounter(st.ex['i'], trip)[:3]
    await app.api.send_message(
        uid,
        st.name + ' · ' + question + '\n' + first + ' или ' + second.lower() + '?',
        reply_markup={
            'inline_keyboard': [
                [{'text': 'Выбрать на карте', 'web_app': {'url': app.web_app_url + '?map=1'}}]
            ]
        },
    )


async def run(app):
    while True:
        try:
            for uid in await app.db.reminder_ids():
                try:
                    await notify(app, uid, int(time.time()))
                except Exception:
                    logging.warning('Could not deliver a trip invitation')
        except Exception:
            logging.warning('Could not check trip reminders')
        await asyncio.sleep(45)
