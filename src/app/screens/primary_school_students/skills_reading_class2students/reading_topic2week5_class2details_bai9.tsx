// Danh sách bài đọc Lớp 2 Tuần 5 (bảng bai_doc)
import React from "react";
import DynamicTopicLessonsList from "../DynamicTopicLessonsList";

export default function ReadingTopicDetailsScreen(props: any) {
  return (
    <DynamicTopicLessonsList
      {...props}
      defaultLopId={2}
      defaultChuDeId={4}
      defaultTuanSo={5}
      fallbackBackRoute="PracticeReadingClass2"
    />
  );
}
