from sqlalchemy import Boolean, Column, Integer, String, Text, DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import relationship
from app.db import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    decks = relationship("Deck", back_populates="user", cascade="all, delete-orphan")
    quiz_rooms = relationship("QuizRoom", back_populates="host", cascade="all, delete-orphan")


class Deck(Base):
    __tablename__ = "decks"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    user = relationship("User", back_populates="decks")
    flashcards = relationship("Flashcard", back_populates="deck", cascade="all, delete-orphan")


class Flashcard(Base):
    __tablename__ = "flashcards"

    id = Column(Integer, primary_key=True, index=True)
    deck_id = Column(Integer, ForeignKey("decks.id", ondelete="CASCADE"), nullable=False)
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    deck = relationship("Deck", back_populates="flashcards")


class QuizRoom(Base):
    __tablename__ = "quiz_rooms"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(12), unique=True, index=True, nullable=False)
    host_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(255), nullable=False)
    difficulty = Column(String(20), nullable=False, default="medium")
    time_limit_seconds = Column(Integer, nullable=False, default=600)
    status = Column(String(20), nullable=False, default="waiting")
    is_locked = Column(Boolean, nullable=False, default=False)
    is_paused = Column(Boolean, nullable=False, default=False)
    paused_remaining_seconds = Column(Integer, nullable=True)
    current_question_index = Column(Integer, nullable=False, default=0)
    question_started_at = Column(DateTime(timezone=True), nullable=True)
    questions_json = Column(Text, nullable=False)
    variant_pool_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    host = relationship("User", back_populates="quiz_rooms")
    settings = relationship("QuizRoomSettings", back_populates="room", uselist=False, cascade="all, delete-orphan")
    participants = relationship("QuizParticipant", back_populates="room", cascade="all, delete-orphan")
    answers = relationship("QuizAnswer", back_populates="room", cascade="all, delete-orphan")
    activity_events = relationship("ParticipantActivityEvent", back_populates="room", cascade="all, delete-orphan")


class QuizRoomSettings(Base):
    __tablename__ = "quiz_room_settings"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("quiz_rooms.id", ondelete="CASCADE"), unique=True, nullable=False)
    fullscreen_required = Column(Boolean, nullable=False, default=False)
    tab_monitoring_enabled = Column(Boolean, nullable=False, default=True)
    focus_monitoring_enabled = Column(Boolean, nullable=False, default=True)
    copy_restrictions_enabled = Column(Boolean, nullable=False, default=True)
    warning_threshold = Column(Integer, nullable=False, default=3)
    notify_host_on_warning = Column(Boolean, nullable=False, default=True)
    answer_reveal_mode = Column(String(30), nullable=False, default="end_of_quiz")
    randomize_questions = Column(Boolean, nullable=False, default=True)
    randomize_options = Column(Boolean, nullable=False, default=True)
    enable_question_variants = Column(Boolean, nullable=False, default=False)

    room = relationship("QuizRoom", back_populates="settings")


class QuizParticipant(Base):
    __tablename__ = "quiz_participants"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("quiz_rooms.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    name = Column(String(100), nullable=False)
    player_token = Column(String(64), unique=True, index=True, nullable=False)
    score = Column(Integer, nullable=False, default=0)
    correct_count = Column(Integer, nullable=False, default=0)
    total_time_ms = Column(Integer, nullable=False, default=0)
    assigned_questions_json = Column(Text, nullable=True)
    is_connected = Column(Boolean, nullable=False, default=False)
    is_removed = Column(Boolean, nullable=False, default=False)
    fullscreen_exit_count = Column(Integer, nullable=False, default=0)
    tab_switch_count = Column(Integer, nullable=False, default=0)
    focus_loss_count = Column(Integer, nullable=False, default=0)
    outside_time_ms = Column(Integer, nullable=False, default=0)
    disconnection_count = Column(Integer, nullable=False, default=0)
    reconnection_count = Column(Integer, nullable=False, default=0)
    warning_count = Column(Integer, nullable=False, default=0)
    last_disconnected_at = Column(DateTime(timezone=True), nullable=True)
    joined_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    room = relationship("QuizRoom", back_populates="participants")
    answers = relationship("QuizAnswer", back_populates="participant", cascade="all, delete-orphan")
    activity_events = relationship("ParticipantActivityEvent", back_populates="participant", cascade="all, delete-orphan")


class QuizAnswer(Base):
    __tablename__ = "quiz_answers"
    __table_args__ = (
        UniqueConstraint("participant_id", "question_index", name="uq_participant_question"),
    )

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("quiz_rooms.id", ondelete="CASCADE"), nullable=False)
    participant_id = Column(Integer, ForeignKey("quiz_participants.id", ondelete="CASCADE"), nullable=False)
    question_index = Column(Integer, nullable=False)
    selected_index = Column(Integer, nullable=False)
    is_correct = Column(Boolean, nullable=False, default=False)
    points_awarded = Column(Integer, nullable=False, default=0)
    response_time_ms = Column(Integer, nullable=False, default=0)
    is_locked = Column(Boolean, nullable=False, default=False)
    confirmed_at = Column(DateTime(timezone=True), nullable=True)
    answered_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    room = relationship("QuizRoom", back_populates="answers")
    participant = relationship("QuizParticipant", back_populates="answers")


class ParticipantActivityEvent(Base):
    __tablename__ = "participant_activity_events"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("quiz_rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    participant_id = Column(Integer, ForeignKey("quiz_participants.id", ondelete="CASCADE"), nullable=False, index=True)
    event_type = Column(String(50), nullable=False)
    event_timestamp = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    event_duration_ms = Column(Integer, nullable=True)
    metadata_json = Column(Text, nullable=True)

    # Relationships
    room = relationship("QuizRoom", back_populates="activity_events")
    participant = relationship("QuizParticipant", back_populates="activity_events")
