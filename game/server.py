"""Loopback-only bridge from the party game to the official Copilot SDK."""

from __future__ import annotations

import argparse
import asyncio
import base64
import binascii
import concurrent.futures
import json
import logging
import re
import secrets
import struct
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from copilot import CopilotClient
from copilot.generated.rpc import PermissionDecisionReject

ROOT = Path(__file__).resolve().parent
MAX_BODY = 2_000_000
PUBLIC_FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/game.js": ("game.js", "text/javascript; charset=utf-8"),
    "/pictures.js": ("pictures.js", "text/javascript; charset=utf-8"),
    "/tests.js": ("tests.js", "text/javascript; charset=utf-8"),
    "/demo.mp4": ("demo.mp4", "video/mp4"),
    "/demo-poster.png": ("demo-poster.png", "image/png"),
}
LOG = logging.getLogger("party-game")


class BridgeError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def public_error(error: Exception) -> str:
    text = re.sub(
        r"\b(?:gh[opusr]_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+|sk-[A-Za-z0-9_-]+)",
        "[redacted]",
        str(error),
    )
    return text[:500] or type(error).__name__


def normalize_messages(payload: object) -> tuple[str, str, str, list[dict]]:
    if not isinstance(payload, dict):
        raise BridgeError("Expected a JSON request object.", 400)
    model = payload.get("model")
    messages = payload.get("messages")
    if not isinstance(model, str) or not re.fullmatch(r"[A-Za-z0-9._:/-]{1,100}", model):
        raise BridgeError("Invalid model name.", 400)
    if not isinstance(messages, list) or not 2 <= len(messages) <= 8:
        raise BridgeError("Expected a system message and a short conversation.", 400)
    first = messages[0]
    if not isinstance(first, dict) or first.get("role") != "system":
        raise BridgeError("The first message must contain the game rules.", 400)
    system = first.get("content")
    if not isinstance(system, str) or not 1 <= len(system) <= 20_000:
        raise BridgeError("Invalid system rules.", 400)
    history, attachments = [], []
    for message in messages[1:]:
        if not isinstance(message, dict) or message.get("role") not in {"user", "assistant"}:
            raise BridgeError("Only user and assistant conversation data are accepted.", 400)
        content = message.get("content")
        if isinstance(content, str):
            text = content
        elif isinstance(content, list):
            chunks = []
            for part in content:
                if not isinstance(part, dict):
                    raise BridgeError("Invalid message part.", 400)
                if part.get("type") == "text" and isinstance(part.get("text"), str):
                    chunks.append(part["text"])
                elif part.get("type") == "image_url":
                    image = part.get("image_url")
                    url = image.get("url") if isinstance(image, dict) else None
                    if not isinstance(url, str) or not url.startswith("data:image/png;base64,"):
                        raise BridgeError("Only inline PNG images are accepted.", 400)
                    encoded = url.split(",", 1)[1]
                    try:
                        data = base64.b64decode(encoded, validate=True)
                    except (ValueError, binascii.Error) as error:
                        raise BridgeError("Invalid PNG encoding.", 400) from error
                    if not 24 <= len(data) <= 1_000_000 or data[:8] != b"\x89PNG\r\n\x1a\n":
                        raise BridgeError("Invalid or oversized PNG.", 400)
                    width, height = struct.unpack(">II", data[16:24])
                    if not 1 <= width <= 4096 or not 1 <= height <= 4096:
                        raise BridgeError("PNG dimensions exceed the game limit.", 400)
                    attachments.append({
                        "type": "blob",
                        "data": encoded,
                        "mimeType": "image/png",
                        "displayName": "game-image.png",
                    })
                else:
                    raise BridgeError("Unsupported message part.", 400)
            text = "\n".join(chunks)
        else:
            raise BridgeError("Invalid message content.", 400)
        if len(text) > 160_000:
            raise BridgeError("Message is too long.", 400)
        history.append({"role": message["role"], "content": text})
    if len(attachments) > 1:
        raise BridgeError("Send one combined reference/candidate image.", 400)
    return model, system, json.dumps({"conversation_data": history}), attachments


def deny_permission(_request, _invocation):
    return PermissionDecisionReject(feedback="This game does not permit tools or computer access.")


