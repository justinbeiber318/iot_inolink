## 8. Dạy máy tự chơi

Một chiếc xe robot trên bàn cờ tự thử sai: tới đích được thưởng, đâm vật cản bị trừ điểm. Sau vài chục lượt, xe tự tìm ra đường. Kiểu học: học tăng cường, thuật toán Q-learning.

**Cách máy học:**

- Xe là **tác tử (agent)**. Ô xe đang đứng là **trạng thái (state)**. Đi lên / xuống / trái / phải là **hành động (action)**. Điểm cộng trừ là **phần thưởng (reward)**.

- **Q-table** là cuốn sổ ghi, với mỗi ô và mỗi hướng, “đi hướng này từ ô này thì về lâu dài được bao nhiêu điểm”. Ban đầu toàn số 0, sau mỗi bước xe cập nhật lại.

- **Lượt (episode):** một lần chơi từ lúc xuất phát đến khi tới đích, đâm vật cản hoặc hết số bước.

- **Độ tò mò (epsilon):** xác suất xe đi bừa để khám phá đường mới, giảm dần theo số lượt.

- **Tốc độ học (alpha):** mức xe tin kinh nghiệm mới so với điều đã ghi trong sổ.

### 8.1 Đặc tả use case chính

| Mục            | Nội dung                                                          |
|----------------|-------------------------------------------------------------------|
| Use case       | UC-C3 Huấn luyện xe, nối tiếp UC-C5 Cho xe chạy thử               |
| Tác nhân       | Học sinh                                                          |
| Tiền điều kiện | Không có (không cần camera, micro hay file)                       |
| Hậu điều kiện  | Q-table cùng bàn cờ và luật thưởng phạt được tự lưu vào IndexedDB |

**Luồng chính:**

1.  Học sinh chọn kích thước lưới, kéo thả xe, đích và vật cản (UC-C1).

2.  Học sinh giữ hoặc sửa luật thưởng phạt (UC-C2).

3.  Học sinh chỉnh độ tò mò, tốc độ học, số lượt, rồi bấm Huấn luyện.

4.  Hệ thống kiểm tra bàn cờ (UC-K1): có xe, có đích, tồn tại đường đi tới đích.

5.  Hệ thống chạy từng lượt: xe chọn hướng, nhận điểm, cập nhật Q-table. Hoạt ảnh xe chạy và biểu đồ tổng điểm mỗi lượt cập nhật liên tục. Có nút tua nhanh, tạm dừng, dừng.

6.  Học sinh mở Xem bản đồ trí nhớ (UC-C4): mỗi ô hiện mũi tên hướng có điểm cao nhất.

7.  Học sinh bấm Chạy thử (UC-C5): xe đi theo sổ, không còn đi bừa.

**Luồng ngoại lệ:**

- 4a. Không có đường tới đích: báo và tô các vật cản đang chặn.

- 7a. Học sinh đổi vị trí vật cản sau khi huấn luyện: cảnh báo sổ cũ không còn đúng, gợi ý huấn luyện tiếp. Đây là tình huống có chủ đích để học sinh thấy máy phải học lại.

### 8.2 Workflow

![Workflow Dạy máy tự chơi · 2 làn, 3 điểm quyết định, vòng lặp theo lượt](hinh/workflow-tu-choi.png)

Workflow Dạy máy tự chơi · 2 làn, 3 điểm quyết định, vòng lặp theo lượt

Vòng lặp bên phải là quá trình học: xe chạy hết lượt này sang lượt khác và cập nhật Q-table sau mỗi bước. Nếu chạy thử mà xe chưa tới đích, học sinh quay lại chỉnh tham số và huấn luyện thêm.

### 8.3 Quy tắc nghiệp vụ

| Mã     | Quy tắc                                                                                                                  |
|--------|--------------------------------------------------------------------------------------------------------------------------|
| BR-C01 | Lưới từ 5×5 đến 10×10 ô (đề xuất)                                                                                        |
| BR-C02 | Bàn cờ có đúng 1 xe và 1 đích                                                                                            |
| BR-C03 | Luật mặc định: tới đích +10, đâm vật cản hoặc ra ngoài bàn −10, mỗi bước −1. Trừ điểm mỗi bước để xe tìm đường ngắn nhất |
| BR-C04 | Mỗi lượt có giới hạn số bước, tránh xe đi vòng mãi                                                                       |
| BR-C05 | Độ tò mò giảm dần sau mỗi lượt; chạy thử luôn dùng độ tò mò bằng 0                                                       |
| BR-C06 | Q-table luôn lưu và xuất cùng bàn cờ và luật, vì sổ chỉ có nghĩa trên đúng bàn cờ đã học                                 |

### 8.4 Tiêu chí nghiệm thu

- ☐ Trên bàn mẫu 6×6 có vật cản, sau khi huấn luyện xe đi đường ngắn nhất khi chạy thử.

- ☐ Hoạt ảnh mượt ở chế độ thường và giao diện vẫn bấm được khi tua nhanh.

- ☐ Bản đồ trí nhớ hiện đúng hướng có điểm cao nhất của từng ô.

- ☐ Xuất rồi nhập lại ở máy khác, xe chạy thử đúng như máy gốc.
