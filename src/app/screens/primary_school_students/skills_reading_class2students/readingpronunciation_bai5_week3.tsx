// Chi tiết bài đọc Lớp 2 (đồng bộ động bai_doc, doan_van, tu_kho, cau_hoi_bai_doc, am_thanh_bai_doc)
import React from "react";
import DynamicBaiDocLesson from "../DynamicBaiDocLesson";

export default function ReadingPronunciationbai5week3Screen(props: any) {
  return (
    <DynamicBaiDocLesson
      {...props}
      defaultBaiDocId={2}
      defaultLopId={2}
      defaultTuanSo={3}
      defaultBaiSo={5}
      fallbackRoute="PracticeReadingClass2"
    />
  );
}
