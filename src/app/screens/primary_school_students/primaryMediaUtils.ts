// src/app/screens/primary_school_students/primaryMediaUtils.ts
import { BASE_URL } from "@/config/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer } from "expo-audio";
import * as Speech from "expo-speech";

export const cleanDbString = (val: any): string | null => {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s.toUpperCase() === "NULL" || s === "undefined") return null;
  return s;
};

const safeEncodePath = (p: string): string => {
  try {
    return encodeURI(decodeURI(p));
  } catch {
    return encodeURI(p);
  }
};

export const isImagePathOrUrl = (val?: string | null): boolean => {
  const s = cleanDbString(val);
  if (!s) return false;
  if (/^(https?:\/\/|file:\/\/|data:image\/)/i.test(s)) return true;
  if (/^\/?(uploads|assets|images)\//i.test(s)) return true;
  if (/\.(png|jpe?g|webp|gif|bmp|svg)(\?.*)?$/i.test(s)) return true;
  return false;
};

/**
 * Chuẩn hóa mọi đường dẫn hình ảnh từ trang Admin (/uploads/...), thư mục /assets, /images hoặc URL đầy đủ
 */
export const resolveAdminImageUri = (rawPath?: string | null): string | null => {
  const clean = cleanDbString(rawPath);
  if (!clean) return null;
  if (/^data:image\//i.test(clean)) return clean;
  if (/^(https?:\/\/|file:\/\/)/i.test(clean)) return safeEncodePath(clean);

  const rel = safeEncodePath(clean.replace(/\\/g, "/").replace(/^\/+/, ""));
  const adminBase = (process.env.EXPO_PUBLIC_ADMIN_URL || BASE_URL || "").replace(/\/+$/, "");
  const apiBase = (BASE_URL || "").replace(/\/+$/, "");

  if (rel.startsWith("uploads/")) return `${adminBase}/${rel}`;
  if (rel.startsWith("assets/") || rel.startsWith("images/")) return `${apiBase}/${rel}`;
  return `${adminBase}/uploads/${rel}`;
};

/**
 * Chuẩn hóa mọi đường dẫn âm thanh từ trang Admin (/uploads/...), /text-to-speech/..., /audio/... hoặc URL đầy đủ
 */
export const resolveAdminAudioSource = (rawPath?: string | null): { uri: string } | null => {
  const clean = cleanDbString(rawPath);
  if (!clean) return null;
  if (/^data:audio\//i.test(clean)) return { uri: clean };
  if (/^(https?:\/\/|file:\/\/)/i.test(clean)) return { uri: safeEncodePath(clean) };

  const rel = safeEncodePath(clean.replace(/\\/g, "/").replace(/^\/+/, ""));
  const adminBase = (process.env.EXPO_PUBLIC_ADMIN_URL || BASE_URL || "").replace(/\/+$/, "");
  const apiBase = (BASE_URL || "").replace(/\/+$/, "");

  if (rel.startsWith("uploads/")) return { uri: `${adminBase}/${rel}` };
  if (rel.startsWith("text-to-speech/") || rel.startsWith("audio/") || rel.startsWith("assets/")) {
    return { uri: `${apiBase}/${rel}` };
  }
  return { uri: `${apiBase}/text-to-speech/${rel}` };
};

/**
 * Gọi fetch kèm header x-region để đồng bộ phương ngữ 3 miền cho tu_kho / bài đọc
 */
export const fetchWithRegion = async (url: string, options: RequestInit = {}) => {
  let region = "nam";
  try {
    const saved = await AsyncStorage.getItem("APP_REGION");
    if (saved) region = saved;
  } catch (_) {}

  return fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "x-region": region,
      ...(options.headers || {}),
    },
  });
};

let activeSharedPlayer: any = null;

/**
 * Phát âm thanh theo thứ tự ưu tiên:
 * 1. File audio từ Admin / CSDL (duong_dan: /uploads/..., /text-to-speech/...)
 * 2. File audio tĩnh có sẵn trong ứng dụng (localSource từ require(...))
 * 3. Giọng đọc tiếng Việt dự phòng (expo-speech) nếu bài mới chưa gán file âm thanh
 */
export const playAdminOrFallbackAudio = (
  dbAudioPath?: string | null,
  localSource?: any,
  fallbackTtsText?: string | null
) => {
  try {
    Speech.stop();
  } catch (_) {}

  if (activeSharedPlayer) {
    try {
      activeSharedPlayer.pause();
    } catch (_) {}
    activeSharedPlayer = null;
  }

  const remoteSource = resolveAdminAudioSource(dbAudioPath);
  const chosenSource = remoteSource || localSource || null;

  if (chosenSource) {
    try {
      const player = createAudioPlayer(chosenSource);
      activeSharedPlayer = player;
      player.play();
      return;
    } catch (err) {
      console.warn("Không thể phát file audio, chuyển sang dự phòng:", err);
    }
  }

  // Dự phòng cuối: nếu Admin chưa upload file audio thì vẫn đọc tiếng Việt chuẩn
  const cleanTts = cleanDbString(fallbackTtsText);
  if (cleanTts) {
    try {
      Speech.speak(cleanTts, { language: "vi-VN", rate: 0.88 });
    } catch (e) {
      console.warn("Lỗi TTS dự phòng:", e);
    }
  }
};

