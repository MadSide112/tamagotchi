"""Keep Telegram launch URLs current after network errors and tunnel changes."""
import asyncio
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch

from bot.api import ApiError
from main import refresh_menu_button


class TestMenuRefresh(unittest.IsolatedAsyncioTestCase):
    async def run_watcher(self, urls, responses):
        api = SimpleNamespace(set_chat_menu_button=AsyncMock(side_effect=responses))
        app = SimpleNamespace(web_app_url='https://stale.example/app')
        pauses = [None] * (len(urls) - 1) + [asyncio.CancelledError()]
        with patch('main.read_tunnel_url', side_effect=urls), patch(
                'main.asyncio.sleep', new=AsyncMock(side_effect=pauses)):
            with self.assertRaises(asyncio.CancelledError):
                await refresh_menu_button(api, None, app)
        return api, app

    async def test_network_error_retried_then_new_url_followed(self):
        old, new = 'https://old.example', 'https://new.example'
        api, app = await self.run_watcher([old, old, new], [TimeoutError(), None, None])
        self.assertEqual(api.set_chat_menu_button.await_count, 3)
        self.assertEqual(app.web_app_url, new + '/app')
        self.assertEqual(api.set_chat_menu_button.await_args.args[0]['web_app']['url'], new + '/app')

    async def test_api_error_does_not_disable_watcher(self):
        url = 'https://live.example'
        api, app = await self.run_watcher([url, url], [ApiError('temporarily unavailable'), None])
        self.assertEqual(api.set_chat_menu_button.await_count, 2)
        self.assertEqual(app.web_app_url, url + '/app')

    async def test_unchanged_url_does_not_spam_telegram(self):
        url = 'https://live.example'
        api, app = await self.run_watcher([url, url, url], [None])
        api.set_chat_menu_button.assert_awaited_once()
        self.assertEqual(app.web_app_url, url + '/app')

    async def test_disconnect_clears_cached_launch_url(self):
        api, app = await self.run_watcher([''], [])
        api.set_chat_menu_button.assert_not_awaited()
        self.assertEqual(app.web_app_url, '')
