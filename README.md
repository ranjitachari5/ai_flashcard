# AI Flashcard Generator

Full-stack flashcard app with React, FastAPI, PostgreSQL, JWT auth, and Groq-powered AI generation.

## Local Setup

Prerequisites:

- Python 3.12
- Node.js
- Docker Desktop

Fastest local run:

```powershell
.\run.ps1
```

If PowerShell blocks scripts on your machine, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\run.ps1
```

The script installs backend and frontend dependencies, creates local env files, asks for your Groq API key, starts PostgreSQL, runs migrations, and opens the backend/frontend dev servers.

On Windows, if Python 3.12, Node.js LTS, or Docker Desktop are missing, the script will ask for permission to install them with `winget`. After a system-level install, you may need to open a new PowerShell window and run the script again so Windows refreshes your PATH.

If the script says no suitable Python runtime was found, install Python 3.12 from python.org and check "Add python.exe to PATH" during installation. Then open a new PowerShell window and run the script again.

Manual install:

```powershell
.\install.ps1
```

Update `backend\.env` with a strong `JWT_SECRET` and your server-side `GROQ_API_KEY`.

Start the app:

```powershell
.\start.ps1
```

URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`

## Environment

Backend variables live in `backend\.env`:

- `DATABASE_URL`: PostgreSQL connection string
- `JWT_SECRET`: signs login tokens
- `GROQ_API_KEY`: server-side AI key, never expose this in frontend code
- `GROQ_MODEL`: Groq model name
- `FRONTEND_ORIGINS`: comma-separated allowed browser origins for CORS

Frontend variables live in `frontend\.env`:

- `VITE_API_BASE_URL`: deployed backend URL

## Database Storage

Local development uses PostgreSQL in Docker through `docker-compose.yml`. Data is stored in the Docker volume `pgdata`, which is local to the machine running Docker.

For a public website, use a hosted PostgreSQL database and set `DATABASE_URL` on the deployed backend. The current schema stores user accounts, decks, and flashcards centrally, with every deck tied to `user_id`.

## Authorization

The current app uses email/password signup and login. Passwords are hashed with bcrypt, and the backend issues JWT access tokens.

Deck and flashcard routes check the logged-in user before returning or modifying data. One user should not be able to list, view, create cards in, or delete another user's deck.

## Deployment Notes

Do not commit `backend\.env`. The Groq key must stay on the backend only. Other websites/users can use AI generation through your deployed API, but they should never receive your raw API key.

To deploy publicly:

- Deploy the backend to a Python web host.
- Deploy PostgreSQL to a managed database host.
- Deploy the frontend to a static hosting provider.
- Set `VITE_API_BASE_URL` to the deployed backend URL.
- Set `FRONTEND_ORIGINS` to the deployed frontend URL.
- Run `alembic upgrade head` against the production database.

Google/Gmail login is not implemented yet. Use Google OAuth/OpenID Connect for real "Sign in with Google"; do not ask for Gmail passwords.
