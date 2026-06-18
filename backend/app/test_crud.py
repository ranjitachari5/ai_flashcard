import sys
import os
from fastapi.testclient import TestClient

# Adjust path to import from app
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.db import SessionLocal
from app.models import User, Deck, Flashcard

client = TestClient(app)

def test_crud_flow():
    # 1. Clean database for the test users
    db = SessionLocal()
    emails = ["cruduser@example.com", "otheruser@example.com"]
    for email in emails:
        user = db.query(User).filter(User.email == email).first()
        if user:
            db.delete(user)
    db.commit()
    db.close()
    print("1. Database cleaned for test users.")

    # 2. Register first user and log in
    signup1 = client.post("/auth/signup", json={"email": "cruduser@example.com", "password": "password123"})
    assert signup1.status_code == 201
    user1_id = signup1.json()["id"]

    login1 = client.post("/auth/login", data={"username": "cruduser@example.com", "password": "password123"})
    assert login1.status_code == 200
    token1 = login1.json()["access_token"]
    headers1 = {"Authorization": f"Bearer {token1}"}
    print("2. First user registered and authenticated.")

    # 3. Register second user and log in
    signup2 = client.post("/auth/signup", json={"email": "otheruser@example.com", "password": "password123"})
    assert signup2.status_code == 201
    
    login2 = client.post("/auth/login", data={"username": "otheruser@example.com", "password": "password123"})
    assert login2.status_code == 200
    token2 = login2.json()["access_token"]
    headers2 = {"Authorization": f"Bearer {token2}"}
    print("3. Second user registered and authenticated.")

    # 4. Create a deck as First User
    create_deck_resp = client.post("/decks", json={"title": "Science 101"}, headers=headers1)
    assert create_deck_resp.status_code == 201
    deck = create_deck_resp.json()
    deck_id = deck["id"]
    assert deck["title"] == "Science 101"
    assert deck["user_id"] == user1_id
    print(f"4. First user created deck '{deck['title']}' (ID: {deck_id}).")

    # 5. List decks as First User and verify it exists
    list_decks1 = client.get("/decks", headers=headers1)
    assert list_decks1.status_code == 200
    assert len(list_decks1.json()) == 1
    assert list_decks1.json()[0]["title"] == "Science 101"
    print("5. Checked first user's deck list contains 'Science 101'.")

    # 6. List decks as Second User and verify it is empty
    list_decks2 = client.get("/decks", headers=headers2)
    assert list_decks2.status_code == 200
    assert len(list_decks2.json()) == 0
    print("6. Checked second user's deck list is empty.")

    # 7. Access First User's deck details as Second User (should be 403 Forbidden)
    get_deck2 = client.get(f"/decks/{deck_id}", headers=headers2)
    assert get_deck2.status_code == 403
    print("7. Confirmed second user is blocked from viewing first user's deck.")

    # 8. Create a flashcard as Second User in First User's deck (should be 403 Forbidden)
    bad_card = client.post(
        f"/decks/{deck_id}/flashcards",
        json={"question": "What is water?", "answer": "H2O"},
        headers=headers2
    )
    assert bad_card.status_code == 403
    print("8. Confirmed second user is blocked from adding cards to first user's deck.")

    # 9. Create 2 flashcards as First User
    card1 = client.post(
        f"/decks/{deck_id}/flashcards",
        json={"question": "What is the speed of light?", "answer": "299,792,458 m/s"},
        headers=headers1
    )
    assert card1.status_code == 201
    card1_id = card1.json()["id"]

    card2 = client.post(
        f"/decks/{deck_id}/flashcards",
        json={"question": "What is gravity?", "answer": "A force that attracts a body toward the center of the earth"},
        headers=headers1
    )
    assert card2.status_code == 201
    card2_id = card2.json()["id"]
    print("9. Created 2 flashcards as the deck owner.")

    # 10. List flashcards for the deck (should find 2)
    list_cards = client.get(f"/decks/{deck_id}/flashcards", headers=headers1)
    assert list_cards.status_code == 200
    assert len(list_cards.json()) == 2
    print("10. Verified deck owner can list both flashcards.")

    # 11. Try to delete First User's card as Second User (should be 403 Forbidden)
    del_card_bad = client.delete(f"/flashcards/{card1_id}", headers=headers2)
    assert del_card_bad.status_code == 403
    print("11. Confirmed second user is blocked from deleting first user's card.")

    # 12. Delete 1 flashcard as First User
    del_card = client.delete(f"/flashcards/{card1_id}", headers=headers1)
    assert del_card.status_code == 204
    
    # Verify count is now 1
    list_cards_after = client.get(f"/decks/{deck_id}/flashcards", headers=headers1)
    assert len(list_cards_after.json()) == 1
    assert list_cards_after.json()[0]["id"] == card2_id
    print("12. Successfully deleted one card and verified remaining card count is 1.")

    # 13. Delete Deck (verifying cascade deletes the cards)
    del_deck = client.delete(f"/decks/{deck_id}", headers=headers1)
    assert del_deck.status_code == 204
    print("13. Deleted deck. Verifying cascade delete behaviors...")

    # Verify deck is deleted
    get_deck_gone = client.get(f"/decks/{deck_id}", headers=headers1)
    assert get_deck_gone.status_code == 404

    # Verify that the card is cascade deleted from the DB
    db = SessionLocal()
    card_in_db = db.query(Flashcard).filter(Flashcard.id == card2_id).first()
    assert card_in_db is None
    db.close()
    print("14. Verified that remaining flashcards were automatically cascade deleted from database!")

    print("\n--- ALL DECK & FLASHCARD CRUD TESTS COMPLETED SUCCESSFULLY! ---")

if __name__ == "__main__":
    test_crud_flow()
