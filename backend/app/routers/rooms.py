import json
import secrets
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.db import get_db
from app.dependencies import get_current_user
from app.rate_limit import rate_limit
from app.routers.quiz import generate_quiz_from_ai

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
    if room.status != "active" or not room.question_started_at:
        return room.time_limit_seconds
    started = _ensure_utc(room.question_started_at)
    elapsed = (datetime.now(timezone.utc) - started).total_seconds()
    return max(0, int(room.time_limit_seconds - elapsed))


def _sync_room_timer(db: Session, room: models.QuizRoom) -> None:
    """Auto-finish the quiz room when the overall timer expires."""
    if room.status == "active" and _compute_remaining_seconds(room) <= 0:
        room.status = "finished"
        db.commit()
        db.refresh(room)


def _sync_room_results(db: Session, room: models.QuizRoom) -> None:
    """Recalculate stored results from submitted selections and room answers."""
    if room.status != "finished":
        return

    questions = json.loads(room.questions_json)
    answers = (
        db.query(models.QuizAnswer)
        .filter(models.QuizAnswer.room_id == room.id)
        .all()
    )
    answers_by_participant: dict[int, list[models.QuizAnswer]] = {}
    changed = False

    for answer in answers:
        if answer.question_index < 0 or answer.question_index >= len(questions):
            continue
        correct_index = questions[answer.question_index]["correct_index"]
        is_correct = answer.selected_index == correct_index
        points_awarded = POINTS_PER_CORRECT if is_correct else 0
        if answer.is_correct != is_correct or answer.points_awarded != points_awarded:
            answer.is_correct = is_correct
            answer.points_awarded = points_awarded
            changed = True
        answers_by_participant.setdefault(answer.participant_id, []).append(answer)

    participants = (
        db.query(models.QuizParticipant)
        .filter(models.QuizParticipant.room_id == room.id)
        .all()
    )
    for participant in participants:
        participant_answers = answers_by_participant.get(participant.id, [])
        correct_count = sum(1 for answer in participant_answers if answer.is_correct)
        score = correct_count * POINTS_PER_CORRECT
        total_time_ms = max(
            (answer.response_time_ms for answer in participant_answers),
            default=0,
        )
        if (
            participant.correct_count != correct_count
            or participant.score != score
            or participant.total_time_ms != total_time_ms
        ):
            participant.correct_count = correct_count
            participant.score = score
            participant.total_time_ms = total_time_ms
            changed = True

    if changed:
        db.commit()


def _build_leaderboard(db: Session, room: models.QuizRoom, mask_scores: bool) -> list[schemas.LeaderboardEntry]:
    participants = (
        db.query(models.QuizParticipant)
        .filter(models.QuizParticipant.room_id == room.id)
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
        .filter(models.QuizParticipant.room_id == room.id)
        .count()
    )
    return schemas.RoomSummary(
        id=room.id,
        code=room.code,
        title=room.title,
        difficulty=room.difficulty,
        time_limit_seconds=room.time_limit_seconds,
        status=room.status,
        current_question_index=room.current_question_index,
        total_questions=len(questions),
        participant_count=participant_count,
        created_at=room.created_at,
    )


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

    room = models.QuizRoom(
        code=_generate_room_code(db),
        host_id=current_user.id,
        title=request_data.title.strip(),
        difficulty=request_data.difficulty,
        time_limit_seconds=request_data.time_limit_seconds,
        status="waiting",
        current_question_index=0,
        questions_json=json.dumps(questions),
    )
    db.add(room)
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
    _sync_room_results(db, room)
    questions = json.loads(room.questions_json)
    leaderboard = _build_leaderboard(db, room, mask_scores=(room.status != "finished"))
    total_answers = (
        db.query(models.QuizAnswer)
        .filter(models.QuizAnswer.room_id == room.id)
        .count()
    )

    return schemas.RoomHostResponse(
        code=room.code,
        title=room.title,
        difficulty=room.difficulty,
        status=room.status,
        time_limit_seconds=room.time_limit_seconds,
        total_questions=len(questions),
        remaining_seconds=_compute_remaining_seconds(room),
        participant_count=len(leaderboard),
        total_answers_submitted=total_answers,
        leaderboard=leaderboard,
    )


@router.post("/{code}/start", response_model=schemas.RoomHostResponse)
def start_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    if room.status == "finished":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz room has already finished")
    room.status = "active"
    room.current_question_index = 0
    room.question_started_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(room)
    return get_host_room_state(code, db, current_user)


