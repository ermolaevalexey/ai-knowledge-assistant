FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim

WORKDIR /app

# Увеличиваем таймаут до 300 сек и ограничиваем параллельные закачки до 2, чтобы не рвало соединение
ENV UV_HTTP_TIMEOUT=300
ENV UV_CONCURRENT_DOWNLOADS=2

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY app ./app

EXPOSE 8000

CMD ["uv", "run", "--no-sync", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
