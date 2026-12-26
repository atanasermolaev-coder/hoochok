FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 KRUCHOK_ROOT=/app
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr libglib2.0-0 libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements-lock.txt ./
RUN pip install --no-cache-dir -r requirements-lock.txt
COPY pyproject.toml requirements.txt ./
COPY src ./src
RUN pip install --no-cache-dir --no-deps .
COPY models ./models
COPY web/dist ./web/dist
COPY demo ./demo
COPY extension/dist ./extension/dist
COPY extension/dist-firefox ./extension/dist-firefox
RUN useradd --system --uid 10001 --create-home kruchok
USER 10001
EXPOSE 8000
CMD ["python","-m","uvicorn","kruchok.api:app","--host","0.0.0.0","--port","8000","--no-access-log"]
