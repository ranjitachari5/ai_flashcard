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
