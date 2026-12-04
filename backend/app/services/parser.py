import io
import re
from pypdf import PdfReader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from sqlalchemy import select
from app.core.database import async_session_maker
from app.models.document import Chunk, Document
from app.services.embedder import get_embedding
from app.core.events import doc_event_broker

# Поиск начала периода работы в формате HH.ru (учитываем любые тире и переносы)
PERIOD_PATTERN = re.compile(
    r"(?=(?:Январь|Февраль|Март|Апрель|Май|Июнь|Июль|Август|Сентябрь|Октябрь|Ноябрь|Декабрь)\s+\d{4}\s*[—–\-−])"
)

def clean_hh_text(text: str) -> str:
    text = re.sub(r".*Резюме обновлено.*\n?", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()

async def process_pdf_background(document_id: int, file_bytes: bytes):
    async with async_session_maker() as db:
        try:
            reader = PdfReader(io.BytesIO(file_bytes))

            pages_text = []
            for page_idx, page in enumerate(reader.pages, start=1):
                raw = clean_hh_text(page.extract_text() or "")
                if raw:
                    pages_text.append(f"[Страница {page_idx}]\n{raw}")

            full_text = "\n\n".join(pages_text)
            # Отрезаем раздел "Образование" в конце резюме, чтобы годы выпуска не мешались с опытом работы
            full_text = re.split(r"\nОбразование\b", full_text, maxsplit=1)[0]

            raw_blocks = PERIOD_PATTERN.split(full_text)
            if not raw_blocks or all(not b.strip() for b in raw_blocks):
                raw_blocks = [full_text]

            fallback_splitter = RecursiveCharacterTextSplitter(
                chunk_size=1500,
                chunk_overlap=200,
            )

            for block in raw_blocks:
                block = block.strip()
                if not block:
                    continue

                page_match = re.search(r"\[Страница (\d+)\]", block)
                page_num = int(page_match.group(1)) if page_match else 1

                # Размечаем годы работы в начале блока для точного поиска по интервалам
                header_years = [int(y) for y in re.findall(r"\b(?:19|20)\d{2}\b", block[:60])]
                if len(header_years) >= 2:
                    all_years = ", ".join(str(y) for y in range(min(header_years), max(header_years) + 1))
                    block = f"[ОПЫТ РАБОТЫ | Годы: {all_years}]\n{block}"
                elif len(header_years) == 1:
                    block = f"[ОПЫТ РАБОТЫ | Год: {header_years[0]}]\n{block}"

                sub_chunks = [block] if len(block) <= 2000 else fallback_splitter.split_text(block)

                for chunk_str in sub_chunks:
                    vector = await get_embedding(chunk_str)
                    db.add(
                        Chunk(
                            document_id=document_id,
                            content=chunk_str,
                            page_number=page_num,
                            embedding=vector,
                        )
                    )

            result = await db.execute(select(Document).where(Document.id == document_id))
            doc = result.scalar_one()
            doc.status = "ready"
            await db.commit()
            await doc_event_broker.publish({"id": document_id, "status": "ready"})

        except Exception as e:
            await db.rollback()
            result = await db.execute(select(Document).where(Document.id == document_id))
            doc = result.scalar_one_or_none()
            if doc:
                doc.status = "error"
                await db.commit()
                await doc_event_broker.publish({"id": document_id, "status": "error"})
            print(f"Ошибка при обработке документа {document_id}: {e}")
