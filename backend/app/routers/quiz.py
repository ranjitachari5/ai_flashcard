import json
import os
from fastapi import APIRouter, Depends, HTTPException, status
from openai import OpenAI
from dotenv import load_dotenv

from app import models, schemas
from app.dependencies import get_current_user
from app.rate_limit import rate_limit

load_dotenv()

router = APIRouter(prefix="/quiz", tags=["Quiz Generation"])


def _get_groq_client() -> tuple[OpenAI, str]:
    api_key = os.getenv("GROQ_API_KEY")
    model_name = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant")
    if not api_key or api_key.strip() == "":
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Groq API client is not configured. Please set GROQ_API_KEY in .env",
        )
    client = OpenAI(base_url="https://api.groq.com/openai/v1", api_key=api_key)
    return client, model_name


def generate_quiz_from_ai(text: str, count: int, difficulty: str) -> dict:
    """Call Groq LLM to generate a structured multiple-choice quiz from source text."""
    client, model_name = _get_groq_client()

    system_prompt = (
        "You are an expert educational assessment generator.\n"
        f"Generate exactly {count} {difficulty}-difficulty multiple-choice questions based ONLY on the provided text.\n"
        "Each question must have exactly 4 distinct options, a 0-based correct_index (0-3), and a brief 1-2 sentence explanation.\n"
        "You MUST respond with a valid JSON object matching this schema:\n"
        "{\n"
        '  "questions": [\n'
        "    {\n"
        '      "question": "Clear question text",\n'
        '      "options": ["Option A", "Option B", "Option C", "Option D"],\n'
        '      "correct_index": 0,\n'
        '      "explanation": "Concise explanation of the correct answer."\n'
        "    }\n"
        "  ]\n"
        "}\n"
        "Ensure valid JSON only. No markdown code fences or extra commentary."
    )

    user_prompt = f"Generate {count} {difficulty} multiple-choice questions from this text:\n---\n{text}\n---"

    for attempt in range(2):
        try:
            response = client.chat.completions.create(
                model=model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.3,
            )
            content = response.choices[0].message.content
            data = json.loads(content)
            validated = schemas.QuizResponse(**data)
            return validated.model_dump()
        except Exception as e:
            if attempt == 1:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Quiz generation failed to produce valid structured output: {str(e)}",
                )
    return {"questions": []}


@router.post(
    "/generate",
    response_model=schemas.QuizResponse,
    dependencies=[Depends(rate_limit("ai_generate_quiz", max_requests=10, window_seconds=60))],
)
def generate_quiz(
    request_data: schemas.GenerateQuizRequest,
    current_user: models.User = Depends(get_current_user),
):
    """Generate a multiple-choice quiz from source text or extracted PDF text."""
    _ = current_user
    return generate_quiz_from_ai(
        text=request_data.text,
        count=request_data.count,
        difficulty=request_data.difficulty,
    )


def generate_question_variants(questions: list[dict], difficulty: str, variants_per_question: int = 2) -> list[list[dict]]:
    """
    Generate equivalent alternate versions for each base question using Groq.
    Falls back gracefully to [base_question] if AI generation fails.
    """
    if not questions:
        return []

    try:
        client, model_name = _get_groq_client()
    except HTTPException:
        return [[q] for q in questions]

    pool: list[list[dict]] = []
    for base_q in questions:
        q_variants = [base_q]
        try:
            system_prompt = (
                "You are an expert educational assessment author.\n"
                f"Create {variants_per_question} equivalent {difficulty}-difficulty multiple-choice variants "
                "of the given question. Each variant must test the exact same concept and learning objective, "
                "with comparable difficulty, using different scenarios, numbers, or wording.\n"
                "Each variant must have exactly 4 distinct options, a 0-based correct_index (0-3), and a brief explanation.\n"
                'Respond with valid JSON matching: {"questions": [{"question": "...", "options": ["...", "...", "...", "..."], "correct_index": 0, "explanation": "..."}]}'
            )
            user_prompt = (
                f"Base question: {base_q['question']}\n"
                f"Options: {json.dumps(base_q['options'])}\n"
                f"Correct index: {base_q['correct_index']}"
            )
            response = client.chat.completions.create(
                model=model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.4,
            )
            data = json.loads(response.choices[0].message.content)
            validated = schemas.QuizResponse(**data)
            for v in validated.questions:
                q_variants.append(v.model_dump())
        except Exception:
            # Fallback safely to the base question if variant generation fails
            pass
        pool.append(q_variants)

    return pool
