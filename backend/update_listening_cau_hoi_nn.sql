-- Cập nhật dữ liệu Phần Nghe (nghe_dien_tu) cho Bài 5 Phần 2 (bai_hoc_id = 14) và Bài 5 Phần 3 (bai_hoc_id = 9)
-- Chuẩn hóa đủ 4 trường: du_lieu_phuong_an (1 trong 3 loại: Điền tay | A/B/C/D | A/B/C/D kèm hình ảnh), dap_an_chuan, am_thanh, hinh_anh (nếu có)
-- Giữ nguyên các đường dẫn file am_thanh (/uploads/...) và hinh_anh đã được upload từ trang Admin bằng COALESCE.

SET NAMES utf8mb4;

-- =========================================================================
-- 1. BÀI 5 PHẦN 2 (bai_hoc_id = 14)
-- =========================================================================

-- Loại 2: A/B/C/D (4 câu: id 644..647)
UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd',
      'A', 'Hỏi hành lý',
      'B', 'Hỏi nơi đến',
      'C', 'Đặt phòng',
      'D', 'Hỏi giá vé'
    ),
    dap_an_chuan = 'D',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 644 AND bai_hoc_id = 14;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd',
      'A', '6 giờ sáng',
      'B', '7 giờ sáng',
      'C', '8 giờ sáng',
      'D', '8 giờ tối'
    ),
    dap_an_chuan = 'C',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 645 AND bai_hoc_id = 14;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd',
      'A', '18 kg',
      'B', '20 kg',
      'C', '22 kg',
      'D', '24 kg'
    ),
    dap_an_chuan = 'C',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 646 AND bai_hoc_id = 14;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd',
      'A', 'Cổng 10',
      'B', 'Cổng 11',
      'C', 'Cổng 12',
      'D', 'Cổng 13'
    ),
    dap_an_chuan = 'C',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 647 AND bai_hoc_id = 14;

-- Loại 1: Điền tay (3 câu: id 648..650)
UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'manual',
      'text', 'bay / đi / ở / trong',
      'sentence', 'Tôi muốn mua vé ___ Đà Nẵng.'
    ),
    dap_an_chuan = 'đi',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 648 AND bai_hoc_id = 14;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'manual',
      'text', 'đi / khởi hành / Đà Nẵng / chuyến bay',
      'sentence', 'Chuyến bay ___ lúc 6 giờ tối.'
    ),
    dap_an_chuan = 'khởi hành',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 649 AND bai_hoc_id = 14;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'manual',
      'text', 'vé / hộ chiếu / hành lý / căn cước',
      'sentence', 'Làm ơn cho tôi xem ___ của anh.'
    ),
    dap_an_chuan = 'hộ chiếu',
    hinh_anh = COALESCE(NULLIF(TRIM(hinh_anh), ''), '🛂')
WHERE id = 650 AND bai_hoc_id = 14;

-- Loại 3: A/B/C/D, mỗi phương án kèm hình ảnh (3 câu: id 651..653)
UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd_image',
      'A', JSON_OBJECT('text', 'Cổng ra máy bay', 'image', '🚪✈️'),
      'B', JSON_OBJECT('text', 'Nhận phòng khách sạn', 'image', '🏨🔑'),
      'C', JSON_OBJECT('text', 'Nhà hàng ăn uống', 'image', '🍽️🍜'),
      'D', JSON_OBJECT('text', 'Trạm xe buýt', 'image', '🚌🚏')
    ),
    dap_an_chuan = 'A',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 651 AND bai_hoc_id = 14;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd_image',
      'A', JSON_OBJECT('text', 'Mua vé máy bay', 'image', '🎫'),
      'B', JSON_OBJECT('text', 'Ký gửi hành lý', 'image', '🧳📦'),
      'C', JSON_OBJECT('text', 'Kiểm tra hải quan', 'image', '🛂'),
      'D', JSON_OBJECT('text', 'Thanh toán bằng thẻ', 'image', '💳')
    ),
    dap_an_chuan = 'B',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 652 AND bai_hoc_id = 14;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd_image',
      'A', JSON_OBJECT('text', 'Khách sạn', 'image', '🏨'),
      'B', JSON_OBJECT('text', 'Hành lý xách tay', 'image', '🧳'),
      'C', JSON_OBJECT('text', 'Hộ chiếu', 'image', '📘'),
      'D', JSON_OBJECT('text', 'Máy bay', 'image', '✈️')
    ),
    dap_an_chuan = 'C',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 653 AND bai_hoc_id = 14;


