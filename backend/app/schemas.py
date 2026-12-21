from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

class UserBase(BaseModel):
    email: str = Field(..., description="The user's email address")

class UserCreate(UserBase):
    password: str = Field(..., min_length=6, description="Password must be at least 6 characters long")

class UserOut(BaseModel):
    id: int
    email: str
    created_at: datetime

    model_config = {
        "from_attributes": True
    }

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    user_id: int | None = None
    email: str | None = None

# Deck Schemas
class DeckBase(BaseModel):
    title: str = Field(..., description="The title of the deck")

class DeckCreate(DeckBase):
    pass

class DeckOut(DeckBase):
    id: int
    user_id: int
    created_at: datetime

    model_config = {
        "from_attributes": True
    }

# Flashcard Schemas
class FlashcardBase(BaseModel):
    question: str = Field(..., description="The flashcard question")
    answer: str = Field(..., description="The flashcard answer")

class FlashcardCreate(FlashcardBase):
    pass

class FlashcardOut(FlashcardBase):
    id: int
    deck_id: int
    created_at: datetime

    model_config = {
        "from_attributes": True
    }

# AI Generation Schemas
class GenerateCardsRequest(BaseModel):
    text: str = Field(..., min_length=10, description="The topic or source text to generate cards from")
    count: int = Field(5, ge=1, le=15, description="The number of flashcards to generate")

class AICard(BaseModel):
    question: str = Field(..., description="Generated question")
    answer: str = Field(..., description="Generated answer")

class AIGenerationResponse(BaseModel):
    flashcards: list[AICard] = Field(..., description="List of generated flashcards")


# Quiz Generation Schemas
class GenerateQuizRequest(BaseModel):
    text: str = Field(..., min_length=10, description="Source text or extracted PDF text to generate a quiz from")
    count: int = Field(5, ge=1, le=20, description="Number of multiple-choice questions to generate")
    difficulty: Literal["easy", "medium", "hard"] = Field("medium", description="Quiz difficulty level")


class QuizQuestion(BaseModel):
    question: str = Field(..., description="Multiple-choice question")
    options: list[str] = Field(..., min_length=4, max_length=4, description="Exactly four answer options")
    correct_index: int = Field(..., ge=0, le=3, description="0-based index of the correct option")
    explanation: str = Field(..., description="Brief explanation of why the correct option is right")


class QuizResponse(BaseModel):
    questions: list[QuizQuestion] = Field(..., description="List of generated multiple-choice questions")


# Quiz Room Schemas
class RoomSettingsSchema(BaseModel):
    fullscreen_required: bool = False
    tab_monitoring_enabled: bool = True
    focus_monitoring_enabled: bool = True
    copy_restrictions_enabled: bool = True
    warning_threshold: int = Field(3, ge=1, le=20)
    notify_host_on_warning: bool = True
    answer_reveal_mode: Literal["end_of_quiz", "after_confirm"] = "end_of_quiz"
    randomize_questions: bool = True
    randomize_options: bool = True
    enable_question_variants: bool = False

    model_config = {"from_attributes": True}


class CreateRoomRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    text: str = Field(..., min_length=10, max_length=24000)
    count: int = Field(5, ge=1, le=20)
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    time_limit_seconds: int = Field(600, ge=60, le=7200)
    settings: RoomSettingsSchema = Field(default_factory=RoomSettingsSchema)


class RoomSummary(BaseModel):
    id: int
    code: str
    title: str
    difficulty: str
    time_limit_seconds: int
    status: str
    is_locked: bool = False
    is_paused: bool = False
    current_question_index: int
    total_questions: int
    participant_count: int
    created_at: datetime


class LeaderboardEntry(BaseModel):
    rank: int
    participant_id: int
    name: str
    score: int
    correct_count: int
    total_time_ms: int


class ParticipantStatusEntry(BaseModel):
    participant_id: int
    name: str
    is_connected: bool
    locked_count: int


class ParticipantMonitorEntry(BaseModel):
    participant_id: int
    name: str
    is_connected: bool
    is_removed: bool
    score: int
    correct_count: int
    locked_count: int
    total_questions: int
    fullscreen_exit_count: int
    tab_switch_count: int
    focus_loss_count: int
    outside_time_ms: int
    disconnection_count: int
    reconnection_count: int
    warning_count: int
    status_label: str


class ActivityEventRequest(BaseModel):
    player_token: str = Field(..., min_length=1)
    event_type: Literal[
        "fullscreen_enter",
        "fullscreen_exit",
        "tab_hidden",
        "tab_visible",
        "focus_lost",
        "focus_restored",
        "copy_attempt",
    ]
    event_duration_ms: int | None = Field(default=None, ge=0)
    metadata: dict | None = None


class ActivityEventOut(BaseModel):
    id: int
    event_type: str
    event_timestamp: datetime
    event_duration_ms: int | None = None
    metadata_json: str | None = None

    model_config = {"from_attributes": True}


class JoinRoomRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)


class JoinRoomResponse(BaseModel):
    participant_id: int
    name: str
    player_token: str
    room_code: str


class SubmitAnswerRequest(BaseModel):
    player_token: str = Field(..., min_length=1)
    question_index: int = Field(..., ge=0)
    selected_index: int = Field(..., ge=0, le=3)


class SaveAnswerResponse(BaseModel):
    question_index: int
    selected_index: int
    is_locked: bool = False


class ConfirmAnswerResponse(BaseModel):
    question_index: int
    selected_index: int
    is_locked: bool
    confirmed_at: datetime
    is_correct: bool | None = None
    correct_index: int | None = None
    explanation: str | None = None


class LockedAnswerInfo(BaseModel):
    selected_index: int
    confirmed_at: datetime | None = None
    is_correct: bool | None = None
    correct_index: int | None = None
    explanation: str | None = None


class RoomPublicQuestion(BaseModel):
    index: int
    question: str
    options: list[str]


class RoomAnswerReview(BaseModel):
    index: int
    question: str
    options: list[str]
    selected_index: int | None
    correct_index: int
    is_correct: bool
    explanation: str


class RoomStateResponse(BaseModel):
    code: str
    title: str
    difficulty: str
    status: str
    is_locked: bool
    is_paused: bool
    is_removed: bool = False
    time_limit_seconds: int
    total_questions: int
    remaining_seconds: int
    participant_count: int
    settings: RoomSettingsSchema
    warning_count: int = 0
    fullscreen_exit_count: int = 0
    tab_switch_count: int = 0
    focus_loss_count: int = 0
    questions: list[RoomPublicQuestion] = []
    my_answers: dict[int, int] = {}
    locked_answers: dict[int, LockedAnswerInfo] = {}
    my_score: int | None = None
    review: list[RoomAnswerReview] = []
    participant_statuses: list[ParticipantStatusEntry] = []
    leaderboard: list[LeaderboardEntry]


class HostAlertOut(BaseModel):
    id: int
    participant_id: int
    participant_name: str
    event_type: str
    event_timestamp: datetime
    warning_count: int


class RoomHostResponse(BaseModel):
    code: str
    title: str
    difficulty: str
    status: str
    is_locked: bool
    is_paused: bool
    time_limit_seconds: int
    total_questions: int
    remaining_seconds: int
    participant_count: int
    total_answers_submitted: int
    total_answers_locked: int
    settings: RoomSettingsSchema
    participants: list[ParticipantMonitorEntry] = []
    recent_alerts: list[HostAlertOut] = []
    leaderboard: list[LeaderboardEntry]