@router.post("/{code}/finish", response_model=schemas.RoomHostResponse)
def finish_room(
    code: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    room = _get_host_room(db, code, current_user)
    room.status = "finished"
    db.commit()
    db.refresh(room)
    return get_host_room_state(code, db, current_user)


@router.post(
    "/{code}/join",
    response_model=schemas.JoinRoomResponse,
    dependencies=[Depends(rate_limit("room_join", max_requests=20, window_seconds=60))],
)
def join_room(
    code: str,
    request_data: schemas.JoinRoomRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    _ = current_user
    room = _get_room_by_code(db, code)
    _sync_room_timer(db, room)
    if room.status == "finished":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This quiz has already ended")

    player_token = secrets.token_urlsafe(24)
    participant = models.QuizParticipant(
        room_id=room.id,
        name=request_data.name.strip(),
        player_token=player_token,
    )
    db.add(participant)
    db.commit()
    db.refresh(participant)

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
    _ = current_user
    room = _get_room_by_code(db, code)
    _sync_room_timer(db, room)
    _sync_room_results(db, room)
    questions = json.loads(room.questions_json)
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

    my_answers: dict[int, int] = {}
    if participant:
        rows = (
            db.query(models.QuizAnswer)
            .filter(models.QuizAnswer.participant_id == participant.id)
            .all()
        )
        my_answers = {row.question_index: row.selected_index for row in rows}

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
                selected_index=my_answers.get(idx),
                correct_index=q["correct_index"],
                is_correct=(my_answers.get(idx) == q["correct_index"]),
                explanation=q["explanation"],
            )
            for idx, q in enumerate(questions)
        ]

    return schemas.RoomStateResponse(
        code=room.code,
        title=room.title,
        difficulty=room.difficulty,
        status=room.status,
        time_limit_seconds=room.time_limit_seconds,
        total_questions=len(questions),
        remaining_seconds=_compute_remaining_seconds(room),
        participant_count=len(leaderboard),
        questions=public_questions,
        my_answers=my_answers,
        my_score=my_score,
        review=review,
        leaderboard=leaderboard,
    )


@router.post("/{code}/answer", response_model=schemas.SaveAnswerResponse)
def submit_answer(
    code: str,
    request_data: schemas.SubmitAnswerRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    _ = current_user
    room = _get_room_by_code(db, code)
    _sync_room_timer(db, room)
    if room.status != "active":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz room is not active")

    questions = json.loads(room.questions_json)
    if request_data.question_index < 0 or request_data.question_index >= len(questions):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid question index")

    participant = (
        db.query(models.QuizParticipant)
        .filter(
            models.QuizParticipant.room_id == room.id,
            models.QuizParticipant.player_token == request_data.player_token,
        )
        .first()
    )
    if not participant:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid player session")

    started = _ensure_utc(room.question_started_at)
    elapsed_ms = int((datetime.now(timezone.utc) - started).total_seconds() * 1000) if started else 0
    q = questions[request_data.question_index]
    is_correct = request_data.selected_index == q["correct_index"]
    points_awarded = POINTS_PER_CORRECT if is_correct else 0

    existing = (
        db.query(models.QuizAnswer)
        .filter(
            models.QuizAnswer.participant_id == participant.id,
            models.QuizAnswer.question_index == request_data.question_index,
        )
        .first()
    )

    if existing:
        existing.selected_index = request_data.selected_index
        existing.is_correct = is_correct
        existing.points_awarded = points_awarded
        existing.response_time_ms = max(0, elapsed_ms)
    else:
        db.add(
            models.QuizAnswer(
                room_id=room.id,
                participant_id=participant.id,
                question_index=request_data.question_index,
                selected_index=request_data.selected_index,
                is_correct=is_correct,
                points_awarded=points_awarded,
                response_time_ms=max(0, elapsed_ms),
            )
        )

    db.flush()

    all_answers = (
        db.query(models.QuizAnswer)
        .filter(models.QuizAnswer.participant_id == participant.id)
        .all()
    )
    participant.correct_count = sum(1 for a in all_answers if a.is_correct)
    participant.score = participant.correct_count * POINTS_PER_CORRECT
    participant.total_time_ms = max((a.response_time_ms for a in all_answers), default=0)

    db.commit()

    return schemas.SaveAnswerResponse(
        question_index=request_data.question_index,
        selected_index=request_data.selected_index,
    )
