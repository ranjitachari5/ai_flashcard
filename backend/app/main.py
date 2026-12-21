from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from app.routers.auth import router as auth_router
from app.routers.decks import router as decks_router
from app.routers.flashcards import router as flashcards_router
from app.routers.generate import router as generate_router
from app.routers.quiz import router as quiz_router
from app.routers.rooms import router as rooms_router

app = FastAPI(title="AI Flashcard Generator API")

# CORS Configuration
frontend_origins = os.getenv(
    "FRONTEND_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)
origins = [origin.strip() for origin in frontend_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1):517[3-9]",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth_router)
app.include_router(decks_router)
app.include_router(flashcards_router)
app.include_router(generate_router)
app.include_router(quiz_router)
app.include_router(rooms_router)

@app.get("/")
def read_root():
    return {
        "message": "Welcome to the AI Flashcard Generator API!",
        "docs_url": "/docs",
        "health_check_url": "/health"
    }

@app.get("/health")
def health_check():
    return {"status": "ok", "message": "Backend is running successfully!"}
