FROM python:3.12-slim

WORKDIR /app

COPY server.py db.py auth.py ./
COPY public ./public

ENV LIFEOS_HOST=0.0.0.0 \
    LIFEOS_PORT=8787 \
    LIFEOS_DATA_DIR=/data \
    PYTHONUNBUFFERED=1

VOLUME ["/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8787/health')" || exit 1

CMD ["python3", "server.py"]
