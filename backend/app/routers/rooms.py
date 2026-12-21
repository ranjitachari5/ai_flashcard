import json
import random
import secrets
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import verify_access_token
from app.db import SessionLocal, get_db
from app.dependencies import get_current_user
from app.rate_limit import rate_limit
from app.routers.quiz import generate_question_variants, generate_quiz_from_ai
from app.ws_manager import room_ws_manager

router = APIRouter(prefix="/rooms", tags=["Quiz Rooms"])

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
POINTS_PER_CORRECT = 100


def _generate_room_code(db: Session, length: int = 6) -> str:
    for _ in range(10):
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(length))
        exists = db.query(models.QuizRoom.id).filter(models.QuizRoom.code == code).first()
        if not exists:
            return code
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(8))


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _compute_remaining_seconds(room: models.QuizRoom) -> int:
    if room.status == "finished":
        return 0
    if room.is_paused and room.paused_remaining_seconds is not None:
        return max(0, room.paused_remaining_seconds)
    if room.status != "active" or not room.question_started_at:
        return room.time_limit_seconds
    started = _ensure_utc(room.question_started_at)
    elapsed = (datetime.now(timezone.utc) - started).total_seconds()
    return max(0, int(room.time_limit_seconds - elapsed))


def _sync_room_timer(db: Session, room: models.QuizRoom) -> None:
    """Auto-finish the quiz room when the overall timer expires (unless paused)."""
    if room.status == "active" and not room.is_paused and _compute_remaining_seconds(room) <= 0:
        room.status = "finished"
        db.commit()
        db.refresh(room)


def _get_room_settings(db: Session, room: models.QuizRoom) -> models.QuizRoomSettings:
    if room.settings:
        return room.settings
    settings = models.QuizRoomSettings(room_id=room.id)
    db.add(settings)
    db.commit()
    db.refresh(settings)
    return settings


def _build_participant_questions(room: models.QuizRoom, settings: models.QuizRoomSettings) -> list[dict]:
    """Build an individualized, randomized question and option set for a participant."""
    base_questions = json.loads(room.questions_json)
    variant_pool = json.loads(room.variant_pool_json) if room.variant_pool_json else None

    selected: list[dict] = []
    for idx, base_q in enumerate(base_questions):
        chosen = base_q
        if settings.enable_question_variants and variant_pool and idx < len(variant_pool):
            candidates = variant_pool[idx]
            if candidates:
                chosen = random.choice(candidates)
        selected.append(
            {
                "base_index": idx,
                "question": chosen["question"],
                "options": list(chosen["options"]),
                "correct_index": chosen["correct_index"],
                "explanation": chosen["explanation"],
            }
        )

    if settings.randomize_questions:
        random.shuffle(selected)

    if settings.randomize_options:
        for q in selected:
            paired = [(opt, i == q["correct_index"]) for i, opt in enumerate(q["options"])]
            random.shuffle(paired)
            q["options"] = [opt for opt, _ in paired]
            q["correct_index"] = next(i for i, (_, is_corr) in enumerate(paired) if is_corr)

    return selected


def _get_participant_questions(room: models.QuizRoom, participant: models.QuizParticipant | None) -> list[dict]:
    if participant and participant.assigned_questions_json:
        return json.loads(participant.assigned_questions_json)
    return json.loads(room.questions_json)


def _build_leaderboard(db: Session, room: models.QuizRoom, mask_scores: bool) -> list[schemas.LeaderboardEntry]:
    participants = (
        db.query(models.QuizParticipant)
        .filter(
            models.QuizParticipant.room_id == room.id,
            models.QuizParticipant.is_removed.is_(False),
        )
        .order_by(
            models.QuizParticipant.score.desc(),
            models.QuizParticipant.correct_count.desc(),
            models.QuizParticipant.total_time_ms.asc(),
            models.QuizParticipant.joined_at.asc(),
        )
        .all()
    )
    return [
        schemas.LeaderboardEntry(
            rank=idx + 1,
            participant_id=p.id,
            name=p.name,
            score=0 if mask_scores else p.score,
            correct_count=0 if mask_scores else p.correct_count,
            total_time_ms=0 if mask_scores else p.total_time_ms,
        )
        for idx, p in enumerate(participants)
    ]


def _get_room_by_code(db: Session, code: str) -> models.QuizRoom:
    room = db.query(models.QuizRoom).filter(models.QuizRoom.code == code.strip().upper()).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz room not found")
    return room


