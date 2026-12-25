#!/usr/bin/env bash
# Kiểm cụm đang chạy (3.3, P57): HTTPS, mô hình nền, proxy lưu bài gắn khóa, log không có mã bài, backend kín.
# Dùng: may-chu/kiem-tra-cum.sh <cổng https> <cổng http> <file .hlm mẫu>. Thoát khác 0 nếu có mục trượt.
# Script có thử giới hạn ghi (429): chạy lại thì chờ 1–2 phút cho giới hạn hồi lại.
set -uo pipefail
HTTPS=${1:-443}; HTTP=${2:-80}; MAU=${3:-backend/tests/du_lieu/du-doan.hlm}
GOC="https://localhost:$HTTPS"
truot=0
dat() { echo "ĐẠT   $1"; }
truot() { echo "TRƯỢT $1"; truot=1; }
kiem() { if eval "$2"; then dat "$1"; else truot "$1"; fi; }
cd "$(dirname "$0")"/.. || exit 2

ma_http() { curl -sk -o /dev/null -w '%{http_code}' "$@"; }

kiem "NFR-08: HTTP chuyển sang HTTPS (301)" '[ "$(ma_http "http://localhost:$HTTP/abc")" = 301 ]'
kiem "NFR-08: HTTPS trả trang web (200)" '[ "$(ma_http "$GOC/")" = 200 ]'
tieu_de=$(curl -skI "$GOC/")
kiem "HSTS và nosniff có mặt, không lộ phiên bản Nginx" 'grep -qi "strict-transport-security" <<<"$tieu_de" && grep -qi "x-content-type-options: nosniff" <<<"$tieu_de" && ! grep -qiE "^server: nginx/[0-9]" <<<"$tieu_de"'
mo_hinh=public-models/mobilenet-v2-1.0-224/model.json
kiem "NFR-11: phát mô hình nền đúng từng byte" '[ "$(curl -sk "$GOC/mo-hinh-nen/mobilenet-v2-1.0-224/model.json" | sha256sum | cut -d" " -f1)" = "$(sha256sum < "$mo_hinh" | cut -d" " -f1)" ]'
# Đường dẫn có .. được Nginx chuẩn hóa (thành /etc/passwd, rơi về trang web): không bao giờ ra tệp hệ thống.
kiem "Không liệt kê thư mục mô hình, không phát README, không đi ra ngoài" '[ "$(ma_http "$GOC/mo-hinh-nen/")" = 404 ] && [ "$(ma_http "$GOC/mo-hinh-nen/README.md")" = 404 ] && ! curl -sk --path-as-is "$GOC/mo-hinh-nen/../../../../etc/passwd" | grep -q "root:"'

tl=$(curl -sk -X POST -H 'Content-Type: application/octet-stream' -H 'X-API-Key: khoa-gia-cua-trinh-duyet' --data-binary "@$MAU" "$GOC/api/luu-bai/v1/projects")
ma=$(sed -n 's/.*"id":"\([A-Za-z0-9_-]\{32\}\)".*/\1/p' <<<"$tl")
kiem "P56: lưu bài qua Nginx (khóa trình duyệt tự gửi bị ghi đè bằng khóa thật)" '[ -n "$ma" ]'
kiem "UC-S1: mở lại đúng từng byte" '[ "$(curl -sk "$GOC/api/luu-bai/v1/projects/$ma/file" | sha256sum | cut -d" " -f1)" = "$(sha256sum < "$MAU" | cut -d" " -f1)" ]'
kiem "UC-S1: xóa bài (204), mở lại 404" '[ "$(ma_http -X DELETE "$GOC/api/luu-bai/v1/projects/$ma")" = 204 ] && [ "$(ma_http "$GOC/api/luu-bai/v1/projects/$ma/file")" = 404 ]'
kiem "BR-X05: gửi quá 50 MB bị chặn (413)" '[ "$(head -c 52428801 /dev/zero | curl -sk -o /dev/null -w "%{http_code}" -X POST --data-binary @- "$GOC/api/luu-bai/v1/projects")" = 413 ]'
# 60 lần lưu dồn dập, 20 lần song song (file hỏng, không ghi gì): quá mức dồn 40 thì phải có 429,
# nhưng phần lớn vẫn qua (một lớp khoảng 40 em cùng bấm lưu).
ma_lien=$(seq 1 60 | xargs -P 20 -I{} curl -sk -o /dev/null -w '%{http_code}\n' -X POST --data-binary x "$GOC/api/luu-bai/v1/projects")
kiem "A4: ghi dồn dập bị giới hạn (429), phần lớn vẫn qua" '[ "$(grep -c 429 <<<"$ma_lien")" -gt 0 ] && [ "$(grep -vc 429 <<<"$ma_lien")" -ge 35 ]'
kiem "Backend không mở cổng ra máy (8000 không gọi được)" '! curl -s -m 3 -o /dev/null "http://127.0.0.1:8000/v1/projects"'
kiem "P47: access log của Nginx không có mã bài" '! docker compose -f may-chu/docker-compose.yml logs nginx 2>/dev/null | grep -q "$ma"'
kiem "Backend chạy bằng người dùng không phải root" '[ "$(docker compose -f may-chu/docker-compose.yml exec -T backend id -u | tr -d "\r")" != 0 ]'
exit $truot
