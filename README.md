# AI-Based Quiz and Flashcard Generation System

An AI-powered learning and assessment platform that transforms study materials into interactive quizzes and flashcards. The platform also features multiplayer quiz rooms with real-time participation, leaderboards, host controls, and configurable anti-cheat mechanisms.

**Live Demo:** https://ai-flashcard-frontend.vercel.app/signup  
**GitHub Repository:** https://github.com/ranjitachari5/ai_flashcard

---

## Key Highlights

- AI-powered quiz and flashcard generation from text and PDF documents.
- Multiplayer quiz rooms with real-time communication.
- Configurable anti-cheat mechanisms for maintaining quiz integrity.
- Individualized questions and randomized answer options.
- Server-side answer validation and answer locking.
- Real-time participant monitoring and host alerts.
- Timed assessments with live leaderboards.

---

## Anti-Cheat & Quiz Integrity System

One of the major features of this project is its integrated anti-cheat monitoring system, designed to discourage unauthorized assistance during multiplayer assessments and help hosts identify suspicious activity.

### 1. Fullscreen Enforcement
- Requires participants to enter fullscreen mode when enabled.
- Detects when participants exit fullscreen during an active quiz.
- Records fullscreen exit events and displays warnings.

### 2. Tab-Switch Detection
- Uses browser visibility events to detect when participants switch tabs or minimize the quiz window.
- Records tab visibility changes.
- Tracks repeated tab-switch activity and generates warnings.

### 3. Window Focus Monitoring
- Detects when the browser window loses focus.
- Records focus-loss and focus-restoration events.
- Helps identify attempts to access other applications during an assessment.

### 4. Copy, Cut & Paste Restrictions
- Blocks common copy, cut, and paste keyboard shortcuts in the quiz interface.
- Monitors clipboard-related attempts.
- Reports detected activity to the monitoring system.

### 5. Real-Time Activity Monitoring
- Records participant activity events on the backend.
- Maintains warning counters for each participant.
- Sends real-time alerts to the host through WebSockets.
- Provides participant activity history for host review.

### 6. Host Monitoring & Participant Management
- Displays participant activity and warning information.
- Allows hosts to review individual activity histories.
- Supports removing participants from quiz rooms.
- Provides live participant connection status.

---

## Assessment Integrity Mechanisms

In addition to browser activity monitoring, the platform implements several mechanisms to reduce opportunities for answer sharing.

| Mechanism | Description |
|---|---|
| Question Randomization | Randomizes question order for participants. |
| Option Randomization | Randomizes answer-option order. |
| AI Question Variants | Generates equivalent question variations for different participants. |
| Individualized Question Sets | Assigns participant-specific question sets. |
| Answer Locking | Prevents changes after an answer is confirmed. |
| Controlled Answer Disclosure | Controls when correct answers and explanations are revealed. |
| Server-Side Timer | Maintains quiz timing and automatically finishes expired sessions. |
| Answer Persistence | Preserves submitted answers and room state across refreshes. |

### How the Monitoring Works

1. A participant joins a multiplayer quiz room.
2. The application monitors configured browser activity.
3. Detected events are reported to the backend.
4. The backend records activity and updates warning counters.
5. Hosts receive alerts and can review participant activity.
6. The host can take appropriate action when suspicious activity is identified.

> **Note:** Browser-based anti-cheat mechanisms are deterrents, not guarantees against cheating. Fullscreen, focus, visibility, and clipboard monitoring depend on browser capabilities and cannot prevent every form of unauthorized assistance, such as using another device.

---

## Core Features

### AI-Powered Quiz Generation
- Generate multiple-choice questions from text and PDF documents.
- Select the number of questions and difficulty level.
- Validate answers and display explanations.
- View final quiz scores.

### AI Flashcard Generation
- Generate flashcards from study materials.
- Create and save flashcard decks.
- Review generated flashcards for learning and revision.

### Multiplayer Quiz Rooms
- Create and host multiplayer quiz rooms.
- Join using a room code or shareable link.
- Real-time participant updates.
- Timed multiplayer assessments.
- Live leaderboard and score tracking.
- Host controls to start, pause, lock, and finish quizzes.
- Post-quiz answer review.

### Authentication
- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- User-specific flashcard and quiz data.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, JavaScript |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Database Migrations | Alembic |
| Authentication | JWT, bcrypt |
| AI Integration | Groq API |
| Real-Time Communication | WebSockets |
| Deployment | Vercel, Render |
| Containerization | Docker, Docker Compose |

---

## System Architecture

The application follows a full-stack architecture:

**Frontend**
- React-based user interface.
- Handles quiz interaction, flashcards, authentication, and multiplayer rooms.
- Communicates with the backend through REST APIs and WebSockets.

**Backend**
- FastAPI handles API requests and business logic.
- Validates quiz submissions and participant actions.
- Manages room state, timers, answer locking, and activity monitoring.

**Database**
- PostgreSQL stores user accounts, flashcard decks, quizzes, multiplayer rooms, participant records, answers, and activity events.

**AI Integration**
- Groq API is used to generate quizzes, flashcards, and question variations from learning materials.

---

## Local Installation and Setup

### Prerequisites

- Python 3.12
- Node.js
- Docker Desktop
- Groq API Key

### Quick Start (Windows)

Clone the repository:

\`\`\`bash
git clone https://github.com/ranjitachari5/ai_flashcard.git
cd ai_flashcard
\`\`\`

Run the setup script:

\`\`\`powershell
.\run.ps1
\`\`\`

The script helps install dependencies, configure the local environment, start PostgreSQL, run database migrations, and launch the application.

If PowerShell blocks script execution:

\`\`\`powershell
powershell -ExecutionPolicy Bypass -File .\run.ps1
\`\`\`

### Manual Installation

Install dependencies and configure the project:

\`\`\`powershell
.\install.ps1
\`\`\`

Configure the environment variables in the backend environment file, including your Groq API key and JWT secret.

Start the application:

\`\`\`powershell
.\start.ps1
\`\`\`

### Local Application URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:8000 |
| API Documentation | http://localhost:8000/docs |

---

## Environment Variables

Configure the backend environment file:

| Variable | Description |
|---|---|
| DATABASE_URL | PostgreSQL database connection |
| JWT_SECRET | Secret used for JWT authentication |
| GROQ_API_KEY | Groq API key |
| GROQ_MODEL | AI model identifier |
| FRONTEND_ORIGINS | Allowed frontend origins |

Configure the frontend environment file:

| Variable | Description |
|---|---|
| VITE_API_BASE_URL | Backend API base URL |

**Important:** Never commit API keys, passwords, JWT secrets, or environment files containing sensitive credentials.

---

## Future Enhancements

- Advanced quiz analytics and performance reports.
- More configurable assessment-integrity policies.
- Improved monitoring and suspicious-activity analysis.
- Additional AI-generated learning and revision tools.
- Enhanced accessibility and mobile experience.

---

## Project Objective

The objective of this project is to make AI-powered learning more accessible while providing an interactive assessment environment. By combining AI-generated learning materials, multiplayer assessments, and browser-based quiz-integrity monitoring, the platform aims to improve both learning and assessment experiences.

---

**Developed as an AI-powered learning and assessment platform using React, FastAPI, PostgreSQL, and Groq API.**