def _get_host_room(db: Session, code: str, user: models.User) -> models.QuizRoom:
    room = _get_room_by_code(db, code)
    if room.host_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to manage this room")
    return room


def _room_summary(db: Session, room: models.QuizRoom) -> schemas.RoomSummary:
    _sync_room_timer(db, room)
    questions = json.loads(room.questions_json)
    participant_count = (
        db.query(models.QuizParticipant)
        .filter(
            models.QuizParticipant.room_id == room.id,
            models.QuizParticipant.is_removed.is_(False),
        )
        .count()
    )
    return schemas.RoomSummary(
        id=room.id,
        code=room.code,
        title=room.title,
        difficulty=room.difficulty,
        time_limit_seconds=room.time_limit_seconds,
        status=room.status,
        is_locked=room.is_locked,
        is_paused=room.is_paused,
        current_question_index=room.current_question_index,
        total_questions=len(questions),
        participant_count=participant_count,
        created_at=room.created_at,
    )


def _log_activity(
    db: Session,
    room: models.QuizRoom,
    participant: models.QuizParticipant,
    settings: models.QuizRoomSettings,
    event_type: str,
    event_duration_ms: int | None = None,
    metadata: dict | None = None,
) -> tuple[models.ParticipantActivityEvent, bool]:
    """Record an activity event and update participant integrity counters server-side."""
    alert_triggered = False

    if event_type == "fullscreen_exit":
        participant.fullscreen_exit_count += 1
        participant.warning_count += 1
        alert_triggered = True
    elif event_type == "tab_hidden":
        participant.tab_switch_count += 1
        participant.warning_count += 1
        alert_triggered = True
    elif event_type == "focus_lost":
        participant.focus_loss_count += 1
        participant.warning_count += 1
        alert_triggered = True
    elif event_type == "copy_attempt":
        participant.warning_count += 1
        alert_triggered = True
    elif event_type in ("tab_visible", "focus_restored") and event_duration_ms:
        participant.outside_time_ms += event_duration_ms

    event = models.ParticipantActivityEvent(
        room_id=room.id,
        participant_id=participant.id,
        event_type=event_type,
        event_duration_ms=event_duration_ms,
        metadata_json=json.dumps(metadata) if metadata else None,
    )
    db.add(event)

    if alert_triggered and participant.warning_count >= settings.warning_threshold:
        db.add(
            models.ParticipantActivityEvent(
                room_id=room.id,
                participant_id=participant.id,
                event_type="warning_issued",
                metadata_json=json.dumps({"warning_count": participant.warning_count}),
            )
        )

    db.commit()
    db.refresh(event)
    db.refresh(participant)
    return event, alert_triggered


def _participant_status_label(
    participant: models.QuizParticipant,
    locked_count: int,
    total_questions: int,
    warning_threshold: int,
) -> str:
    if participant.is_removed:
        return "Removed"
    if not participant.is_connected:
        return "Disconnected"
    if participant.warning_count >= warning_threshold:
        return "Requires host review"
    if participant.warning_count > 0:
        return "Warning issued"
    if total_questions > 0 and locked_count >= total_questions:
        return "Answered"
    if locked_count > 0:
        return "Active"
    return "Waiting"


def _recompute_participant_score(db: Session, participant: models.QuizParticipant) -> None:
    locked_answers = (
        db.query(models.QuizAnswer)
        .filter(
            models.QuizAnswer.participant_id == participant.id,
            models.QuizAnswer.is_locked.is_(True),
        )
        .all()
    )
    participant.correct_count = sum(1 for a in locked_answers if a.is_correct)
    participant.score = participant.correct_count * POINTS_PER_CORRECT
    participant.total_time_ms = max((a.response_time_ms for a in locked_answers), default=0)


