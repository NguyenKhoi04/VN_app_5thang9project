// Chi tiết bài đọc Lớp 3 Bài 2 Tuần 3 (đồng bộ động bai_doc, doan_van, tu_kho, cau_hoi_bai_doc, am_thanh_bai_doc)
import React from "react";
import DynamicBaiDocLesson from "../DynamicBaiDocLesson";

export default function PracticeReadingScreen(props: any) {
  return (
    <DynamicBaiDocLesson
      {...props}
      defaultBaiDocId={6}
      defaultLopId={3}
      defaultTuanSo={3}
      defaultBaiSo={2}
      fallbackRoute="PracticeReadingClass3"
    />
  );
}
