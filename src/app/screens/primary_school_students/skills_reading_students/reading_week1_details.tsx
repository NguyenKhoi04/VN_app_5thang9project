// Danh mục bài học Tuần 1 (và các tuần động từ bảng tuan_hoc_lop1 -> bai_hoc_lop1_phan1)
import React from "react";
import DynamicWeekLessonsList from "./DynamicWeekLessonsList";

export default function ReadingWeekDetailsClass1Week1(props: any) {
  return <DynamicWeekLessonsList {...props} defaultSoTuan={1} />;
}
