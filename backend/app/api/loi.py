"""Lỗi trả về cho server thật: mã và câu tiếng Việt, không lộ đường dẫn hay nội dung file."""


class LoiApi(Exception):
    def __init__(self, trang_thai: int, ma: str, thong_bao: str) -> None:
        super().__init__(ma)
        self.trang_thai = trang_thai
        self.ma = ma
        self.thong_bao = thong_bao


def khong_co_bai() -> LoiApi:
    return LoiApi(404, "UC-S1", "Không có bài này.")
