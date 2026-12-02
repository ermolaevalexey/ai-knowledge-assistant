import io
from pypdf import PdfReader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from sqlalchemy import select
from app.core.database import async_session_maker
from app.models.document import Chunk, Document
from app.services.embedder import get_embedded

async def process_pdf_background(document_id: int, file_bytes: bytes):
    async  with async_session_maker() as db:
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            splitter = RecursiveCharacterTextSplitter(
                chunk_size=1000,
                chunk_overlap=200,
                separators=["\n\n", "\n", ".", " ", ""]
            )

            for page_idx, page in enumerate(reader.pages, start=1):
                raw_text = page.extract_text() or ""
                if not raw_text.strip():
                    continue

                chunks_text = splitter.split_text(raw_text)
                for chunk_str in chunks_text:
                    vector = await get_embedded(chunk_str)
                    db.add(
                        Chunk(
                            document_id=document_id,
                            content=chunk_str,
                            page_number=page_idx,
                            embedding=vector
                        )
                    )

                # Обновляем статус документа на ready
                result = await db.execute(select(Document).where(Document.id == document_id))
                doc = result.scalar_one()
                doc.status = "ready"
                await db.commit()

        except Exception as e:
            await db.rollback()
            result = await db.execute(select(Document).where(Document.id == document_id))
            doc = result.scalar_one_or_none()
            if doc:
                doc.status = "error"
                await db.commit()
            print(f"Error handling document {document_id}: {e}")