@router.get("", response_model=list[schemas.RoomSummary])
def list_host_rooms(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """List all quiz rooms created by the current host."""
    rooms = (
        db.query(models.QuizRoom)
        .filter(models.QuizRoom.host_id == current_user.id)
        .order_by(models.QuizRoom.created_at.desc())
        .all()
    )
    return [_room_summary(db, room) for room in rooms]


@router.post(
    "",
    response_model=schemas.RoomSummary,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("ai_create_room", max_requests=10, window_seconds=60))],
)
def create_room(
    request_data: schemas.CreateRoomRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Generate quiz questions from source text/PDF and create a shareable quiz room."""
    quiz_data = generate_quiz_from_ai(
        text=request_data.text,
        count=request_data.count,
        difficulty=request_data.difficulty,
    )
    questions = quiz_data.get("questions", [])
    if not questions:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="No questions were generated")

    variant_pool_json = None
    if request_data.settings.enable_question_variants:
        variant_pool = generate_question_variants(questions, difficulty=request_data.difficulty, variants_per_question=2)
        variant_pool_json = json.dumps(variant_pool)

    room = models.QuizRoom(
        code=_generate_room_code(db),
        host_id=current_user.id,
        title=request_data.title.strip(),
        difficulty=request_data.difficulty,
        time_limit_seconds=request_data.time_limit_seconds,
        status="waiting",
        current_question_index=0,
        questions_json=json.dumps(questions),
        variant_pool_json=variant_pool_json,
    )
    db.add(room)
    db.flush()

    settings = models.QuizRoomSettings(
        room_id=room.id,
        **request_data.settings.model_dump(),
    )
    db.add(settings)
    db.commit()
    db.refresh(room)
    return _room_summary(db, room)


@router.delete("/{code}", status_code=status.HTTP_204_NO_CONTENT)
def delete_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    db.delete(room)
    db.commit()
    return None


@router.get("/{code}/host", response_model=schemas.RoomHostResponse)
def get_host_room_state(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    _sync_room_timer(db, room)
    settings = _get_room_settings(db, room)
    questions = json.loads(room.questions_json)
    total_questions = len(questions)
    leaderboard = _build_leaderboard(db, room, mask_scores=(room.status != "finished"))

    all_participants = (
        db.query(models.QuizParticipant)
        .filter(models.QuizParticipant.room_id == room.id)
        .order_by(models.QuizParticipant.joined_at.asc())
        .all()
    )

    locked_counts: dict[int, int] = {}
    all_answers = (
        db.query(models.QuizAnswer)
        .filter(models.QuizAnswer.room_id == room.id)
        .all()
    )
    for ans in all_answers:
        if ans.is_locked:
            locked_counts[ans.participant_id] = locked_counts.get(ans.participant_id, 0) + 1

    participant_monitors = [
        schemas.ParticipantMonitorEntry(
            participant_id=p.id,
            name=p.name,
            is_connected=p.is_connected,
            is_removed=p.is_removed,
            score=0 if room.status != "finished" else p.score,
            correct_count=0 if room.status != "finished" else p.correct_count,
            locked_count=locked_counts.get(p.id, 0),
            total_questions=total_questions,
            fullscreen_exit_count=p.fullscreen_exit_count,
            tab_switch_count=p.tab_switch_count,
            focus_loss_count=p.focus_loss_count,
            outside_time_ms=p.outside_time_ms,
            disconnection_count=p.disconnection_count,
            reconnection_count=p.reconnection_count,
            warning_count=p.warning_count,
            status_label=_participant_status_label(
                p,
                locked_counts.get(p.id, 0),
                total_questions,
                settings.warning_threshold,
            ),
        )
        for p in all_participants
    ]

    p_map = {p.id: p for p in all_participants}
    recent_events = (
        db.query(models.ParticipantActivityEvent)
        .filter(
            models.ParticipantActivityEvent.room_id == room.id,
            models.ParticipantActivityEvent.event_type.in_(
                ["fullscreen_exit", "tab_hidden", "focus_lost", "copy_attempt", "ws_disconnect", "warning_issued"]
            ),
        )
        .order_by(models.ParticipantActivityEvent.event_timestamp.desc())
        .limit(20)
        .all()
    )
    recent_alerts = [
        schemas.HostAlertOut(
            id=ev.id,
            participant_id=ev.participant_id,
            participant_name=p_map[ev.participant_id].name if ev.participant_id in p_map else "Unknown",
            event_type=ev.event_type,
            event_timestamp=ev.event_timestamp,
            warning_count=p_map[ev.participant_id].warning_count if ev.participant_id in p_map else 0,
        )
        for ev in recent_events
    ]

    return schemas.RoomHostResponse(
        code=room.code,
        title=room.title,
        difficulty=room.difficulty,
        status=room.status,
        is_locked=room.is_locked,
        is_paused=room.is_paused,
        time_limit_seconds=room.time_limit_seconds,
        total_questions=total_questions,
        remaining_seconds=_compute_remaining_seconds(room),
        participant_count=len(leaderboard),
        total_answers_submitted=len(all_answers),
        total_answers_locked=sum(1 for a in all_answers if a.is_locked),
        settings=schemas.RoomSettingsSchema.model_validate(settings),
        participants=participant_monitors,
        recent_alerts=recent_alerts,
        leaderboard=leaderboard,
    )


@router.put("/{code}/settings", response_model=schemas.RoomHostResponse)
async def update_room_settings(
    code: str,
    request_data: schemas.RoomSettingsSchema,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    settings = _get_room_settings(db, room)

    if request_data.enable_question_variants and not room.variant_pool_json and room.status == "waiting":
        questions = json.loads(room.questions_json)
        variant_pool = generate_question_variants(questions, difficulty=room.difficulty, variants_per_question=2)
        room.variant_pool_json = json.dumps(variant_pool)

    for field, val in request_data.model_dump().items():
        setattr(settings, field, val)

    db.commit()
    db.refresh(room)
    await room_ws_manager.broadcast_room_refresh(room.code, "settings_updated")
    return get_host_room_state(code, db, current_user)


@router.post("/{code}/start", response_model=schemas.RoomHostResponse)
async def start_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    if room.status == "finished":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz room has already finished")
    room.status = "active"
    room.is_paused = False
    room.paused_remaining_seconds = None
    room.current_question_index = 0
    room.question_started_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(room)
    await room_ws_manager.broadcast_room_refresh(room.code, "quiz_started")
    return get_host_room_state(code, db, current_user)


@router.post("/{code}/pause", response_model=schemas.RoomHostResponse)
async def pause_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    if room.status != "active" or room.is_paused:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Room cannot be paused in its current state")
    room.paused_remaining_seconds = _compute_remaining_seconds(room)
    room.is_paused = True
    db.commit()
    db.refresh(room)
    await room_ws_manager.broadcast_room_refresh(room.code, "room_paused")
    return get_host_room_state(code, db, current_user)


@router.post("/{code}/resume", response_model=schemas.RoomHostResponse)
async def resume_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    if room.status != "active" or not room.is_paused:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Room is not paused")
    remaining = room.paused_remaining_seconds if room.paused_remaining_seconds is not None else room.time_limit_seconds
    elapsed = max(0, room.time_limit_seconds - remaining)
    room.question_started_at = datetime.fromtimestamp(
        datetime.now(timezone.utc).timestamp() - elapsed, tz=timezone.utc
    )
    room.is_paused = False
    room.paused_remaining_seconds = None
    db.commit()
    db.refresh(room)
    await room_ws_manager.broadcast_room_refresh(room.code, "room_resumed")
    return get_host_room_state(code, db, current_user)


@router.post("/{code}/lock", response_model=schemas.RoomHostResponse)
async def lock_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    room.is_locked = True
    db.commit()
    db.refresh(room)
    await room_ws_manager.broadcast_room_refresh(room.code, "room_locked")
    return get_host_room_state(code, db, current_user)


@router.post("/{code}/unlock", response_model=schemas.RoomHostResponse)
async def unlock_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    room.is_locked = False
    db.commit()
    db.refresh(room)
    await room_ws_manager.broadcast_room_refresh(room.code, "room_unlocked")
    return get_host_room_state(code, db, current_user)


@router.post("/{code}/finish", response_model=schemas.RoomHostResponse)
async def finish_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    room.status = "finished"
    room.is_paused = False
    room.paused_remaining_seconds = 0
    db.commit()
    db.refresh(room)
    await room_ws_manager.broadcast_room_refresh(room.code, "quiz_finished")
    return get_host_room_state(code, db, current_user)


@router.post("/{code}/participants/{participant_id}/remove", response_model=schemas.RoomHostResponse)
async def remove_participant(
    code: str,
    participant_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    participant = (
        db.query(models.QuizParticipant)
        .filter(
            models.QuizParticipant.id == participant_id,
            models.QuizParticipant.room_id == room.id,
        )
        .first()
    )
    if not participant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Participant not found")

    participant.is_removed = True
    participant.is_connected = False
    db.add(
        models.ParticipantActivityEvent(
            room_id=room.id,
            participant_id=participant.id,
            event_type="removed_by_host",
        )
    )
    db.commit()

    await room_ws_manager.send_to_participant(
        room.code,
        participant.id,
        {"type": "removed_by_host", "code": room.code},
    )
    await room_ws_manager.broadcast_room_refresh(room.code, "participant_removed")
    return get_host_room_state(code, db, current_user)


@router.get("/{code}/participants/{participant_id}/activity", response_model=list[schemas.ActivityEventOut])
def get_participant_activity(
    code: str,
    participant_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    events = (
        db.query(models.ParticipantActivityEvent)
        .filter(
            models.ParticipantActivityEvent.room_id == room.id,
            models.ParticipantActivityEvent.participant_id == participant_id,
        )
        .order_by(models.ParticipantActivityEvent.event_timestamp.asc())
        .all()
    )
    return events


@router.post(
    "/{code}/join",
    response_model=schemas.JoinRoomResponse,
    dependencies=[Depends(rate_limit("room_join", max_requests=20, window_seconds=60))],
)
async def join_room(
    code: str,
    request_data: schemas.JoinRoomRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_room_by_code(db, code)
    _sync_room_timer(db, room)
    if room.status == "finished":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This quiz has already ended")

    # Prevent duplicate sessions for the same authenticated user
    existing = (
        db.query(models.QuizParticipant)
        .filter(
            models.QuizParticipant.room_id == room.id,
            models.QuizParticipant.user_id == current_user.id,
        )
        .first()
    )
    if existing:
        if existing.is_removed:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You were removed from this room by the host")
        return schemas.JoinRoomResponse(
            participant_id=existing.id,
            name=existing.name,
            player_token=existing.player_token,
            room_code=room.code,
        )

    if room.is_locked:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This room is locked and not accepting new participants")

    settings = _get_room_settings(db, room)
    assigned_questions = _build_participant_questions(room, settings)

    player_token = secrets.token_urlsafe(24)
    participant = models.QuizParticipant(
        room_id=room.id,
        user_id=current_user.id,
        name=request_data.name.strip(),
        player_token=player_token,
        assigned_questions_json=json.dumps(assigned_questions),
    )
    db.add(participant)
    db.commit()
    db.refresh(participant)

    await room_ws_manager.broadcast_room_refresh(room.code, "participant_joined")
    return schemas.JoinRoomResponse(
        participant_id=participant.id,
        name=participant.name,
        player_token=participant.player_token,
        room_code=room.code,
    )


@router.get("/{code}/state", response_model=schemas.RoomStateResponse)
def get_room_state(
    code: str,
    player_token: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_room_by_code(db, code)
    _sync_room_timer(db, room)
    settings = _get_room_settings(db, room)
    leaderboard = _build_leaderboard(db, room, mask_scores=(room.status != "finished"))

    participant = None
    if player_token:
        participant = (
            db.query(models.QuizParticipant)
            .filter(
                models.QuizParticipant.room_id == room.id,
                models.QuizParticipant.player_token == player_token,
            )
            .first()
        )
    if not participant:
        participant = (
            db.query(models.QuizParticipant)
            .filter(
                models.QuizParticipant.room_id == room.id,
                models.QuizParticipant.user_id == current_user.id,
            )
            .first()
        )

    questions = _get_participant_questions(room, participant)

    if participant and participant.is_removed:
        return schemas.RoomStateResponse(
            code=room.code,
            title=room.title,
            difficulty=room.difficulty,
            status=room.status,
            is_locked=room.is_locked,
            is_paused=room.is_paused,
            is_removed=True,
            time_limit_seconds=room.time_limit_seconds,
            total_questions=len(questions),
            remaining_seconds=_compute_remaining_seconds(room),
            participant_count=len(leaderboard),
            settings=schemas.RoomSettingsSchema.model_validate(settings),
            leaderboard=leaderboard,
        )

    my_answers: dict[int, int] = {}
    locked_answers: dict[int, schemas.LockedAnswerInfo] = {}

    if participant:
        rows = (
            db.query(models.QuizAnswer)
            .filter(models.QuizAnswer.participant_id == participant.id)
            .all()
        )
        for row in rows:
            my_answers[row.question_index] = row.selected_index
            if row.is_locked:
                reveal_now = (
                    room.status == "finished" or settings.answer_reveal_mode == "after_confirm"
                )
                q = questions[row.question_index] if row.question_index < len(questions) else None
                locked_answers[row.question_index] = schemas.LockedAnswerInfo(
                    selected_index=row.selected_index,
                    confirmed_at=row.confirmed_at,
                    is_correct=row.is_correct if reveal_now else None,
                    correct_index=q["correct_index"] if (reveal_now and q) else None,
                    explanation=q["explanation"] if (reveal_now and q) else None,
                )

    public_questions = []
    if room.status == "active":
        public_questions = [
            schemas.RoomPublicQuestion(
                index=idx,
                question=q["question"],
                options=q["options"],
            )
            for idx, q in enumerate(questions)
        ]

    review = []
    my_score = None
    if room.status == "finished":
        if participant:
            my_score = participant.score
        review = [
            schemas.RoomAnswerReview(
                index=idx,
                question=q["question"],
                options=q["options"],
                selected_index=locked_answers[idx].selected_index if idx in locked_answers else None,
                correct_index=q["correct_index"],
                is_correct=(idx in locked_answers and locked_answers[idx].selected_index == q["correct_index"]),
                explanation=q["explanation"],
            )
            for idx, q in enumerate(questions)
        ]

    # Public participation statuses (never expose selected answers)
    all_active_participants = (
        db.query(models.QuizParticipant)
        .filter(
            models.QuizParticipant.room_id == room.id,
            models.QuizParticipant.is_removed.is_(False),
        )
        .order_by(models.QuizParticipant.joined_at.asc())
        .all()
    )
    all_locked = (
        db.query(models.QuizAnswer.participant_id)
        .filter(
            models.QuizAnswer.room_id == room.id,
            models.QuizAnswer.is_locked.is_(True),
        )
        .all()
    )
    locked_by_pid: dict[int, int] = {}
    for (pid,) in all_locked:
        locked_by_pid[pid] = locked_by_pid.get(pid, 0) + 1

    participant_statuses = [
        schemas.ParticipantStatusEntry(
            participant_id=p.id,
            name=p.name,
            is_connected=p.is_connected,
            locked_count=locked_by_pid.get(p.id, 0),
        )
        for p in all_active_participants
    ]

    return schemas.RoomStateResponse(
        code=room.code,
        title=room.title,
        difficulty=room.difficulty,
        status=room.status,
        is_locked=room.is_locked,
        is_paused=room.is_paused,
        is_removed=False,
        time_limit_seconds=room.time_limit_seconds,
        total_questions=len(questions),
        remaining_seconds=_compute_remaining_seconds(room),
        participant_count=len(leaderboard),
        settings=schemas.RoomSettingsSchema.model_validate(settings),
        warning_count=participant.warning_count if participant else 0,
        fullscreen_exit_count=participant.fullscreen_exit_count if participant else 0,
        tab_switch_count=participant.tab_switch_count if participant else 0,
        focus_loss_count=participant.focus_loss_count if participant else 0,
        questions=public_questions,
        my_answers=my_answers,
        locked_answers=locked_answers,
        my_score=my_score,
        review=review,
        participant_statuses=participant_statuses,
        leaderboard=leaderboard,
    )


def _validate_participant_for_answer(
    db: Session,
    code: str,
    player_token: str,
    question_index: int,
    current_user: models.User,
) -> tuple[models.QuizRoom, models.QuizParticipant, list[dict], models.QuizRoomSettings]:
    room = _get_room_by_code(db, code)
    _sync_room_timer(db, room)
    if room.status != "active":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz room is not active")
    if room.is_paused:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz is currently paused by the host")
    if _compute_remaining_seconds(room) <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz time has expired")

    participant = (
        db.query(models.QuizParticipant)
        .filter(
            models.QuizParticipant.room_id == room.id,
            models.QuizParticipant.player_token == player_token,
            models.QuizParticipant.user_id == current_user.id,
        )
        .first()
    )
    if not participant:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid player session")
    if participant.is_removed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You were removed from this room")

    questions = _get_participant_questions(room, participant)
    if question_index < 0 or question_index >= len(questions):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid question index")

    settings = _get_room_settings(db, room)
    return room, participant, questions, settings


@router.post("/{code}/answer", response_model=schemas.SaveAnswerResponse)
def save_draft_answer(
    code: str,
    request_data: schemas.SubmitAnswerRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Save an unconfirmed draft selection. Rejected if the answer is already locked."""
    room, participant, _, _ = _validate_participant_for_answer(
        db, code, request_data.player_token, request_data.question_index, current_user
    )

    started = _ensure_utc(room.question_started_at)
    elapsed_ms = int((datetime.now(timezone.utc) - started).total_seconds() * 1000) if started else 0

    existing = (
        db.query(models.QuizAnswer)
        .filter(
            models.QuizAnswer.participant_id == participant.id,
            models.QuizAnswer.question_index == request_data.question_index,
        )
        .first()
    )

    if existing and existing.is_locked:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Answer is permanently locked and cannot be changed",
        )

    if existing:
        existing.selected_index = request_data.selected_index
        existing.response_time_ms = max(0, elapsed_ms)
    else:
        db.add(
            models.QuizAnswer(
                room_id=room.id,
                participant_id=participant.id,
                question_index=request_data.question_index,
                selected_index=request_data.selected_index,
                is_correct=False,
                points_awarded=0,
                response_time_ms=max(0, elapsed_ms),
                is_locked=False,
            )
        )

    db.commit()
    return schemas.SaveAnswerResponse(
        question_index=request_data.question_index,
        selected_index=request_data.selected_index,
        is_locked=False,
    )


