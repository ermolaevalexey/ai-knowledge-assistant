import json
from typing import AsyncGenerator
import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.models.document import Chunk, Document
from app.services.embedder import get_embedded

async def search_similar_chunks(db: AsyncSession, question: str, top_k: int = 3) -> list[dict]:
    question_vector = await get_embedded(question)

    # Ищем самые близкие фрагменты по косинусному расстоянию и джойним имя файла
    stmt = (
        select(Chunk, Document.filename)
        .join(Document, Chunk.document_id == Document.id)
        .where(Document.status == "ready")
        .order_by(Chunk.embedding.cosine_distance(question_vector))
        .limit(top_k)
    )

    result = await db.execute(stmt)
    rows = result.all()

    return [
        {
            "chunk_id": chunk.id,
            "document_id": chunk.document_id,
            "filename": filename,
            "page_number": chunk.page_number,
            "content": chunk.content,
        }
        for chunk, filename in rows
    ]

async def stream_rag_answer(
    db: AsyncSession, question: str, top_k: int = 3
) -> AsyncGenerator[str, None]:
    # 1. Находим релевантные куски текста в БД
    sources = await search_similar_chunks(db, question, top_k)

    # 2. Первым SSE-событием сразу отдаём фронтенду источники для отображения цитат
    yield f"data: {json.dumps({'type': 'sources', 'sources': sources}, ensure_ascii=False)}\n\n"

    if not sources:
        yield f"data: {json.dumps({'type': 'token', 'content': 'В базе знаний пока нет загруженных документов.'}, ensure_ascii=False)}\n\n"
        yield f"data: {json.dumps({'type': 'done'})}\n\n"
        return

    # 3. Собираем контекст и системный промпт (защита от галлюцинаций)
    context_text = "\n\n---\n\n".join(
        [f"Источник: {s['filename']} (стр. {s['page_number']})\nТекст: {s['content']}" for s in sources]
    )

    system_prompt = (
        "Ты — полезный AI-ассистент по базе знаний. Отвечай на вопрос пользователя СТРОГО на основе "
        "предоставленного ниже контекста. Если ответа в контексте нет, честно скажи, что в документах "
        "этой информации нет — не выдумывай факты. Отвечай на русском языке, структурированно и по делу."
    )

    user_prompt = f"Контекст из документов:\n{context_text}\n\nВопрос пользователя: {question}"

    # 4. Запрашиваем стриминг у Ollama и пересылаем каждый токен клиенту
    async with httpx.AsyncClient(timeout=120.0) as client:
        async with client.stream(
            "POST",
            f"{settings.OLLAMA_BASE_URL}/api/chat",
            json={
                "model": settings.OLLAMA_MODEL,
                "messages": [
                    {"role": "system", "cotent": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                "stream": True,
                "options": {"temperature": 0.2} # Низкая температура снижает фантазии модели
            }
        ) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line:
                    continue
                data = json.loads(line)
                token = data.get("message", {}).get("content", "")
                if token:
                    yield f"data: {json.dumps({'type': 'token', 'content': token}, ensure_ascii=False)}\n\n"
                if data.get("done"):
                    break
                    
    yield f"data: {json.dumps({'type': 'done'})}\n\n"