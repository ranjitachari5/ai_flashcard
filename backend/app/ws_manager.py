from collections import defaultdict
from fastapi import WebSocket


class RoomConnectionManager:
    """Tracks active WebSocket connections for hosts and participants per room code."""

    def __init__(self) -> None:
        self._hosts: dict[str, set[WebSocket]] = defaultdict(set)
        self._players: dict[str, dict[int, set[WebSocket]]] = defaultdict(lambda: defaultdict(set))

    async def connect_host(self, code: str, ws: WebSocket) -> None:
        await ws.accept()
        self._hosts[code].add(ws)

    def disconnect_host(self, code: str, ws: WebSocket) -> None:
        self._hosts[code].discard(ws)
        if not self._hosts[code]:
            self._hosts.pop(code, None)

    async def connect_player(self, code: str, participant_id: int, ws: WebSocket) -> None:
        await ws.accept()
        self._players[code][participant_id].add(ws)

    def disconnect_player(self, code: str, participant_id: int, ws: WebSocket) -> int:
        room_players = self._players.get(code)
        if not room_players:
            return 0
        sockets = room_players.get(participant_id)
        if not sockets:
            return 0
        sockets.discard(ws)
        remaining = len(sockets)
        if remaining == 0:
            room_players.pop(participant_id, None)
        if not room_players:
            self._players.pop(code, None)
        return remaining

    async def send_to_hosts(self, code: str, payload: dict) -> None:
        for ws in list(self._hosts.get(code, set())):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect_host(code, ws)

    async def send_to_participant(self, code: str, participant_id: int, payload: dict) -> None:
        sockets = self._players.get(code, {}).get(participant_id, set())
        for ws in list(sockets):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect_player(code, participant_id, ws)

    async def broadcast_to_players(self, code: str, payload: dict) -> None:
        room_players = self._players.get(code, {})
        for pid, sockets in list(room_players.items()):
            for ws in list(sockets):
                try:
                    await ws.send_json(payload)
                except Exception:
                    self.disconnect_player(code, pid, ws)

    async def broadcast_room_refresh(self, code: str, event: str = "room_updated") -> None:
        """Notify all hosts and players in a room to sync their state."""
        payload = {"type": event, "code": code}
        await self.send_to_hosts(code, payload)
        await self.broadcast_to_players(code, payload)


room_ws_manager = RoomConnectionManager()
