// Danh mục bài học Tuần 3 (load động từ bảng bai_hoc_lop1_phan1 + dự phòng mặc định)
import React from "react";
import DynamicWeekLessonsList from "./DynamicWeekLessonsList";

export default function ReadingWeekDetailsClass1Week3(props: any) {
  return <DynamicWeekLessonsList {...props} defaultSoTuan={3} />;
}