@router.post("/{code}/answer/confirm", response_model=schemas.ConfirmAnswerResponse)
async def confirm_and_lock_answer(
    code: str,
    request_data: schemas.SubmitAnswerRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Atomically confirm and permanently lock a participant's answer for a question."""
    room, participant, questions, settings = _validate_participant_for_answer(
        db, code, request_data.player_token, request_data.question_index, current_user
    )

    started = _ensure_utc(room.question_started_at)
    elapsed_ms = int((datetime.now(timezone.utc) - started).total_seconds() * 1000) if started else 0
    now_utc = datetime.now(timezone.utc)
    q = questions[request_data.question_index]
    is_correct = request_data.selected_index == q["correct_index"]
    points_awarded = POINTS_PER_CORRECT if is_correct else 0

    existing = (
        db.query(models.QuizAnswer)
        .filter(
            models.QuizAnswer.participant_id == participant.id,
            models.QuizAnswer.question_index == request_data.question_index,
        )
        .with_for_update()
        .first()
    )

    if existing and existing.is_locked:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Answer is already permanently locked",
        )

    if existing:
        existing.selected_index = request_data.selected_index
        existing.is_correct = is_correct
        existing.points_awarded = points_awarded
        existing.response_time_ms = max(0, elapsed_ms)
        existing.is_locked = True
        existing.confirmed_at = now_utc
        answer_row = existing
    else:
        answer_row = models.QuizAnswer(
            room_id=room.id,
            participant_id=participant.id,
            question_index=request_data.question_index,
            selected_index=request_data.selected_index,
            is_correct=is_correct,
            points_awarded=points_awarded,
            response_time_ms=max(0, elapsed_ms),
            is_locked=True,
            confirmed_at=now_utc,
        )
        db.add(answer_row)

    db.flush()
    _recompute_participant_score(db, participant)
    db.add(
        models.ParticipantActivityEvent(
            room_id=room.id,
            participant_id=participant.id,
            event_type="answer_confirmed",
            metadata_json=json.dumps({"question_index": request_data.question_index}),
        )
    )
    db.commit()
    db.refresh(answer_row)

    await room_ws_manager.broadcast_room_refresh(room.code, "answer_confirmed")

    reveal_now = settings.answer_reveal_mode == "after_confirm"
    return schemas.ConfirmAnswerResponse(
        question_index=request_data.question_index,
        selected_index=request_data.selected_index,
        is_locked=True,
        confirmed_at=answer_row.confirmed_at or now_utc,
        is_correct=is_correct if reveal_now else None,
        correct_index=q["correct_index"] if reveal_now else None,
        explanation=q["explanation"] if reveal_now else None,
    )