class CopilotBridge:
    def __init__(self, client_factory=CopilotClient):
        self.client_factory = client_factory
        self.client = None
        self.lock = asyncio.Lock()
        self.models = {}

    async def ensure_client(self):
        if self.client is None:
            client = self.client_factory(
                mode="empty",
                base_directory=str(ROOT / ".copilot-runtime"),
                working_directory=str(ROOT),
                use_logged_in_user=True,
                log_level="error",
            )
            try:
                await asyncio.wait_for(client.start(), 60)
            except BaseException:
                await client.stop()
                raise
            self.client = client
        return self.client

    async def status(self):
        async with self.lock:
            client = await self.ensure_client()
            auth = await asyncio.wait_for(client.get_auth_status(), 30)
            if not auth.isAuthenticated:
                return {"authenticated": False, "models": [], "message": "Run copilot login in a terminal, sign in with your GitHub account, then check again."}
            models = await asyncio.wait_for(client.list_models(), 45)
            self.models = {}
            for model in models:
                policy = getattr(model.policy, "state", None)
                if getattr(policy, "value", policy) == "disabled":
                    continue
                self.models[model.id] = model
            return {
                "authenticated": True,
                "login": auth.login,
                "models": [
                    {"id": m.id, "name": m.name, "vision": m.capabilities.supports.vision}
                    for m in self.models.values()
                ],
                "message": "Using your Copilot sign-in. Usage counts toward your Copilot allowance.",
            }

    async def chat(self, payload):
        model_id, system, prompt, attachments = normalize_messages(payload)
        if not self.models:
            status = await self.status()
            if not status["authenticated"]:
                raise BridgeError(status["message"], 401)
        async with self.lock:
            model = self.models.get(model_id)
            if model is None:
                raise BridgeError("That model is unavailable for this Copilot account. Check the connection and select an available model.", 400)
            if attachments and not model.capabilities.supports.vision:
                raise BridgeError("The selected judge model does not support image inputs.", 400)
            options = {
                "model": model_id,
                "available_tools": [],
                "on_permission_request": deny_permission,
                "system_message": {"mode": "replace", "content": system},
                "skip_custom_instructions": True,
                "enable_config_discovery": False,
                "enable_session_store": False,
                "enable_skills": False,
                "mcp_servers": {},
                "custom_agents": [],
                "streaming": False,
            }
            if "low" in (model.supported_reasoning_efforts or []):
                options["reasoning_effort"] = "low"
            client = await self.ensure_client()
            session = await client.create_session(**options)
            try:
                response = await session.send_and_wait(prompt, attachments=attachments or None, timeout=180)
                content = response.data.content if response is not None else None
                if not isinstance(content, str) or not content.strip():
                    raise BridgeError("Copilot returned no response text.")
                return {"choices": [{"message": {"content": content}}]}
            finally:
                await session.disconnect()

    async def stop(self):
        if self.client is not None:
            await self.client.stop()
            self.client = None


class GameServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, address, bridge, loop):
        super().__init__(address, GameHandler)
        self.bridge = bridge
        self.loop = loop
        self.token = secrets.token_urlsafe(32)
        self.origin = f"http://127.0.0.1:{self.server_port}"

    def run_async(self, awaitable):
        future = asyncio.run_coroutine_threadsafe(awaitable, self.loop)
        try:
            return future.result(timeout=240)
        except concurrent.futures.TimeoutError as error:
            future.cancel()
            raise BridgeError("Copilot request timed out. No team attempt has been used.", 504) from error


