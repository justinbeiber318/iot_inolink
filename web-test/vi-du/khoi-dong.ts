// vi-du/khoi-dong.ts: gọi một lần khi mở trang.
import { caiDatMoHinhNen, kiemTraCauHinhMay, napMoHinhNen } from '@huan-luyen-may/thu-vien';

export async function khoiDong(): Promise<boolean> {
  // Chỉ cần khi không phát mô hình nền ở /mo-hinh-nen/ (mặc định).
  caiDatMoHinhNen({ duongDanGoc: '/mo-hinh-nen/' });

  // Thử WebGPU → WebGL → WASM bằng một phép tính thật. Không bao giờ ném lỗi.
  const may = await kiemTraCauHinhMay({ duongDanWasm: '/tfjs-wasm/' });
  if (!may.duDieuKien) {
    for (const l of may.loi) console.warn(l.ma, l.thongBao);
    return false;
  }
  // may.khaNang.camera / micro / tuLuu: ẩn nút không dùng được. may.canhBao: nhắc học sinh.
  return true;
}

/** Gọi khi học sinh mở Nhìn hay Chia nhóm ảnh (MobileNet), hoặc Nghe (YAMNet): tải sớm, có thanh tiến độ. */
export async function taiTruocMoHinhNen(chucNang: 'nhin' | 'nghe', dung: AbortSignal): Promise<void> {
  const ma = chucNang === 'nhin' ? 'mobilenet-v2-1.0-224' : 'yamnet-v1';
  const ket = await napMoHinhNen(ma, {
    tinHieuDung: dung,
    khiCoTienTrien: (p) => console.log(`${p.buoc}/${p.tongBuoc} ${p.moTa}`),
  });
  console.log(ket.tuBoDem ? 'Lấy từ bộ đệm trên máy' : `Đã tải ${ket.soByte} byte`);
}
