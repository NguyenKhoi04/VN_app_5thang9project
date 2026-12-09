// Danh sách bài đọc Chủ đề 1 Lớp 3 (bảng bai_doc)
import React from "react";
import DynamicTopicLessonsList from "../DynamicTopicLessonsList";

export default function ReadingTopicDetailsScreen(props: any) {
  return (
    <DynamicTopicLessonsList
      {...props}
      defaultLopId={3}
      defaultChuDeId={5}
      fallbackBackRoute="PracticeReadingClass3"
    />
  );
}
