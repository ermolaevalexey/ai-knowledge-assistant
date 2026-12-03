import httpx
from app.core.config import settings

async def get_embedding(text: str, is_query: bool = False) -> list[float]:
    prefix = "search_query: " if is_query else "search_document: "
    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            f"{settings.OLLAMA_BASE_URL}/api/embeddings",
            json={"model": "nomic-embed-text", "prompt": f"{prefix}{text}"},
        )
        response.raise_for_status()
        return response.json()["embedding"]
