// src/app/screens/primary_school_students/primaryMediaUtils.ts
import { BASE_URL } from "@/config/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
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

const getAdminAndApiBases = () => {
  const apiBase = (BASE_URL || "http://localhost:5000").replace(/\/+$/, "");
  const adminBase = (process.env.EXPO_PUBLIC_ADMIN_URL || apiBase).replace(/\/+$/, "");
  return { adminBase, apiBase };
};

/**
 * Nếu CSDL lưu URL tuyệt đối chứa localhost / 127.0.0.1 hoặc IP LAN cũ kèm /uploads/...,
 * tự động chuyển về host hiện tại để máy ảo Android (10.0.2.2) và điện thoại thật đều tải được.
 */
const normalizeHttpUploadsUrl = (urlStr: string, adminBase: string): string => {
  try {
    const match = urlStr.match(/^https?:\/\/[^/]+(\/uploads\/.+)$/i);
    if (match && match[1]) {
      return `${adminBase}${safeEncodePath(match[1])}`;
    }
  } catch (_) {}
  return safeEncodePath(urlStr);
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
  if (!isImagePathOrUrl(clean)) return null;
  if (/^data:image\//i.test(clean)) return clean;

  const { adminBase, apiBase } = getAdminAndApiBases();
  if (/^file:\/\//i.test(clean)) return safeEncodePath(clean);
  if (/^https?:\/\//i.test(clean)) return normalizeHttpUploadsUrl(clean, adminBase);

  const rel = safeEncodePath(clean.replace(/\\/g, "/").replace(/^\/+/, ""));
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

  const { adminBase, apiBase } = getAdminAndApiBases();
  if (/^file:\/\//i.test(clean)) return { uri: safeEncodePath(clean) };
  if (/^https?:\/\//i.test(clean)) {
    return { uri: normalizeHttpUploadsUrl(clean, adminBase) };
  }

  const rel = safeEncodePath(clean.replace(/\\/g, "/").replace(/^\/+/, ""));
  if (rel.startsWith("uploads/")) return { uri: `${adminBase}/${rel}` };
  if (rel.startsWith("text-to-speech/") || rel.startsWith("audio/") || rel.startsWith("assets/")) {
    return { uri: `${apiBase}/${rel}` };
  }
  // Nếu là tên file có đuôi âm thanh mà chưa có tiền tố thư mục, thử ưu tiên /uploads/ nếu có dạng timestamp-random của Admin
  if (/^\d{10,}-\d+\.(wav|mp3|m4a|ogg|aac)$/i.test(rel)) {
    return { uri: `${adminBase}/uploads/${rel}` };
  }
  return { uri: `${apiBase}/text-to-speech/${rel}` };
};

/**
 * Chuẩn hóa đường dẫn video tập viết từ trang Admin (bảng chu_luyen_viet.duong_dan_video)
 */
export const resolveAdminVideoUri = (rawPath?: string | null): string | null => {
  const clean = cleanDbString(rawPath);
  if (!clean) return null;
  if (/^data:video\//i.test(clean)) return clean;

  const { adminBase, apiBase } = getAdminAndApiBases();
  if (/^file:\/\//i.test(clean)) return safeEncodePath(clean);
  if (/^https?:\/\//i.test(clean)) return normalizeHttpUploadsUrl(clean, adminBase);

  const rel = safeEncodePath(clean.replace(/\\/g, "/").replace(/^\/+/, ""));
  if (rel.startsWith("uploads/")) return `${adminBase}/${rel}`;
  if (rel.startsWith("assets/")) return `${apiBase}/${rel}`;
  return `${adminBase}/uploads/${rel}`;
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

let audioModeInitialized = false;
export const ensurePrimaryAudioMode = async () => {
  if (audioModeInitialized) return;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });
    audioModeInitialized = true;
  } catch (_) {}
};

let activeSharedPlayer: any = null;
let activeSharedSub: any = null;

export const stopSharedAdminAudio = () => {
  try {
    Speech.stop();
  } catch (_) {}

  if (activeSharedSub) {
    try {
      activeSharedSub.remove();
    } catch (_) {}
    activeSharedSub = null;
  }

  if (activeSharedPlayer) {
    try {
      activeSharedPlayer.pause();
    } catch (_) {}
    try {
      activeSharedPlayer.remove();
    } catch (_) {}
    activeSharedPlayer = null;
  }
};

const speakVietnameseFallback = (fallbackTtsText?: string | null) => {
  const cleanTts = cleanDbString(fallbackTtsText);
  if (!cleanTts) return;
  try {
    Speech.speak(cleanTts, { language: "vi-VN", rate: 0.88 });
  } catch (e) {
    console.warn("Lỗi TTS dự phòng:", e);
  }
};

const startManagedPlayer = (
  source: any,
  onAsyncErrorFallback?: () => void
): boolean => {
  if (!source) return false;
  try {
    const player = createAudioPlayer(source);
    activeSharedPlayer = player;
    let handledFallback = false;

    activeSharedSub = player.addListener("playbackStatusUpdate", (status: any) => {
      const state = String(status?.playbackState || "").toLowerCase();
      if (status?.error || state.includes("error") || state.includes("fail")) {
        if (handledFallback) return;
        handledFallback = true;
        console.warn("Lỗi tải/phát file audio, chuyển sang nguồn dự phòng:", source, status?.error || state);
        stopSharedAdminAudio();
        if (onAsyncErrorFallback) {
          onAsyncErrorFallback();
        }
      } else if (status?.didJustFinish) {
        stopSharedAdminAudio();
      }
    });

    player.play();
    return true;
  } catch (err) {
    console.warn("Không thể khởi tạo audio player:", err);
    stopSharedAdminAudio();
    return false;
  }
};

/**
 * Phát âm thanh theo thứ tự ưu tiên:
 * 1. File audio từ Admin / CSDL (duong_dan: /uploads/..., /text-to-speech/...)
 * 2. Nếu file Admin chưa tồn tại hoặc lỗi stream -> tự động chuyển sang file audio tĩnh cục bộ (localSource)
 * 3. Nếu không có cả 2 -> đọc giọng tiếng Việt chuẩn (expo-speech)
 */
export const playAdminOrFallbackAudio = (
  dbAudioPath?: string | null,
  localSource?: any,
  fallbackTtsText?: string | null
) => {
  ensurePrimaryAudioMode();
  stopSharedAdminAudio();

  const remoteSource = resolveAdminAudioSource(dbAudioPath);

  const playLocalOrTts = () => {
    if (localSource) {
      const ok = startManagedPlayer(localSource, () =>
        speakVietnameseFallback(fallbackTtsText)
      );
      if (ok) return;
    }
    speakVietnameseFallback(fallbackTtsText);
  };

  if (remoteSource) {
    const started = startManagedPlayer(remoteSource, playLocalOrTts);
    if (started) return;
  }

  playLocalOrTts();
};
