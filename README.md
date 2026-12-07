# AI Knowledge & Resume Assistant (RAG)

Полнофункциональный fullstack AI-ассистент для семантического поиска и анализа PDF-документов и резюме с пословным стримингом ответов, отслеживанием статуса обработки файлов в реальном времени и верификацией цитат по страницам.

![demo_1.png](static/demo_1.png) 

![demo_2.png](static/demo_2.png)

[![Видео демо](https://youtu.be/qbQ6rfHgpSUm)](https://youtu.be/qbQ6rfHgpSUm)

## Возможности продукта

*   **Интеллектуальный поиск по документам (RAG):** ответы формируются строго на основе загруженных PDF-файлов с защитой от галлюцинаций и кликабельными ссылками на страницы-источники.
*   **Изоляция контекста (Scoped Context):** поддержка как поиска по всей базе знаний, так и фокусного диалога по одному конкретному документу/резюме (`WHERE document_id = :id` на уровне векторного поиска в `pgvector`).
*   **Пословный стриминг ответов (SSE):** плавный вывод генерации LLM в реальном времени через `ReadableStream` с рендерингом Markdown.
*   **Event-Driven обновление статусов:** отслеживание прогресса фоновой векторизации PDF (`processing` → `ready` / `error`) через Server-Sent Events (`EventSource`) без периодического поллинга.
*   **Интерактивный просмотр источников:** боковая панель (Drawer) с оригинальным фрагментом текста и номером страницы по клику на любую цитату в ответе.

---

## Архитектура системы

```mermaid
graph LR
    UI[React 19 + TypeScript] -->|POST /upload| API[FastAPI Backend]
    UI <-->|SSE: статусы документов| API
    UI <-->|SSE: стрим ответов LLM| API
    API -->|ETL + Метаданные| DB[(PostgreSQL 16 + pgvector)]
    API <-->|Эмбеддинги + Генерация| LLM[Ollama / OpenAI-compatible API]
```

### Стек технологий

*   **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, `react-markdown`, нативные `ReadableStream` и `EventSource`.
*   **Backend:** Python 3.13, FastAPI, SQLAlchemy (async), `asyncpg`, Pydantic v2 (`camelCase` DTO), `pypdf`, `langchain-text-splitters`, `uv`.
*   **Database & AI:** PostgreSQL 16 + `pgvector` (поиск по косинусному расстоянию `<=>`), Ollama (`nomic-embed-text` + `qwen2.5:3b` / любой OpenAI-compatible API).
*   **Infrastructure:** Docker, Docker Compose (multi-stage builds), Nginx reverse proxy.

---

## Ключевые инженерные решения

1.  **Semantic Resume Chunking & Metadata Pre-filtering:**
    Наивный векторный поиск по фиксированным окнам символов часто теряет хронологию в двухколоночных PDF (например, в резюме с HH.ru) и смешивает периоды работы. В проекте реализован семантический сплиттер по границам дат с автоматической разметкой лет в заголовках чанков и предварительной SQL-фильтрацией по метаданным до вызова LLM.
2.  **Асимметричные эмбеддинги (Asymmetric Retrieval):**
    Для повышения релевантности поиска на русском языке используется разделение префиксов `search_document:` при индексации фрагментов и `search_query:` при векторизации вопросов пользователя.
3.  **Real-time Event-Driven UI без поллинга:**
    Фоновая обработка PDF (`BackgroundTasks`) публикует события в in-memory Pub/Sub брокер на базе `asyncio.Queue`, который транслирует изменения в SSE-поток `GET /api/documents/events` (с отключённой буферизацией `X-Accel-Buffering: no` в Nginx).
4.  **Строгая типизация и единые контракты:**
    Внутри Python соблюдается PEP 8 (`snake_case`), а вся внешняя сериализация Pydantic v2 автоматически конвертируется в `camelCase` (`alias_generator=to_camel`) для бесшовной работы с TypeScript-интерфейсами на фронтенде.
5.  **Оптимизация под локальное железо и готовность к облаку:**
    Система настроена для стабильной работы в условиях ограничений памяти (16 ГБ RAM) за счёт квантованных моделей (`qwen2.5:3b`) и ограничения контекстного окна (`num_ctx: 4096`), при этом легко переключается на облачные LLM API через переменные окружения.

---

## Быстрый запуск (Docker Compose)

### 1. Предварительная настройка Ollama (нативно на хосте)
Для использования аппаратного ускорения (Apple Metal / GPU) Ollama запускается нативно на хост-машине:

```bash
# Скачиваем модель эмбеддингов и языковую модель
ollama pull nomic-embed-text
ollama pull qwen2.5:3b
```

*(Для macOS разрешите Ollama принимать подключения от Docker-контейнеров: `launchctl setenv OLLAMA_HOST "0.0.0.0"` и перезапустите приложение).*

### 2. Запуск сервисов
Склонируйте репозиторий, создайте `.env` из шаблона и поднимите контейнеры (`db`, `backend`, `frontend`):

```bash
git clone https://github.com
cd ai-knowledge-assistant

cp .env.example .env
docker compose up --build -d
```

После запуска сервисы доступны по адресам:
*   **Веб-интерфейс (Nginx + React):** `http://localhost:3000`
*   **Интерактивная документация API (Swagger UI):** `http://localhost:8000/docs`

---

## Локальная разработка (без Docker для кода)

```bash
# 1. Поднимаем только PostgreSQL с pgvector
docker compose up -d db

# 2. Запускаем FastAPI с hot-reload
cd backend
uv sync
uv run uvicorn app.main:app --reload

# 3. В отдельном терминале запускаем Vite dev-server
cd frontend
npm install
npm run dev
```

---

## Возможные точки развития (Roadmap)

*   Замена in-memory `DocumentEventBroker` на **Redis Pub/Sub** для горизонтального масштабирования воркеров FastAPI.
*   Добавление **Cross-Encoder Reranker** для переранжирования топ-K результатов перед передачей в LLM.
*   Подключение **Alembic** для версионирования миграций схемы базы данных и HNSW-индексов в `pgvector`.
*   Покрытие критических сценариев поиска и парсинга интеграционными тестами на `pytest`.