@router.post("/{code}/activity", status_code=status.HTTP_201_CREATED)
async def report_activity(
    code: str,
    request_data: schemas.ActivityEventRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_room_by_code(db, code)
    settings = _get_room_settings(db, room)
    participant = (
        db.query(models.QuizParticipant)
        .filter(
            models.QuizParticipant.room_id == room.id,
            models.QuizParticipant.player_token == request_data.player_token,
            models.QuizParticipant.user_id == current_user.id,
        )
        .first()
    )
    if not participant:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid player session")

    event, alert_triggered = _log_activity(
        db=db,
        room=room,
        participant=participant,
        settings=settings,
        event_type=request_data.event_type,
        event_duration_ms=request_data.event_duration_ms,
        metadata=request_data.metadata,
    )

    if alert_triggered and settings.notify_host_on_warning:
        await room_ws_manager.send_to_hosts(
            room.code,
            {
                "type": "host_alert",
                "participant_id": participant.id,
                "participant_name": participant.name,
                "event_type": request_data.event_type,
                "warning_count": participant.warning_count,
                "timestamp": event.event_timestamp.isoformat(),
            },
        )
    await room_ws_manager.send_to_hosts(room.code, {"type": "room_updated", "code": room.code})
    return {
        "warning_count": participant.warning_count,
        "fullscreen_exit_count": participant.fullscreen_exit_count,
        "tab_switch_count": participant.tab_switch_count,
        "focus_loss_count": participant.focus_loss_count,
    }


@router.websocket("/ws/{code}")
async def room_websocket(
    websocket: WebSocket,
    code: str,
    token: str = Query(...),
    role: str = Query("player"),
    player_token: str | None = Query(default=None),
):
    payload = verify_access_token(token)
    if not payload or not payload.get("sub"):
        await websocket.close(code=1008)
        return

    try:
        user_id = int(payload["sub"])
    except ValueError:
        await websocket.close(code=1008)
        return

    db = SessionLocal()
    participant_id: int | None = None
    room_code = code.strip().upper()

    try:
        user = db.query(models.User).filter(models.User.id == user_id).first()
        room = db.query(models.QuizRoom).filter(models.QuizRoom.code == room_code).first()
        if not user or not room:
            await websocket.close(code=1008)
            return

        settings = _get_room_settings(db, room)

        if role == "host":
            if room.host_id != user.id:
                await websocket.close(code=1008)
                return
            await room_ws_manager.connect_host(room_code, websocket)
        else:
            query = db.query(models.QuizParticipant).filter(
                models.QuizParticipant.room_id == room.id,
                models.QuizParticipant.user_id == user.id,
            )
            if player_token:
                query = query.filter(models.QuizParticipant.player_token == player_token)
            participant = query.first()
            if not participant or participant.is_removed:
                await websocket.close(code=1008)
                return
            participant_id = participant.id

            was_disconnected = participant.disconnection_count > 0 and not participant.is_connected
            participant.is_connected = True
            if was_disconnected:
                participant.reconnection_count += 1
                gap_ms = None
                if participant.last_disconnected_at:
                    last_dc = _ensure_utc(participant.last_disconnected_at)
                    gap_ms = max(0, int((datetime.now(timezone.utc) - last_dc).total_seconds() * 1000))
                db.add(
                    models.ParticipantActivityEvent(
                        room_id=room.id,
                        participant_id=participant.id,
                        event_type="ws_reconnect",
                        event_duration_ms=gap_ms,
                    )
                )
            db.commit()
            await room_ws_manager.connect_player(room_code, participant_id, websocket)
            await room_ws_manager.send_to_hosts(room_code, {"type": "room_updated", "code": room_code})

        while True:
            msg = await websocket.receive_json()
            msg_type = msg.get("type")
            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
            elif msg_type == "activity_event" and role != "host" and participant_id is not None:
                ev_type = msg.get("event_type")
                if ev_type in {
                    "fullscreen_enter",
                    "fullscreen_exit",
                    "tab_hidden",
                    "tab_visible",
                    "focus_lost",
                    "focus_restored",
                    "copy_attempt",
                }:
                    p = db.query(models.QuizParticipant).filter(models.QuizParticipant.id == participant_id).first()
                    if p:
                        event, alert_triggered = _log_activity(
                            db=db,
                            room=room,
                            participant=p,
                            settings=settings,
                            event_type=ev_type,
                            event_duration_ms=msg.get("event_duration_ms"),
                            metadata=msg.get("metadata"),
                        )
                        if alert_triggered and settings.notify_host_on_warning:
                            await room_ws_manager.send_to_hosts(
                                room_code,
                                {
                                    "type": "host_alert",
                                    "participant_id": p.id,
                                    "participant_name": p.name,
                                    "event_type": ev_type,
                                    "warning_count": p.warning_count,
                                    "timestamp": event.event_timestamp.isoformat(),
                                },
                            )
                        await room_ws_manager.send_to_hosts(room_code, {"type": "room_updated", "code": room_code})
    except WebSocketDisconnect:
        pass
    finally:
        if role == "host":
            room_ws_manager.disconnect_host(room_code, websocket)
        elif participant_id is not None:
            remaining = room_ws_manager.disconnect_player(room_code, participant_id, websocket)
            if remaining == 0:
                p = db.query(models.QuizParticipant).filter(models.QuizParticipant.id == participant_id).first()
                if p and not p.is_removed:
                    p.is_connected = False
                    p.disconnection_count += 1
                    p.last_disconnected_at = datetime.now(timezone.utc)
                    db.add(
                        models.ParticipantActivityEvent(
                            room_id=p.room_id,
                            participant_id=p.id,
                            event_type="ws_disconnect",
                        )
                    )
                    db.commit()
                    await room_ws_manager.send_to_hosts(room_code, {"type": "room_updated", "code": room_code})
        db.close()
