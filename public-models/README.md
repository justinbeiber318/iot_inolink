# Mô hình nền

Server của mình phát hai thư mục này (NFR-11, P24). Thư viện tải chúng một lần, kiểm mã SHA-256 từng file theo danh sách trong `thu-vien/src/ml/mo-hinh-nen.ts`, rồi lưu đệm trên máy học sinh. Không đưa vào file `.hlm` (BR-X01). File `.bin` đi qua Git LFS (`.gitattributes`).

| Mã (`baseModel`) | Thư mục | Nguồn | Đầu vào | Đặc trưng |
| --- | --- | --- | --- | --- |
| `mobilenet-v2-1.0-224` | `mobilenet-v2-1.0-224/` | Kaggle `google/mobilenet-v2/tfJs/100-224-feature-vector/3` | ảnh `[n, 224, 224, 3]`, điểm ảnh từ 0 đến 1 | 1.280 số (P18) |
| `yamnet-v1` | `yamnet-v1/` | Kaggle `google/yamnet/tfJs/tfjs/1` | sóng âm 16 kHz mono, một chiều | đầu ra thứ 2: 1.024 số mỗi khung 0,96 giây, các khung cách nhau 0,48 giây |

Giấy phép của cả hai: Apache 2.0 (Google). Tải ngày 22/12/2026 bằng:

```bash
curl -L -o mobilenet.tgz https://www.kaggle.com/api/v1/models/google/mobilenet-v2/tfJs/100-224-feature-vector/3/download
curl -L -o yamnet.tgz    https://www.kaggle.com/api/v1/models/google/yamnet/tfJs/tfjs/1/download
```

SHA-256 của file nén lúc tải: `mobilenet.tgz` a619a1f3417bfcc6bac47b535ec7d45273192cd163af69d96b3280fb620a749d, `yamnet.tgz` 604467f7ce0900a27a05f274c7e7a46effbb936788a7cee84648238de5c97c82.

Đổi hay thêm mô hình: đặt vào **thư mục mới** (tên mới), thêm mã băm vào `mo-hinh-nen.ts`, ghi một dòng P trong `docs/QUYET-DINH.md`. Không ghi đè file cũ, vì máy học sinh đã lưu đệm theo đường dẫn.
