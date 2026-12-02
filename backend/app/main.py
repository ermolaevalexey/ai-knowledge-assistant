from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import Base, engine, get_db
from app.api.documents import router as documents_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # При старте приложения автоматически активируем расширение pgvector в БД
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()

app = FastAPI(title="AI Knowledge Assistant", lifespan=lifespan)
app.include_router(documents_router)

@app.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    result = await db.execute(text("SELECT 1"))
    return {"status": "ok", "db": result.scalar()}
