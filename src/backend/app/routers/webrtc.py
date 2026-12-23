import asyncio
import json
import uuid
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.db.redis_client import get_redis

router = APIRouter(tags=["WebRTC Signaling"])


@router.get("/api/webrtc/ice-servers")
async def get_ice_servers():
    """Return STUN/ICE server configuration for RTCPeerConnection."""
    return {
        "iceServers": [
            {"urls": "stun:stun.l.google.com:19302"},
            {"urls": "stun:stun1.l.google.com:19302"},
        ]
    }


@router.websocket("/ws/webrtc/{session_id}")
async def webrtc_signaling(websocket: WebSocket, session_id: str):
    """Cross-worker WebRTC signaling relayed via Redis Pub/Sub."""
    await websocket.accept()
    peer_id = uuid.uuid4().hex
    channel = f"webrtc:room:{session_id}"
    redis = get_redis()
    pubsub = redis.pubsub()
    await pubsub.subscribe(channel)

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
            await redis.publish(
                channel,
                json.dumps({"sender_id": peer_id, "payload": raw}),
            )
    except WebSocketDisconnect:
        pass
    finally:
        listener_task.cancel()
        try:
            await redis.publish(
                channel,
                json.dumps({"sender_id": peer_id, "payload": json.dumps({"type": "peer-left"})}),
            )
        except Exception:
            pass
        await pubsub.unsubscribe(channel)
        await pubsub.aclose()
