// Danh sách bài đọc Lớp 2 Tuần 6 (bảng bai_doc)
import React from "react";
import DynamicTopicLessonsList from "../DynamicTopicLessonsList";

export default function ReadingTopicDetailsScreen(props: any) {
  return (
    <DynamicTopicLessonsList
      {...props}
      defaultLopId={2}
      defaultChuDeId={4}
      defaultTuanSo={6}
      fallbackBackRoute="PracticeReadingClass2"
    />
  );
}
