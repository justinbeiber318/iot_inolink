# Backend lưu bài (3.3, P57). Chạy bằng người dùng không phải root, không ghi access log (mã bài nằm trong đường dẫn, P47).
FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
# constraints.txt khóa cả gói phụ (starlette, pydantic, anyio...) đúng bản đã chạy test.
COPY requirements.txt constraints.txt ./
RUN pip install --no-cache-dir -r requirements.txt -c constraints.txt
COPY app ./app
RUN useradd --create-home --uid 10001 hlm && mkdir -p /du-lieu/hlm && chown -R hlm:hlm /du-lieu
USER hlm
EXPOSE 8000
CMD ["uvicorn", "app.main:tao_app_tu_moi_truong", "--factory", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
