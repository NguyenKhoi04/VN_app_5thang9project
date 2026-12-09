// Chi tiết bài đọc Lớp 2 Bài 9 Tuần 5 (đồng bộ động bai_doc, doan_van, tu_kho, cau_hoi_bai_doc, am_thanh_bai_doc)
import React from "react";
import DynamicBaiDocLesson from "../DynamicBaiDocLesson";

export default function ReadingPronunciation_bai9_week5Screen(props: any) {
  return (
    <DynamicBaiDocLesson
      {...props}
      defaultBaiDocId={4}
      defaultLopId={2}
      defaultTuanSo={5}
      defaultBaiSo={9}
      fallbackRoute="PracticeReadingClass2"
    />
  );
}
