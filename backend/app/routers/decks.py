from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.db import get_db
from app import models, schemas
from app.dependencies import get_current_user

router = APIRouter(prefix="/decks", tags=["Decks"])

@router.post("", response_model=schemas.DeckOut, status_code=status.HTTP_201_CREATED)
def create_deck(deck_data: schemas.DeckCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Create a new deck for the current authenticated user."""
    new_deck = models.Deck(title=deck_data.title, user_id=current_user.id)
    db.add(new_deck)
    db.commit()
    db.refresh(new_deck)
    return new_deck

@router.get("", response_model=List[schemas.DeckOut])
def get_decks(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Retrieve all decks belonging to the current authenticated user."""
    return db.query(models.Deck).filter(models.Deck.user_id == current_user.id).all()

@router.get("/{deck_id}", response_model=schemas.DeckOut)
def get_deck(deck_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Retrieve a specific deck, checking that the user owns it."""
    deck = db.query(models.Deck).filter(models.Deck.id == deck_id).first()
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    if deck.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this deck")
    return deck

@router.delete("/{deck_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deck(deck_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Delete a deck and all its flashcards if owned by the current user."""
    deck = db.query(models.Deck).filter(models.Deck.id == deck_id).first()
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    if deck.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this deck")
    
    db.delete(deck)
    db.commit()
    return
