import asyncio
import queue
from typing import AsyncGenerator

class DocumentEventBroker:
    def __init__(self):
        self._subscribers: set[asyncio.Queue] = set()

    async def publish(self, event: dict):
        # Рассылаем обновление всем подключённым вкладкам браузера
        for queue in list(self._subscribers):
            await queue.put(event)

    async def subscribe(self) -> AsyncGenerator[dict, None]:
        queue: asyncio.Queue = asyncio.Queue()
        self._subscribers.add(queue)
        try:
            while True:
                event = await queue.get()
                yield event
        finally:
            self._subscribers.remove(queue)

doc_event_broker = DocumentEventBroker()