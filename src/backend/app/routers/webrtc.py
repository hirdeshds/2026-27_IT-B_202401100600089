import asyncio
import json
import logging
import uuid
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.security import verify_user_from_token
from app.db.mongo import get_db
from app.db.redis_client import get_redis

logger = logging.getLogger("interviewai.webrtc")
router = APIRouter(tags=["WebRTC Signaling"])

AUTH_TIMEOUT_SECONDS = 5.0
MAX_MESSAGE_BYTES = 64 * 1024  # 64 KB
MAX_PEERS_PER_ROOM = 4
ROOM_PEERS_TTL_SECONDS = 7200
ALLOWED_MESSAGE_TYPES = {"offer", "answer", "ice-candidate", "peer-state", "ping"}


@router.get("/api/webrtc/ice-servers")
async def get_ice_servers():
    """Return STUN/ICE server configuration for RTCPeerConnection."""
    return {
        "iceServers": [
            {"urls": "stun:stun.l.google.com:19302"},
            {"urls": "stun:stun1.l.google.com:19302"},
        ]
    }


async def _authenticate_websocket(websocket: WebSocket) -> dict | None:
    """Authenticate via Authorization header or first-message auth handshake within 5s."""
    auth_header = websocket.headers.get("authorization", "")
    if auth_header.lower().startswith("bearer "):
        token = auth_header.split(" ", 1)[1].strip()
        if token:
            try:
                return await verify_user_from_token(token)
            except Exception:
                return None

    try:
        raw = await asyncio.wait_for(websocket.receive_text(), timeout=AUTH_TIMEOUT_SECONDS)
    except (asyncio.TimeoutError, WebSocketDisconnect, Exception):
        return None

    if len(raw.encode("utf-8")) > MAX_MESSAGE_BYTES:
        return None

    try:
        msg = json.loads(raw)
    except json.JSONDecodeError:
        return None

    if not isinstance(msg, dict) or msg.get("type") != "auth":
        return None

    token = str(msg.get("token") or "").strip()
    if not token:
        return None

    try:
        return await verify_user_from_token(token)
    except Exception:
        return None


async def _verify_session_ownership(session_id: str, user_id: str) -> bool:
    try:
        oid = ObjectId(session_id)
    except InvalidId:
        return False

    db = get_db()
    session = await db.interviews.find_one(
        {"_id": oid, "user_id": user_id},
        {"_id": 1},
    )
    return session is not None


@router.websocket("/ws/webrtc/{session_id}")
async def webrtc_signaling(websocket: WebSocket, session_id: str):
    """Authenticated, size-bounded cross-worker WebRTC signaling via Redis Pub/Sub."""
    await websocket.accept()

    user = await _authenticate_websocket(websocket)
    if not user:
        await websocket.close(code=4401, reason="Authentication required")
        return

    if not await _verify_session_ownership(session_id, user["id"]):
        await websocket.close(code=4403, reason="Interview session access denied")
        return

    peer_id = uuid.uuid4().hex
    channel = f"webrtc:room:{session_id}"
    peers_key = f"webrtc:room_peers:{session_id}"
    redis = get_redis()

    try:
        await redis.sadd(peers_key, peer_id)
        await redis.expire(peers_key, ROOM_PEERS_TTL_SECONDS)
        peer_count = await redis.scard(peers_key)
        if peer_count > MAX_PEERS_PER_ROOM:
            await redis.srem(peers_key, peer_id)
            await websocket.close(code=4429, reason="Room connection limit reached")
            return
    except Exception as exc:
        logger.error("Redis room registration failed session=%s err=%s", session_id, exc)
        await websocket.close(code=1011, reason="Signaling unavailable")
        return

    pubsub = redis.pubsub()
    await pubsub.subscribe(channel)
    await websocket.send_text(json.dumps({"type": "auth-ok"}))

    async def _forward_from_redis():
        try:
            async for message in pubsub.listen():
                if message.get("type") != "message":
                    continue
                envelope = json.loads(message["data"])
                if envelope.get("sender_id") == peer_id:
                    continue
                await websocket.send_text(envelope["payload"])
        except Exception:
            pass

    listener_task = asyncio.create_task(_forward_from_redis())

    try:
        await redis.publish(
            channel,
            json.dumps({"sender_id": peer_id, "payload": json.dumps({"type": "peer-joined"})}),
        )
        while True:
            raw = await websocket.receive_text()
            if len(raw.encode("utf-8")) > MAX_MESSAGE_BYTES:
                await websocket.close(code=1009, reason="Message too large")
                break

            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                continue

            if not isinstance(msg, dict):
                continue

            msg_type = msg.get("type")
            if msg_type == "ping":
                await websocket.send_text(json.dumps({"type": "pong"}))
                continue

            if msg_type not in ALLOWED_MESSAGE_TYPES:
                continue

            await redis.publish(
                channel,
                json.dumps({"sender_id": peer_id, "payload": json.dumps(msg)}),
            )
    except WebSocketDisconnect:
        pass
    finally:
        listener_task.cancel()
        try:
            await redis.srem(peers_key, peer_id)
            remaining = await redis.scard(peers_key)
            if remaining == 0:
                await redis.delete(peers_key)
            await redis.publish(
                channel,
                json.dumps({"sender_id": peer_id, "payload": json.dumps({"type": "peer-left"})}),
            )
        except Exception:
            pass
        await pubsub.unsubscribe(channel)
        await pubsub.aclose()
