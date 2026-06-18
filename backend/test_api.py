import urllib.request
import urllib.parse
import json

BASE = "http://localhost:8000"

print("=== AI Flashcard API Test ===\n")

# --- SIGNUP (may already exist, handle 400) ---
try:
    body = json.dumps({"email": "apitest@example.com", "password": "TestPass123!"}).encode()
    req = urllib.request.Request(BASE + "/auth/signup", data=body, headers={"Content-Type": "application/json"}, method="POST")
    resp = urllib.request.urlopen(req)
    user = json.loads(resp.read())
    print(f"SIGNUP OK: id={user['id']} email={user['email']}")
except Exception as e:
    print(f"SIGNUP (user may exist): {e}")

# --- LOGIN ---
data = urllib.parse.urlencode({"username": "apitest@example.com", "password": "TestPass123!"}).encode()
req = urllib.request.Request(BASE + "/auth/login", data=data)
resp = urllib.request.urlopen(req)
token = json.loads(resp.read())["access_token"]
print(f"LOGIN OK - token: {token[:30]}...")

headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}

# --- /auth/me ---
req = urllib.request.Request(BASE + "/auth/me", headers=headers)
resp = urllib.request.urlopen(req)
me = json.loads(resp.read())
print(f"ME: id={me['id']} email={me['email']}")

# --- CREATE DECK ---
body = json.dumps({"title": "My Test Deck"}).encode()
req = urllib.request.Request(BASE + "/decks", data=body, headers=headers, method="POST")
resp = urllib.request.urlopen(req)
deck = json.loads(resp.read())
deck_id = deck["id"]
print(f"DECK CREATED: id={deck_id} title={deck['title']}")

# --- LIST DECKS ---
req = urllib.request.Request(BASE + "/decks", headers=headers)
resp = urllib.request.urlopen(req)
decks = json.loads(resp.read())
print(f"LIST DECKS: {len(decks)} deck(s)")

# --- CREATE FLASHCARD MANUALLY ---
body = json.dumps({"question": "What is FastAPI?", "answer": "A modern Python web framework"}).encode()
req = urllib.request.Request(BASE + "/decks/" + str(deck_id) + "/flashcards", data=body, headers=headers, method="POST")
resp = urllib.request.urlopen(req)
card = json.loads(resp.read())
print(f"FLASHCARD CREATED: id={card['id']} q={card['question'][:30]}")

# --- LIST FLASHCARDS ---
req = urllib.request.Request(BASE + "/decks/" + str(deck_id) + "/flashcards", headers=headers)
resp = urllib.request.urlopen(req)
cards = json.loads(resp.read())
print(f"LIST FLASHCARDS: {len(cards)} card(s)")

print("\n=== ALL TESTS PASSED ===")
