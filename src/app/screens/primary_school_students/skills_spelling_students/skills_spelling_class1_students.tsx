// Chính tả Lớp 1 (đồng bộ đầy đủ danh sách đề & audio /uploads từ Admin)
import React from "react";
import DynamicSpellingStudentsScreen from "./DynamicSpellingStudentsScreen";

export default function SkillsSpellingClass1StudentsScreen(props: any) {
  return <DynamicSpellingStudentsScreen {...props} defaultLopId={1} />;
}
