from fastapi.testclient import TestClient
import sys
import os

# Adjust path to import from app
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.db import SessionLocal
from app.models import User

client = TestClient(app)

def test_auth_flow():
    # 1. Clean database for the test user
    db = SessionLocal()
    test_email = "testuser@example.com"
    user = db.query(User).filter(User.email == test_email).first()
    if user:
        db.delete(user)
        db.commit()
    db.close()
    
    print("1. DB cleaned for test user.")

    # 2. Test Signup
    signup_data = {
        "email": test_email,
        "password": "testpassword123"
    }
    signup_response = client.post("/auth/signup", json=signup_data)
    assert signup_response.status_code == 201, f"Signup failed: {signup_response.text}"
    user_data = signup_response.json()
    assert user_data["email"] == test_email
    assert "id" in user_data
    print("2. Signup verification passed!")

    # 3. Test Duplicate Signup (should fail)
    duplicate_response = client.post("/auth/signup", json=signup_data)
    assert duplicate_response.status_code == 400
    assert "already registered" in duplicate_response.json()["detail"]
    print("3. Duplicate signup prevention passed!")

    # 4. Test Login
    login_data = {
        "username": test_email,
        "password": "testpassword123"
    }
    login_response = client.post("/auth/login", data=login_data)
    assert login_response.status_code == 200, f"Login failed: {login_response.text}"
    token_data = login_response.json()
    assert "access_token" in token_data
    assert token_data["token_type"] == "bearer"
    token = token_data["access_token"]
    print("4. Login authentication passed!")

    # 5. Test Accessing /auth/me with valid token
    headers = {"Authorization": f"Bearer {token}"}
    me_response = client.get("/auth/me", headers=headers)
    assert me_response.status_code == 200, f"/auth/me access failed: {me_response.text}"
    me_data = me_response.json()
    assert me_data["email"] == test_email
    print("5. Access to protected /auth/me with valid token passed!")

    # 6. Test Accessing /auth/me with invalid token
    bad_headers = {"Authorization": "Bearer badtoken123"}
    bad_response = client.get("/auth/me", headers=bad_headers)
    assert bad_response.status_code == 401
    print("6. Access to protected /auth/me with invalid token correctly blocked!")

    print("\n--- ALL AUTH FLOW TESTS COMPLETED SUCCESSFULLY! ---")

if __name__ == "__main__":
    test_auth_flow()
