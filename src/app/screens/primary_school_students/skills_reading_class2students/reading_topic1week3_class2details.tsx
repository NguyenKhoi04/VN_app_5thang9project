// Danh sách bài đọc Chủ đề 1 Lớp 2 (bảng bai_doc)
import React from "react";
import DynamicTopicLessonsList from "../DynamicTopicLessonsList";

export default function ReadingTopicDetailsScreen(props: any) {
  return (
    <DynamicTopicLessonsList
      {...props}
      defaultLopId={2}
      defaultChuDeId={3}
      fallbackBackRoute="PracticeReadingClass2"
    />
  );
}
