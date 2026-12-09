// Danh sách bài đọc theo Chủ đề Lớp 1 (bảng bai_doc)
import React from "react";
import DynamicTopicLessonsList from "../DynamicTopicLessonsList";

export default function ReadingTopicDetails_Topic1Class1Screen(props: any) {
  return (
    <DynamicTopicLessonsList
      {...props}
      defaultLopId={1}
      defaultChuDeId={1}
      fallbackBackRoute="PracticeReadingClass1"
    />
  );
}
