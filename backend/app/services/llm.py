import json
import re
from typing import AsyncGenerator
import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.models.document import Chunk, Document
from app.services.embedder import get_embedding
from app.schemas.chat import SourceChunkOut

async def search_similar_chunks(db: AsyncSession, question: str, top_k: int = 6, document_id: int | None = None) -> list[dict]:
    found_years = [int(y) for y in re.findall(r"\b(?:19|20)\d{2}\b", question)]

    # Базовое условие фильтрации (все готовые документы или один выбранный)
    base_filters = [Document.status == "ready"]
    if document_id is not None:
        base_filters.append(Document.id == document_id)

    # Если в вопросе указаны конкретные годы — ищем строго по разметке периодов в шапке чанка
    if found_years:
        target_years = (
            [str(y) for y in range(min(found_years), max(found_years) + 1)]
            if len(found_years) >= 2
            else [str(found_years[0])]
        )
        rows = []
        seen_ids = set()
        for year in target_years:
            stmt = (
                select(Chunk, Document.filename)
                .join(Document, Chunk.document_id == Document.id)
                .where(
                    *base_filters,
                    # Ищем год именно в первой строке (шапке), а не по всему тексту!
                    Chunk.content.ilike(f"[ОПЫТ РАБОТЫ%Год%{year}%"),
                )
            )
            for chunk, filename in (await db.execute(stmt)).all():
                if chunk.id not in seen_ids:
                    rows.append((chunk, filename))
                    seen_ids.add(chunk.id)

        if rows:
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

    # Для всех остальных вопросов (без конкретных лет) используем стандартный векторный поиск
    question_vector = await get_embedding(question, is_query=True)
    vector_stmt = (
        select(Chunk, Document.filename)
        .join(Document, Chunk.document_id == Document.id)
        .where(Document.status == "ready")
        .order_by(Chunk.embedding.cosine_distance(question_vector))
        .limit(top_k)
    )
    rows = (await db.execute(vector_stmt)).all()

    return [
        SourceChunkOut(
            chunk_id=chunk.id,
            document_id=chunk.document_id,
            filename=filename,
            page_number=chunk.page_number,
            content=chunk.content,
        )
        for chunk, filename in rows
    ]

async def stream_rag_answer(
        db: AsyncSession, question: str, top_k: int = 6
) -> AsyncGenerator[str, None]:
    sources = await search_similar_chunks(db, question, top_k)
    serialized_sources = [s.model_dump(by_alias=True) for s in sources]
    yield f"data: {json.dumps({'type': 'sources', 'sources': serialized_sources}, ensure_ascii=False)}\n\n"

    if not sources:
        yield f"data: {json.dumps({'type': 'token', 'content': 'В базе знаний пока нет загруженных документов.'}, ensure_ascii=False)}\n\n"
        yield f"data: {json.dumps({'type': 'done'})}\n\n"
        return

    context_text = "\n\n---\n\n".join(
        [f"Источник: {s.filename} (стр. {s.page_number})\nТекст: {s.content}" for s in sources]
    )

    system_prompt = (
        "Ты — точный аналитик документов. Отвечай на вопрос СТРОГО по предоставленным фрагментам текста.\n"
        "ПРАВИЛА РАБОТЫ С ДАТАМИ И РЕЗЮМЕ:\n"
        "1. В резюме период работы (месяц и год) относится ТОЛЬКО к той компании и должности, "
        "которые идут непосредственно рядом с этим периодом.\n"
        "2. Никогда не переноси даты с одного места работы на другое.\n"
        "3. Если в фрагменте указан только период без названия компании (или наоборот), прямо напиши об этом.\n"
        "4. Если точного ответа нет в тексте — напиши «В документах нет этой информации». Не додумывай."
    )

    user_prompt = f"Контекст из документов:\n{context_text}\n\nВопрос пользователя: {question}"

    async with httpx.AsyncClient(timeout=120.0) as client:
        async with client.stream(
                "POST",
                f"{settings.OLLAMA_BASE_URL}/api/chat",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "stream": True,
                    "options": {
                        "temperature": 0.2,
                        "num_ctx": 4096,
                    },
                },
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
