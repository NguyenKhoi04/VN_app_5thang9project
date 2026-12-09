// Danh sách bài đọc Lớp 2 Tuần 3 (bảng bai_doc)
import React from "react";
import DynamicTopicLessonsList from "../DynamicTopicLessonsList";

export default function ReadingTopicDetailsScreen(props: any) {
  return (
    <DynamicTopicLessonsList
      {...props}
      defaultLopId={2}
      defaultChuDeId={3}
      defaultTuanSo={3}
      fallbackBackRoute="PracticeReadingClass2"
    />
  );
}
