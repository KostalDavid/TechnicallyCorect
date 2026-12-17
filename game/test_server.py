import asyncio
import base64
import http.client
import json
import threading
import unittest
from types import SimpleNamespace
from pathlib import Path

from server import BridgeError, CopilotBridge, GameServer, normalize_messages, public_error

PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=="


def payload(image=False):
    content = [{"type": "text", "text": "Describe this."}, {"type": "image_url", "image_url": {"url": PNG}}] if image else "Draw one circle."
    return {"model": "gpt-6.1-sol", "messages": [{"role": "system", "content": "Game rules."}, {"role": "user", "content": content}]}


class FakeSession:
    def __init__(self):
        self.calls = []
        self.disconnected = False
        self.fail = False

    async def send_and_wait(self, prompt, **kwargs):
        self.calls.append((prompt, kwargs))
        if self.fail:
            raise TimeoutError("Simulated model timeout.")
        return SimpleNamespace(data=SimpleNamespace(content='{"answer":"ok"}'))

    async def disconnect(self):
        self.disconnected = True


class FakeClient:
    def __init__(self, **kwargs):
        self.options = kwargs
        self.authenticated = True
        self.session = FakeSession()
        self.session_options = None

    async def start(self):
        return None

    async def stop(self):
        return None

    async def get_auth_status(self):
        return SimpleNamespace(isAuthenticated=self.authenticated, login="test-user")

    async def list_models(self):
        return [SimpleNamespace(id="gpt-6.1-sol", name="GPT-6.1 Sol", policy=None, supported_reasoning_efforts=["low"], capabilities=SimpleNamespace(supports=SimpleNamespace(vision=True)))]

    async def create_session(self, **kwargs):
        self.session_options = kwargs
        return self.session


class BridgeTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.bridge = CopilotBridge(client_factory=FakeClient)

    async def asyncTearDown(self):
        await self.bridge.stop()

    async def test_signed_in_user_and_requested_model(self):
        status = await self.bridge.status()
        self.assertTrue(status["authenticated"])
        self.assertEqual(status["models"][0]["id"], "gpt-6.1-sol")
        self.assertTrue(self.bridge.client.options["use_logged_in_user"])
        self.assertEqual(self.bridge.client.options["mode"], "empty")

    async def test_fresh_tool_free_session_and_inline_image(self):
        result = await self.bridge.chat(payload(image=True))
        client = self.bridge.client
        self.assertEqual(result["choices"][0]["message"]["content"], '{"answer":"ok"}')
        self.assertEqual(client.session_options["available_tools"], [])
        self.assertFalse(client.session_options["enable_config_discovery"])
        self.assertFalse(client.session_options["enable_skills"])
        self.assertEqual(client.session_options["system_message"], {"mode": "replace", "content": "Game rules."})
        self.assertEqual(client.session_options["reasoning_effort"], "low")
        self.assertIsNotNone(client.session_options["on_permission_request"](None, None))
        prompt, options = client.session.calls[0]
        self.assertNotIn("base64", prompt)
        self.assertEqual(options["attachments"][0]["type"], "blob")
        self.assertEqual(base64.b64decode(options["attachments"][0]["data"])[:8], b"\x89PNG\r\n\x1a\n")
        self.assertTrue(client.session.disconnected)

    async def test_session_closed_on_failure(self):
        await self.bridge.status()
        self.bridge.client.session.fail = True
        with self.assertRaises(TimeoutError):
            await self.bridge.chat(payload())
        self.assertTrue(self.bridge.client.session.disconnected)

    async def test_signed_out_does_not_send_a_turn(self):
        await self.bridge.ensure_client()
        self.bridge.client.authenticated = False
        with self.assertRaises(BridgeError) as caught:
            await self.bridge.chat(payload())
        self.assertEqual(caught.exception.status, 401)
        self.assertIsNone(self.bridge.client.session_options)

    async def test_unavailable_model_rejected_without_fallback(self):
        body = payload()
        body["model"] = "not-available"
        with self.assertRaises(BridgeError):
            await self.bridge.chat(body)
        self.assertIsNone(self.bridge.client.session_options)

    async def test_nonvision_model_cannot_judge_images(self):
        await self.bridge.status()
        self.bridge.models["gpt-6.1-sol"].capabilities.supports.vision = False
        with self.assertRaises(BridgeError) as caught:
            await self.bridge.chat(payload(image=True))
        self.assertEqual(caught.exception.status, 400)
        self.assertIsNone(self.bridge.client.session_options)

    def test_remote_images_and_multiple_images_rejected(self):
        remote = payload(image=True)
        remote["messages"][1]["content"][1]["image_url"]["url"] = "https://example.invalid/image.png"
        with self.assertRaises(BridgeError):
            normalize_messages(remote)
        multiple = payload(image=True)
        multiple["messages"][1]["content"].append(multiple["messages"][1]["content"][1])
        with self.assertRaises(BridgeError):
            normalize_messages(multiple)

    def test_malformed_input_and_credentials_redacted(self):
        for value in [None, [], {}, {"model": "x", "messages": []}]:
            with self.assertRaises(BridgeError):
                normalize_messages(value)
        self.assertNotIn("gho_example", public_error(RuntimeError("error gho_example")))


class HttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.loop = asyncio.new_event_loop()
        cls.worker = threading.Thread(target=cls.loop.run_forever)
        cls.worker.start()
        cls.bridge = CopilotBridge(client_factory=FakeClient)
        cls.server = GameServer(("127.0.0.1", 0), cls.bridge, cls.loop)
        cls.http = threading.Thread(target=cls.server.serve_forever)
        cls.http.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        asyncio.run_coroutine_threadsafe(cls.bridge.stop(), cls.loop).result(10)
        cls.loop.call_soon_threadsafe(cls.loop.stop)
        cls.http.join()
        cls.worker.join()

    def request(self, method, path, body=None, headers=None):
        client = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=10)
        try:
            client.request(method, path, body, headers or {})
            response = client.getresponse()
            return response.status, response.read(), dict(response.getheaders())
        finally:
            client.close()

    def test_page_bootstraps_only_local_session_token(self):
        status, body, headers = self.request("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn(self.server.token.encode(), body)
        self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
        self.assertNotIn("Access-Control-Allow-Origin", headers)

    def test_origin_host_and_missing_token_denied(self):
        for headers in [{}, {"X-Game-Token": self.server.token, "Origin": "https://example.invalid"}, {"X-Game-Token": self.server.token, "Host": "example.invalid"}]:
            status, _, _ = self.request("GET", "/api/status", headers=headers)
            self.assertEqual(status, 403)

    def test_same_origin_chat_and_status(self):
        headers = {"X-Game-Token": self.server.token, "Content-Type": "application/json", "Origin": self.server.origin}
        status, body, _ = self.request("GET", "/api/status", headers=headers)
        self.assertEqual(status, 200)
        self.assertTrue(json.loads(body)["authenticated"])
        status, body, _ = self.request("POST", "/api/chat", json.dumps(payload()), headers)
        self.assertEqual(status, 200)
        self.assertIn("choices", json.loads(body))

    def test_private_files_and_invalid_json_not_served(self):
        for path in ["/server.py", "/.copilot-runtime/config.json", "/.venv/pyvenv.cfg", "/../server.py", "/.demo-build/build.html"]:
            self.assertEqual(self.request("GET", path)[0], 404)
        headers = {"X-Game-Token": self.server.token, "Content-Type": "application/json"}
        self.assertEqual(self.request("POST", "/api/chat", "{", headers)[0], 400)

    def test_local_demo_media_and_seeking(self):
        video = Path(__file__).with_name("demo.mp4").read_bytes()
        status, body, headers = self.request("GET", "/demo.mp4")
        self.assertEqual((status, body), (200, video))
        self.assertEqual(headers["Content-Type"], "video/mp4")
        self.assertEqual(headers["Accept-Ranges"], "bytes")
        for requested, start, end in [
            ("bytes=0-63", 0, 63),
            ("bytes=-32", len(video) - 32, len(video) - 1),
            (f"bytes={len(video) - 20}-", len(video) - 20, len(video) - 1),
            (f"bytes={len(video) - 4}-{len(video) + 99}", len(video) - 4, len(video) - 1),
        ]:
            with self.subTest(requested=requested):
                status, body, headers = self.request("GET", "/demo.mp4", headers={"Range": requested})
                self.assertEqual((status, body), (206, video[start:end + 1]))
                self.assertEqual(headers["Content-Range"], f"bytes {start}-{end}/{len(video)}")
        status, body, headers = self.request("GET", "/demo-poster.png")
        self.assertEqual(status, 200)
        self.assertEqual(headers["Content-Type"], "image/png")
        self.assertTrue(body.startswith(b"\x89PNG\r\n\x1a\n"))

    def test_invalid_video_ranges_and_foreign_origin(self):
        size = Path(__file__).with_name("demo.mp4").stat().st_size
        for requested in ["bytes=-0", "bytes=-", "bytes=8-2", f"bytes={size}-", "bytes=0-1,4-8", "bytes=" + "9" * 100 + "-"]:
            with self.subTest(requested=requested):
                status, body, headers = self.request("GET", "/demo.mp4", headers={"Range": requested})
                self.assertEqual((status, body), (416, b""))
                self.assertEqual(headers["Content-Range"], f"bytes */{size}")
        self.assertEqual(self.request("GET", "/demo.mp4", headers={"Origin": "https://example.invalid"})[0], 403)


if __name__ == "__main__":
    unittest.main()
