import os
import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from openai import OpenAI
from dotenv import load_dotenv

from app.db import get_db
from app import models, schemas
from app.dependencies import get_current_user
from app.rate_limit import rate_limit

load_dotenv()

router = APIRouter(prefix="/decks", tags=["AI Generation"])

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
MODEL_NAME = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant")

# Initialize client lazily to prevent boot failures if key is absent
client = None
if GROQ_API_KEY and GROQ_API_KEY.strip() != "":
    client = OpenAI(
        base_url="https://api.groq.com/openai/v1",
        api_key=GROQ_API_KEY
    )

def generate_flashcards_from_ai(text: str, count: int) -> dict:
    global client
    # Re-check key in case it was added after initial load
    if not client:
        api_key = os.getenv("GROQ_API_KEY")
        if api_key and api_key.strip() != "":
            client = OpenAI(
                base_url="https://api.groq.com/openai/v1",
                api_key=api_key
            )
            
    if not client:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Groq API client is not configured. Please set GROQ_API_KEY in .env"
        )
        
    system_prompt = (
        f"You are an expert educational content generator.\n"
        f"Your task is to generate exactly {count} clear and concise flashcards based on the provided text.\n"
        f"Each flashcard must contain a 'question' and an 'answer'.\n"
        f"You MUST respond with a valid JSON object matching this schema:\n"
        f"{{\n"
        f"  \"flashcards\": [\n"
        f"    {{\n"
        f"      \"question\": \"A concise question testing a single concept\",\n"
        f"      \"answer\": \"A clear, direct answer to the question\"\n"
        f"    }}\n"
        f"  ]\n"
        f"}}\n"
        f"Ensure the output is valid JSON. Do not write any explanations, introductory text, or markdown code block formatting."
    )
    
    user_prompt = f"Generate {count} flashcards from this text:\n---\n{text}\n---"
    
    for attempt in range(2):
        try:
            response = client.chat.completions.create(
                model=MODEL_NAME,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                response_format={"type": "json_object"},
                temperature=0.3
            )
            content = response.choices[0].message.content
            data = json.loads(content)
            
            # Validate output matches the expected Pydantic schema
            validated = schemas.AIGenerationResponse(**data)
            return validated.model_dump()
        except Exception as e:
            if attempt == 1:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"AI generation failed to produce valid structured output: {str(e)}"
                )
    return {}

@router.post(
    "/{deck_id}/generate",
    response_model=List[schemas.FlashcardOut],
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("ai_generate_cards", max_requests=10, window_seconds=60))],
)
def generate_deck_flashcards(deck_id: int, request_data: schemas.GenerateCardsRequest, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Generate flashcards from source text using Groq LLM and append them to the specified deck."""
    # Verify deck existence and ownership
    deck = db.query(models.Deck).filter(models.Deck.id == deck_id).first()
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    if deck.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this deck")
        
    # Generate cards from Groq
    generated_data = generate_flashcards_from_ai(request_data.text, request_data.count)
    
    created_cards = []
    for card_data in generated_data.get("flashcards", []):
        new_card = models.Flashcard(
            deck_id=deck_id,
            question=card_data["question"],
            answer=card_data["answer"]
        )
        db.add(new_card)
        created_cards.append(new_card)
        
    db.commit()
    
    # Refresh all created cards to fetch database IDs and timestamps
    for card in created_cards:
        db.refresh(card)
        
    return created_cards
