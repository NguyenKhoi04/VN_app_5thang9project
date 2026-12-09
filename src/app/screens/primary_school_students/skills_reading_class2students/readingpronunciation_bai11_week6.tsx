// Chi tiết bài đọc Lớp 2 Bài 11 Tuần 6 (đồng bộ động bai_doc, doan_van, tu_kho, cau_hoi_bai_doc, am_thanh_bai_doc)
import React from "react";
import DynamicBaiDocLesson from "../DynamicBaiDocLesson";

export default function ReadingPronunciation_bai11_week6Screen(props: any) {
  return (
    <DynamicBaiDocLesson
      {...props}
      defaultBaiDocId={5}
      defaultLopId={2}
      defaultTuanSo={6}
      defaultBaiSo={11}
      fallbackRoute="PracticeReadingClass2"
    />
  );
}