-- =========================================================================
-- 2. BÀI 5 PHẦN 3 (bai_hoc_id = 9)
-- =========================================================================

-- Loại 2: A/B/C/D (4 câu: id 591..594)
UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd',
      'A', 'Bảo tàng mở cửa lúc 8 giờ sáng.',
      'B', 'Bảo tàng mở cửa lúc 9 giờ sáng.',
      'C', 'Bảo tàng đóng cửa cả ngày.',
      'D', 'Bảo tàng chỉ mở buổi chiều.'
    ),
    dap_an_chuan = 'A',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 591 AND bai_hoc_id = 9;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd',
      'A', '350.000 VNĐ',
      'B', '250.000 VNĐ',
      'C', '450.000 VNĐ',
      'D', '550.000 VNĐ'
    ),
    dap_an_chuan = 'A',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 592 AND bai_hoc_id = 9;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd',
      'A', 'Miền Trung ngày mai mưa to.',
      'B', 'Miền Bắc ngày mai nắng to.',
      'C', 'Miền Nam có bão lớn.',
      'D', 'Cả nước trời lạnh.'
    ),
    dap_an_chuan = 'A',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 593 AND bai_hoc_id = 9;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd',
      'A', 'Đã sống ở Hà Nội 3 năm.',
      'B', 'Mới đến Hà Nội hôm qua.',
      'C', 'Sắp chuyển đến Hà Nội.',
      'D', 'Sống ở TP. Hồ Chí Minh 3 năm.'
    ),
    dap_an_chuan = 'A',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 594 AND bai_hoc_id = 9;

-- Loại 1: Điền tay (3 câu: id 595..597)
UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'manual',
      'text', 'đặt / mua / thuê / trả',
      'sentence', 'Tôi muốn ___ một phòng đôi.'
    ),
    dap_an_chuan = 'đặt',
    hinh_anh = COALESCE(NULLIF(TRIM(hinh_anh), ''), '🏨')
WHERE id = 595 AND bai_hoc_id = 9;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'manual',
      'text', 'sáu / bảy / tám / chín',
      'sentence', 'Chuyến xe khởi hành lúc ___ giờ sáng.'
    ),
    dap_an_chuan = 'tám',
    hinh_anh = COALESCE(NULLIF(TRIM(hinh_anh), ''), '🚌')
WHERE id = 596 AND bai_hoc_id = 9;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'manual',
      'text', 'thành phố / nông thôn / trung tâm / ngoại ô',
      'sentence', 'Mẹ tôi sống ở ___ .'
    ),
    dap_an_chuan = 'nông thôn',
    hinh_anh = COALESCE(NULLIF(TRIM(hinh_anh), ''), '🏡')
WHERE id = 597 AND bai_hoc_id = 9;

-- Loại 3: A/B/C/D, mỗi phương án kèm hình ảnh (3 câu: id 598..600)
UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd_image',
      'A', JSON_OBJECT('text', 'Nhà ga', 'image', '🚉'),
      'B', JSON_OBJECT('text', 'Bệnh viện', 'image', '🏥'),
      'C', JSON_OBJECT('text', 'Trường học', 'image', '🏫'),
      'D', JSON_OBJECT('text', 'Ngân hàng', 'image', '🏦')
    ),
    dap_an_chuan = 'A',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 598 AND bai_hoc_id = 9;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd_image',
      'A', JSON_OBJECT('text', 'Đi tàu thủy', 'image', '🚢'),
      'B', JSON_OBJECT('text', 'Đặt vé máy bay', 'image', '✈️🎫'),
      'C', JSON_OBJECT('text', 'Đi xe đạp', 'image', '🚲'),
      'D', JSON_OBJECT('text', 'Đi ô tô', 'image', '🚗')
    ),
    dap_an_chuan = 'B',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 599 AND bai_hoc_id = 9;

UPDATE cau_hoi_nn
SET du_lieu_phuong_an = JSON_OBJECT(
      'mode', 'abcd_image',
      'A', JSON_OBJECT('text', 'Bị đau đầu', 'image', '🤕'),
      'B', JSON_OBJECT('text', 'Chạy bộ', 'image', '🏃'),
      'C', JSON_OBJECT('text', 'Bơi lội', 'image', '🏊'),
      'D', JSON_OBJECT('text', 'Nấu ăn', 'image', '🍳')
    ),
    dap_an_chuan = 'A',
    am_thanh = COALESCE(NULLIF(TRIM(am_thanh), ''), NULL)
WHERE id = 600 AND bai_hoc_id = 9;

