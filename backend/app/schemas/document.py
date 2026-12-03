from datetime import datetime
from pydantic import Field
from app.schemas.base import CamelModel

class DocumentOut(CamelModel):
    id: int
    filename: str = Field(alias="fileName")
    status: str
    created_at: datetime