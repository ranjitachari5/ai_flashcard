from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.db import get_db
from app import models, schemas
from app.dependencies import get_current_user

router = APIRouter(tags=["Flashcards"])

@router.post("/decks/{deck_id}/flashcards", response_model=schemas.FlashcardOut, status_code=status.HTTP_201_CREATED)
def create_flashcard(deck_id: int, card_data: schemas.FlashcardCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Create a new flashcard inside a specific deck (verifies deck ownership)."""
    # Verify deck existence and ownership
    deck = db.query(models.Deck).filter(models.Deck.id == deck_id).first()
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    if deck.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this deck")
        
    new_card = models.Flashcard(
        deck_id=deck_id,
        question=card_data.question,
        answer=card_data.answer
    )
    db.add(new_card)
    db.commit()
    db.refresh(new_card)
    return new_card

@router.get("/decks/{deck_id}/flashcards", response_model=List[schemas.FlashcardOut])
def get_flashcards(deck_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Retrieve all flashcards for a specific deck (verifies deck ownership)."""
    # Verify deck existence and ownership
    deck = db.query(models.Deck).filter(models.Deck.id == deck_id).first()
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    if deck.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this deck")
        
    return db.query(models.Flashcard).filter(models.Flashcard.deck_id == deck_id).all()

@router.delete("/flashcards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_flashcard(card_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Delete a specific flashcard (verifies deck ownership)."""
    # Verify card exists
    card = db.query(models.Flashcard).filter(models.Flashcard.id == card_id).first()
    if not card:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Flashcard not found")
        
    # Verify deck ownership
    deck = db.query(models.Deck).filter(models.Deck.id == card.deck_id).first()
    if not deck or deck.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this flashcard")
        
    db.delete(card)
    db.commit()
    return
