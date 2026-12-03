from app.schemas.base import CamelModel
from pydantic import BaseModel, Field

class ChatRequest(CamelModel):
    question: str = Field(..., min_length=1, max_length=2000)
    top_k: int = Field(default=6, ge=1, le=10)
    document_id: int | None = Field(default=None, description="ID конкретного документа для сужения контекста")

class SourceChunkOut(CamelModel):
    chunk_id: int
    document_id: int
    filename: str
    page_number: int
    content: str