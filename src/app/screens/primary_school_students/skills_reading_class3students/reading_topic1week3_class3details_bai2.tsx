// Danh sách bài đọc Lớp 3 Tuần 3 (bảng bai_doc)
import React from "react";
import DynamicTopicLessonsList from "../DynamicTopicLessonsList";

export default function ReadingTopicDetailsScreen(props: any) {
  return (
    <DynamicTopicLessonsList
      {...props}
      defaultLopId={3}
      defaultChuDeId={5}
      defaultTuanSo={3}
      fallbackBackRoute="PracticeReadingClass3"
    />
  );
}
