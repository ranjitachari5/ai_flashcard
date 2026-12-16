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
    time_limit_seconds = Column(Integer, nullable=False, default=20)
    status = Column(String(20), nullable=False, default="waiting")
    current_question_index = Column(Integer, nullable=False, default=0)
    question_started_at = Column(DateTime(timezone=True), nullable=True)
    questions_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    host = relationship("User", back_populates="quiz_rooms")
    participants = relationship("QuizParticipant", back_populates="room", cascade="all, delete-orphan")
    answers = relationship("QuizAnswer", back_populates="room", cascade="all, delete-orphan")


class QuizParticipant(Base):
    __tablename__ = "quiz_participants"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("quiz_rooms.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), nullable=False)
    player_token = Column(String(64), unique=True, index=True, nullable=False)
    score = Column(Integer, nullable=False, default=0)
    correct_count = Column(Integer, nullable=False, default=0)
    total_time_ms = Column(Integer, nullable=False, default=0)
    joined_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    room = relationship("QuizRoom", back_populates="participants")
    answers = relationship("QuizAnswer", back_populates="participant", cascade="all, delete-orphan")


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
    answered_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    room = relationship("QuizRoom", back_populates="answers")
    participant = relationship("QuizParticipant", back_populates="answers")
