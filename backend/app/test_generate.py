import sys
import os
from fastapi.testclient import TestClient

# Adjust path to import from app
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.db import SessionLocal
from app.models import User, Deck, Flashcard

client = TestClient(app)

def test_ai_generation_flow():
    # 1. Cleanup database for test user
    db = SessionLocal()
    email = "genuser@example.com"
    user = db.query(User).filter(User.email == email).first()
    if user:
        db.delete(user)
        db.commit()
    db.close()
    print("1. Database cleaned for test user.")

    # 2. Register and login
    signup = client.post("/auth/signup", json={"email": email, "password": "password123"})
    assert signup.status_code == 201
    
    login = client.post("/auth/login", data={"username": email, "password": "password123"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print("2. Test user registered and authenticated.")

    # 3. Create a deck
    create_deck = client.post("/decks", json={"title": "Space History"}, headers=headers)
    assert create_deck.status_code == 201
    deck_id = create_deck.json()["id"]
    print(f"3. Created deck 'Space History' (ID: {deck_id}).")

    # 4. Generate flashcards using Groq
    print("4. Sending request to Groq API for flashcard generation...")
    source_text = (
        "The Apollo program, also known as Project Apollo, was the third United States human spaceflight program "
        "carried out by NASA, which succeeded in landing the first humans on the Moon in 1969. Project Apollo "
        "commenced in 1961 and concluded in 1972, total of six missions landed humans on the Moon."
    )
    payload = {
        "text": source_text,
        "count": 3
    }
    
    response = client.post(f"/decks/{deck_id}/generate", json=payload, headers=headers)
    assert response.status_code == 201, f"Generation failed: {response.text}"
    
    cards = response.json()
    assert len(cards) == 3, f"Expected 3 cards, got {len(cards)}"
    
    print("\n--- GENERATED FLASHCARDS ---")
    for idx, card in enumerate(cards, 1):
        print(f"Card {idx}:")
        print(f"  Q: {card['question']}")
        print(f"  A: {card['answer']}")
    print("----------------------------\n")

    # 5. Verify cards exist in DB
    db = SessionLocal()
    db_cards = db.query(Flashcard).filter(Flashcard.deck_id == deck_id).all()
    assert len(db_cards) == 3
    db.close()
    print("5. Successfully verified cards are stored in the PostgreSQL database!")
    
    print("\n--- ALL AI GENERATION TESTS COMPLETED SUCCESSFULLY! ---")

if __name__ == "__main__":
    test_ai_generation_flow()
