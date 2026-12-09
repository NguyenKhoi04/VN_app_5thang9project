// Chi tiết bài đọc Đoạn văn Lớp 1 (bảng bai_doc, doan_van, tu_kho, cau_hoi_bai_doc, am_thanh_bai_doc)
import React from "react";
import DynamicBaiDocLesson from "../DynamicBaiDocLesson";

export default function ReadingPronunciationTopic1Screen(props: any) {
  return (
    <DynamicBaiDocLesson
      {...props}
      defaultBaiDocId={1}
      defaultLopId={1}
      fallbackRoute="ReadingTopicDetails_Topic1Class1Screen"
    />
  );
}
