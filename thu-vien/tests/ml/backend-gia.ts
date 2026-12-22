import * as tf from '@tensorflow/tfjs';
import type { TenBackend } from '../../src/ml/backend.js';

/**
 * Trong Node chỉ có WASM chạy thật; WebGPU, WebGL chưa đăng ký. Để thử các đường lỗi, test đăng ký
 * backend giả mượn backend CPU của TF.js dưới tên `webgpu` hoặc `webgl`.
 */
export type KieuGia = 'khoi-tao-loi' | 'khoi-tao-cham' | 'dung' | 'tinh-sai' | 'tinh-loi' | 'treo';

const donDep: Array<() => void> = [];

/** Gọi trong afterEach, sau datLaiLopMl(). */
export function donBackendGia(): void {
  while (donDep.length > 0) donDep.pop()?.();
}

export function dangKyBackendGia(ten: TenBackend, kieu: KieuGia): void {
  const nhaMayCpu = tf.findBackendFactory('cpu');
  if (nhaMayCpu === null) throw new Error('Thiếu backend cpu');
  const kernelCu = tf.getKernelsForBackend(ten);
  for (const k of kernelCu) tf.unregisterKernel(k.kernelName, ten);
  if (kieu !== 'tinh-loi') {
    for (const k of tf.getKernelsForBackend('cpu')) tf.registerKernel({ ...k, backendName: ten });
  }
  if (kieu === 'tinh-sai') {
    tf.unregisterKernel('BatchMatMul', ten);
    tf.registerKernel({
      kernelName: 'BatchMatMul',
      backendName: ten,
      kernelFunc: ({ backend }) =>
        (backend as tf.KernelBackend & { makeTensorInfo: (s: number[], d: string, v: Float32Array) => tf.TensorInfo })
          .makeTensorInfo([2, 2], 'float32', new Float32Array(4)),
    });
  }
  tf.registerBackend(ten, () => {
    if (kieu === 'khoi-tao-loi') throw new Error('giả: không có GPU');
    // Như WebGPU chờ requestAdapter: khởi tạo bất đồng bộ, xong sau 150 ms.
    if (kieu === 'khoi-tao-cham') {
      return new Promise<tf.KernelBackend>((xong) => setTimeout(() => xong(nhaMayCpu()), 150));
    }
    const b = nhaMayCpu() as tf.KernelBackend;
    if (kieu === 'treo') b.read = () => new Promise(() => undefined);
    return b;
  });
  donDep.push(() => {
    tf.removeBackend(ten);
    for (const k of tf.getKernelsForBackend(ten)) tf.unregisterKernel(k.kernelName, ten);
    for (const k of kernelCu) tf.registerKernel(k);
  });
}