class GameHandler(BaseHTTPRequestHandler):
    server: GameServer

    def log_message(self, _format, *_args):
        return

    def send_content(self, status, content, mime="application/json; charset=utf-8", headers=None):
        if not isinstance(content, bytes):
            content = json.dumps(content).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        self.end_headers()
        self.wfile.write(content)

    def allowed(self, api=False):
        if self.headers.get("Host") != urlsplit(self.server.origin).netloc:
            self.send_content(403, {"error": {"message": "Unexpected host."}})
            return False
        origin = self.headers.get("Origin")
        if (origin is not None and origin != self.server.origin) or self.headers.get("Sec-Fetch-Site") == "cross-site":
            self.send_content(403, {"error": {"message": "Cross-origin requests are not allowed."}})
            return False
        if api and not secrets.compare_digest(self.headers.get("X-Game-Token", ""), self.server.token):
            self.send_content(403, {"error": {"message": "Reload the game page to reconnect to this local server."}})
            return False
        return True

    def do_GET(self):
        path = urlsplit(self.path).path
        if not self.allowed(api=path.startswith("/api/")):
            return
        if path == "/api/status":
            self.handle_api(self.server.bridge.status())
        elif path in PUBLIC_FILES:
            filename, mime = PUBLIC_FILES[path]
            content = (ROOT / filename).read_bytes()
            if filename == "index.html":
                content = content.replace(b"<!-- BRIDGE_BOOTSTRAP -->", f'<meta name="game-token" content="{self.server.token}">'.encode())
            if mime == "video/mp4":
                self.send_video(content, mime)
                return
            self.send_content(200, content, mime)
        else:
            self.send_content(404, {"error": {"message": "Not found."}})

    def send_video(self, content, mime):
        size = len(content)
        headers = {"Accept-Ranges": "bytes"}
        requested = self.headers.get("Range")
        if requested is None:
            self.send_content(200, content, mime, headers)
            return
        match = re.fullmatch(r"bytes=(\d{0,20})-(\d{0,20})", requested)
        if match and any(match.groups()):
            first, last = match.groups()
            start = int(first) if first else max(0, size - int(last))
            end = min(int(last), size - 1) if first and last else size - 1
            if 0 <= start <= end < size and (first or int(last) > 0):
                headers["Content-Range"] = f"bytes {start}-{end}/{size}"
                self.send_content(206, content[start:end + 1], mime, headers)
                return
        headers["Content-Range"] = f"bytes */{size}"
        self.send_content(416, b"", mime, headers)

    def do_POST(self):
        if not self.allowed(api=True):
            return
        if self.path != "/api/chat":
            self.send_content(404, {"error": {"message": "Not found."}})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_BODY:
                raise BridgeError("Request body must be under 2 MB.", 413)
            if self.headers.get_content_type() != "application/json":
                raise BridgeError("Expected application/json.", 415)
            self.connection.settimeout(15)
            body = json.loads(self.rfile.read(length))
            normalize_messages(body)
        except (ValueError, UnicodeDecodeError, TimeoutError) as error:
            self.send_content(400, {"error": {"message": "Invalid JSON request."}})
            LOG.warning("Rejected invalid request: %s", type(error).__name__)
            return
        except BridgeError as error:
            self.send_content(error.status, {"error": {"message": str(error)}})
            return
        self.handle_api(self.server.bridge.chat(body))

    def handle_api(self, awaitable):
        try:
            result = self.server.run_async(awaitable)
            self.send_content(200, result)
        except (BrokenPipeError, ConnectionResetError):
            LOG.info("Browser disconnected from a request.")
        except Exception as error:
            message = public_error(error)
            LOG.error("Copilot request failed: %s", message)
            self.send_content(error.status if isinstance(error, BridgeError) else 502, {"error": {"message": message}})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--open", action="store_true", help="Open the game in your default browser.")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    loop = asyncio.new_event_loop()
    thread = threading.Thread(target=loop.run_forever, daemon=True)
    thread.start()
    bridge = CopilotBridge()
    try:
        server = GameServer(("127.0.0.1", args.port), bridge, loop)
    except OSError as error:
        loop.call_soon_threadsafe(loop.stop)
        raise SystemExit(f"Could not start the local game: {error}. Choose another --port.") from error
    print(f"Technically Correct: {server.origin}", flush=True)
    print("Uses your Copilot sign-in; keep this window open. Press Ctrl+C to stop.", flush=True)
    if args.open:
        webbrowser.open(server.origin)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping the game.", flush=True)
    finally:
        server.server_close()
        asyncio.run_coroutine_threadsafe(bridge.stop(), loop).result(timeout=30)
        loop.call_soon_threadsafe(loop.stop)
        thread.join(timeout=5)


if __name__ == "__main__":
    main()
