"""Khởi động FastAPI. Chạy: `uvicorn app.main:tao_app_tu_moi_truong --factory` (đọc biến môi trường, xem .env.example).

Không mở trang tài liệu tự sinh; lỗi nào cũng trả {"ma", "thongBao"} bằng tiếng Việt, không lộ đường dẫn,
không chép lại nội dung request (quy tắc 7).
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.api.du_an import tao_router
from app.api.loi import LoiApi
from app.cau_hinh import CauHinh, doc_cau_hinh
from app.luu_tru import KhoDuAn, KhoFile
from app.luu_tru.file_dia import KhoFileDia
from app.luu_tru.postgres import KhoDuAnPostgres


def _tra_loi(trang_thai: int, ma: str, thong_bao: str) -> JSONResponse:
    return JSONResponse(status_code=trang_thai, content={"ma": ma, "thongBao": thong_bao})


def tao_app(cau_hinh: CauHinh, kho_du_an: KhoDuAn, kho_file: KhoFile) -> FastAPI:
    app = FastAPI(title="Lưu bài Huấn luyện máy", docs_url=None, redoc_url=None, openapi_url=None)
    app.include_router(tao_router(cau_hinh, kho_du_an, kho_file))

    @app.exception_handler(LoiApi)
    async def _loi_api(_: Request, loi: LoiApi) -> JSONResponse:
        return _tra_loi(loi.trang_thai, loi.ma, loi.thong_bao)

    @app.exception_handler(RequestValidationError)
    async def _loi_dau_vao(_: Request, __: RequestValidationError) -> JSONResponse:
        return _tra_loi(422, "UC-S1", "Yêu cầu không đúng dạng.")

    @app.exception_handler(HTTPException)
    async def _loi_http(_: Request, loi: HTTPException) -> JSONResponse:
        if loi.status_code == 404:
            return _tra_loi(404, "UC-S1", "Không có đường dẫn này.")
        if loi.status_code == 405:
            return _tra_loi(405, "UC-S1", "Đường dẫn này không nhận cách gọi đó.")
        return _tra_loi(loi.status_code, "UC-S1", "Yêu cầu không xử lý được.")

    @app.exception_handler(Exception)
    async def _loi_la(_: Request, __: Exception) -> JSONResponse:
        return _tra_loi(500, "NOI-BO", "Máy chủ gặp lỗi, hãy thử lại sau.")

    return app


def tao_app_tu_moi_truong() -> FastAPI:
    cau_hinh = doc_cau_hinh()
    kho_file = KhoFileDia(cau_hinh.thu_muc_file, cau_hinh.cho_trong_toi_thieu)
    return tao_app(cau_hinh, KhoDuAnPostgres(cau_hinh.database_url), kho_file)
