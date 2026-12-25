// Chính tả Lớp 3 (đồng bộ đầy đủ danh sách đề & audio /uploads từ Admin, bật mặc định tách đoạn OCR & khử nhiễu ô ly cho bài dài 2 đoạn lớn)
import React from "react";
import DynamicSpellingStudentsScreen from "./DynamicSpellingStudentsScreen";

export default function SkillsSpellingClass3StudentsScreen(props: any) {
  return (
    <DynamicSpellingStudentsScreen
      {...props}
      defaultLopId={3}
      multiRegionOcrDefault={true}
    />
  );
}
