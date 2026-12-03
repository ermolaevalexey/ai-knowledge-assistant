from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.models.document import Document
from app.services.parser import process_pdf_background
from app.schemas.document import DocumentOut

router = APIRouter(prefix="/api/documents", tags=["Documents"])

@router.post("/upload")
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files supported")

    file_bytes = await file.read()
    new_doc = Document(filename=file.filename, status="processing")
    db.add(new_doc)
    await db.commit()
    await db.refresh(new_doc)

    # Запускаем парсинг и векторизацию в фоне, сразу отдавая ответ клиенту
    background_tasks.add_task(process_pdf_background, new_doc.id, file_bytes)

    return {"id": new_doc.id, "filename": new_doc.filename, "status": new_doc.status}

@router.get("/", response_model=list[DocumentOut])
async def list_documents(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Document).order_by(Document.created_at.desc()))
    docs = result.scalars().all()
    return [{"id": d.id, "filename": d.filename, "status": d.status, "created_at": d.created_at} for d in docs]


