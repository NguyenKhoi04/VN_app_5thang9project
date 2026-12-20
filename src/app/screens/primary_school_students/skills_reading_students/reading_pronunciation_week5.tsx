// Phát âm tập đọc Lớp 1 Phần 1 - Tuần 5 (load động từ bai_hoc_lop1_phan1, chu_am_van, am_thanh_chu_am)
import React from "react";
import DynamicLop1Phan1Lesson from "./DynamicLop1Phan1Lesson";

export default function ReadingPronunciationWeek5Screen(props: any) {
  return (
    <DynamicLop1Phan1Lesson
      {...props}
      defaultBaiHocId={4}
      defaultTenBaiHoc="rạ  rế  rổ  sả  sẽ  sò"
    />
  );
}
