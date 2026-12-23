from collections import defaultdict
import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter(tags=["WebRTC Signaling"])

# In-memory active WebSocket peers per interview session_id
_rooms: dict[str, set[WebSocket]] = defaultdict(set)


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
    """Relay WebRTC SDP offers, answers, and ICE candidates within a session room."""
    await websocket.accept()
    _rooms[session_id].add(websocket)

    try:
        # Notify existing peers that a new peer joined
        for peer in list(_rooms[session_id]):
            if peer is not websocket:
                await peer.send_text(json.dumps({"type": "peer-joined"}))

        while True:
            raw = await websocket.receive_text()
            for peer in list(_rooms[session_id]):
                if peer is not websocket:
                    await peer.send_text(raw)
    except WebSocketDisconnect:
        pass
    finally:
        _rooms[session_id].discard(websocket)
        if not _rooms[session_id]:
            _rooms.pop(session_id, None)
        else:
            for peer in list(_rooms[session_id]):
                try:
                    await peer.send_text(json.dumps({"type": "peer-left"}))
                except Exception:
                    pass
