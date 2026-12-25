#!/usr/bin/env bash
# Tạo chứng chỉ HTTPS tự ký để thử cụm trên máy (3.3, P57). Máy chủ thật dùng chứng chỉ thật, đặt vào HLM_THU_MUC_CHUNG_CHI.
set -euo pipefail
thu_muc="$(dirname "$0")/chung-chi"
mkdir -p "$thu_muc"
MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:2048 -nodes -days 30 \
  -keyout "$thu_muc/key.pem" -out "$thu_muc/cert.pem" \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
echo "Đã tạo $thu_muc/cert.pem và key.pem (tự ký, 30 ngày)."
