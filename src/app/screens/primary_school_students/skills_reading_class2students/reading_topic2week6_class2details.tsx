// Danh sách bài đọc Chủ đề 2 Tuần 6 Lớp 2 (bảng bai_doc)
import React from "react";
import DynamicTopicLessonsList from "../DynamicTopicLessonsList";

export default function ReadingTopicDetailsScreen(props: any) {
  return (
    <DynamicTopicLessonsList
      {...props}
      defaultLopId={2}
      defaultChuDeId={4}
      fallbackBackRoute="PracticeReadingClass2"
    />
  );
}
