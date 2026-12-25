// Màn hình Nghe - Viết Chính tả Tiểu học Lớp 1, 2, 3
// Đồng bộ đầy đủ danh sách đề bài từ Admin (bai_chinh_ta_hs), phát chuẩn audio /uploads/..., lưu ket_qua_chinh_ta_hs & yeu_cau_ocr
import { API_ENDPOINTS } from "@/config/api";
import { useFocusEffect } from "@react-navigation/native";
import { createAudioPlayer } from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import Footer from "../../Footer";
import Header, { ClassInfo } from "../Header";
import {
  cleanDbString,
  ensurePrimaryAudioMode,
  fetchWithRegion,
  resolveAdminAudioSource,
} from "../primaryMediaUtils";

interface BaiChinhTaRow {
  id: number;
  lop_id: number;
  tuan_so?: number | null;
  tieu_de: string;
  de_bai_goc: string;
  file_audio_mau?: string | null;
  huong_dan?: string | null;
  thu_tu?: number;
}

interface WordError {
  lineIndex: number;
  wordIndex: number;
  wrongWord: string;
  correctWord: string;
  errorType?: string;
  detail: string;
  boxTopRatio: number;
  boxLeftRatio: number;
  boxWidthRatio: number;
  boxHeightRatio?: number;
}

interface CharCheckCell {
  char: string;
  ok: boolean;
}

interface InspectedWordToken {
  index: number;
  lineIndex: number;
  wordIndexInLine: number;
  studentWord: string;
  expectedWord: string;
  isCorrect: boolean;
  errorType: string | null;
  detail: string;
  charCells: CharCheckCell[];
  boxTopRatio?: number;
  boxLeftRatio?: number;
  boxWidthRatio?: number;
  boxHeightRatio?: number;
}

interface OcrWordFromAi {
  line_index?: number;
  word_index?: number;
  student_word?: string;
  expected_word?: string;
  is_correct?: boolean;
  error_type?: string | null;
  detail?: string;
  bbox?: {
    ymin?: number;
    xmin?: number;
    ymax?: number;
    xmax?: number;
  } | null;
}

interface ScoringResult {
  score: number;
  rankCode: string;
  rankName: string;
  badgeColor: string;
  rankDesc: string;
  deductions: string[];
  recognizedText: string;
  hasErrors: boolean;
  errors: WordError[];
  tokens: InspectedWordToken[];
}

// ============================================================
// BỘ PHÂN TÍCH TỪNG CHỮ CÁI, PHỤ ÂM ĐẦU, VẦN & VỊ TRÍ DẤU THANH TIẾNG VIỆT
// ============================================================
const TONE_MARKS_MAP: Record<string, string> = {
  "\u0301": "sắc (´)",
  "\u0300": "huyền (`)",
  "\u0309": "hỏi (?)",
  "\u0303": "ngã (~)",
  "\u0323": "nặng (.)",
};
const TONE_REGEX = /[\u0301\u0300\u0309\u0303\u0323]/g;

const VN_INITIALS = [
  "ngh",
  "ng",
  "nh",
  "ch",
  "gh",
  "gi",
  "kh",
  "ph",
  "qu",
  "th",
  "tr",
  "b",
  "c",
  "d",
  "đ",
  "g",
  "h",
  "k",
  "l",
  "m",
  "n",
  "p",
  "r",
  "s",
  "t",
  "v",
  "x",
];

const splitTokenPunctuation = (raw: string) => {
  const trimmed = (raw || "").trim().normalize("NFC");
  const m = trimmed.match(/^([("'“”‘’«»]*)([^.,!?;:"'“”‘’()«»]+)([.,!?;:"'“”‘’()«»]*)$/);
  if (!m) {
    return { lead: "", core: trimmed.replace(/[.,!?;:"'“”()]/g, ""), trail: "" };
  }
  return {
    lead: m[1] || "",
    core: (m[2] || "").normalize("NFC"),
    trail: m[3] || "",
  };
};

const decomposeVietnameseSyllable = (coreWord: string) => {
  const lower = coreWord.toLowerCase().normalize("NFC");
  const chars = Array.from(lower);
  let detectedTone = "ngang (không dấu)";
  let toneCharIndex = -1;
  let toneMarkedLetter = "";

  const baseCharsWithoutTone = chars.map((ch, idx) => {
    const nfd = ch.normalize("NFD");
    const toneMatch = nfd.match(TONE_REGEX);
    if (toneMatch && toneMatch[0]) {
      detectedTone = TONE_MARKS_MAP[toneMatch[0]] || toneMatch[0];
      toneCharIndex = idx;
    }
    const stripped = nfd.replace(TONE_REGEX, "").normalize("NFC");
    if (toneMatch) toneMarkedLetter = stripped;
    return stripped;
  });

  const noToneWord = baseCharsWithoutTone.join("");
  const asciiOnly = lower
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  let initial = "";
  for (const init of VN_INITIALS) {
    if (noToneWord.startsWith(init) && noToneWord.length > init.length) {
      initial = init;
      break;
    }
  }
  const rimeWithTone = lower.slice(initial.length);
  const rimeNoTone = noToneWord.slice(initial.length);

  return {
    lower,
    noToneWord,
    asciiOnly,
    initial,
    rimeWithTone,
    rimeNoTone,
    detectedTone,
    toneCharIndex,
    toneMarkedLetter,
  };
};

const buildCharDiffCells = (studentRaw: string, expectedRaw: string): CharCheckCell[] => {
  const sChars = Array.from((studentRaw || "").normalize("NFC"));
  const eChars = Array.from((expectedRaw || "").normalize("NFC"));
  if (sChars.length === 0) {
    return [{ char: "∅", ok: false }];
  }
  return sChars.map((ch, idx) => ({
    char: ch,
    ok: idx < eChars.length && ch === eChars[idx],
  }));
};

const analyzeVietnameseWordDifference = (
  studentRaw: string,
  expectedRaw: string
): {
  isExact: boolean;
  errorType: string | null;
  detail: string;
  penalty: number;
} => {
  const sNorm = (studentRaw || "").trim().normalize("NFC");
  const eNorm = (expectedRaw || "").trim().normalize("NFC");

  if (!sNorm && eNorm) {
    return {
      isExact: false,
      errorType: "thieu_tu",
      detail: `Bỏ sót chữ "${eNorm}" trong câu.`,
      penalty: 0.5,
    };
  }
  if (sNorm && !eNorm) {
    return {
      isExact: false,
      errorType: "thua_tu",
      detail: `Viết dư chữ "${sNorm}" không có trong đề bài.`,
      penalty: 0.5,
    };
  }

  const sParts = splitTokenPunctuation(sNorm);
  const eParts = splitTokenPunctuation(eNorm);

  // 1. Kiểm tra phần chữ cốt lõi trước
  if (sParts.core !== eParts.core) {
    // Khác mỗi chữ Hoa / chữ thường (VD: nam vs Nam)
    if (sParts.core.toLowerCase() === eParts.core.toLowerCase()) {
      return {
        isExact: false,
        errorType: "sai_viet_hoa",
        detail: `Lỗi viết hoa: viết "${sParts.core}" thay vì viết hoa "${eParts.core}".`,
        penalty: 0.25,
      };
    }

    const sDec = decomposeVietnameseSyllable(sParts.core);
    const eDec = decomposeVietnameseSyllable(eParts.core);

    // 2. Cùng toàn bộ chữ cái & cùng dấu thanh nhưng ĐẶT SAI VỊ TRÍ DẤU (VD: "nưã" vs "nữa")
    if (
      sDec.noToneWord === eDec.noToneWord &&
      sDec.detectedTone === eDec.detectedTone &&
      sDec.toneCharIndex !== eDec.toneCharIndex
    ) {
      return {
        isExact: false,
        errorType: "sai_vi_tri_dau",
        detail: `Đặt sai vị trí dấu ${eDec.detectedTone}: dấu đặt trên chữ "${sDec.toneMarkedLetter}" ("${sParts.core}"), chuẩn phải đặt trên chữ "${eDec.toneMarkedLetter}" ("${eParts.core}").`,
        penalty: 0.5,
      };
    }

    // 3. Cùng chữ cái gốc, chỉ sai hoặc thiếu dấu thanh điệu (VD: "nửa" / "nưa" vs "nữa")
    if (sDec.noToneWord === eDec.noToneWord && sDec.detectedTone !== eDec.detectedTone) {
      if (sDec.detectedTone.startsWith("ngang")) {
        return {
          isExact: false,
          errorType: "sai_dau_thanh",
          detail: `Thiếu dấu thanh: viết "${sParts.core}" (thiếu dấu ${eDec.detectedTone} của chữ "${eParts.core}").`,
          penalty: 0.5,
        };
      }
      return {
        isExact: false,
        errorType: "sai_dau_thanh",
        detail: `Sai dấu thanh: viết dấu ${sDec.detectedTone} ("${sParts.core}") thay vì dấu ${eDec.detectedTone} ("${eParts.core}").`,
        penalty: 0.5,
      };
    }

    // 4. Cùng vần + dấu thanh nhưng SAI PHỤ ÂM ĐẦU (VD: "chuyện" vs "truyện", "xinh" vs "sinh")
    if (
      sDec.initial !== eDec.initial &&
      sDec.rimeWithTone &&
      sDec.rimeWithTone === eDec.rimeWithTone
    ) {
      return {
        isExact: false,
        errorType: "sai_phu_am_dau",
        detail: `Sai phụ âm đầu: viết "${sDec.initial || "∅"}" ("${sParts.core}") thay vì phụ âm "${eDec.initial || "∅"}" ("${eParts.core}").`,
        penalty: 0.5,
      };
    }

    // 5. Cùng chữ không dấu ASCII nhưng thiếu dấu mũ / móc nguyên âm hoặc nét gạch chữ đ (VD: "da" vs "đã", "nua" vs "nữa")
    if (sDec.asciiOnly === eDec.asciiOnly) {
      return {
        isExact: false,
        errorType: "sai_van",
        detail: `Sai dấu phụ chữ cái / dấu thanh: viết "${sParts.core}" thay vì chuẩn "${eParts.core}".`,
        penalty: 0.5,
      };
    }

    // 6. Cùng phụ âm đầu nhưng sai vần / âm cuối (VD: "biếc" vs "biết", "toáng" vs "toán")
    if (sDec.initial && sDec.initial === eDec.initial) {
      return {
        isExact: false,
        errorType: "sai_van",
        detail: `Sai vần: viết vần "${sDec.rimeWithTone}" ("${sParts.core}") thay vì vần "${eDec.rimeWithTone}" ("${eParts.core}").`,
        penalty: 0.5,
      };
    }

    return {
      isExact: false,
      errorType: "sai_chinh_ta",
      detail: `Sai chính tả: viết "${sParts.core}" thay vì chữ chuẩn "${eParts.core}".`,
      penalty: 0.5,
    };
  }

  // 7. Chữ viết đúng nhưng thiếu / sai dấu câu cuối từ (VD: thiếu dấu chấm ".")
  const cleanSTrail = sParts.trail.replace(/["'“”‘’()]/g, "");
  const cleanETrail = eParts.trail.replace(/["'“”‘’()]/g, "");
  if (cleanETrail && cleanSTrail !== cleanETrail) {
    return {
      isExact: false,
      errorType: "sai_dau_cau",
      detail: cleanSTrail
        ? `Sai dấu câu sau chữ "${eParts.core}": viết "${cleanSTrail}" thay vì "${cleanETrail}".`
        : `Thiếu dấu câu "${cleanETrail}" ngay sau chữ "${eParts.core}".`,
      penalty: 0.25,
    };
  }

  return {
    isExact: true,
    errorType: null,
    detail: `Viết đúng chuẩn từng chữ cái và dấu thanh ("${eNorm}").`,
    penalty: 0,
  };
};

// Gióng hàng từ quy hoạch động (Needleman-Wunsch) để học sinh thiếu/dư 1 chữ không làm lệch toàn bộ câu sau
const alignWordSequences = (
  expectedWords: string[],
  studentWords: string[]
): { expected: string; student: string; sIdx: number; eIdx: number }[] => {
  const m = expectedWords.length;
  const n = studentWords.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );

  const wordSimCost = (eW: string, sW: string): number => {
    const eCore = splitTokenPunctuation(eW).core.toLowerCase();
    const sCore = splitTokenPunctuation(sW).core.toLowerCase();
    if (eCore === sCore) return 0;
    const eAscii = decomposeVietnameseSyllable(eCore).asciiOnly;
    const sAscii = decomposeVietnameseSyllable(sCore).asciiOnly;
    if (eAscii === sAscii) return 0.35;
    if (
      eCore.length >= 2 &&
      sCore.length >= 2 &&
      (eAscii.slice(-2) === sAscii.slice(-2) || eAscii.slice(0, 2) === sAscii.slice(0, 2))
    ) {
      return 0.65;
    }
    return 1.1;
  };

  for (let i = 0; i <= m; i++) dp[i][0] = i * 1.0;
  for (let j = 0; j <= n; j++) dp[0][j] = j * 1.0;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const subCost = dp[i - 1][j - 1] + wordSimCost(expectedWords[i - 1], studentWords[j - 1]);
      const delCost = dp[i - 1][j] + 1.0; // học sinh bỏ sót từ
      const insCost = dp[i][j - 1] + 1.0; // học sinh viết thừa từ
      dp[i][j] = Math.min(subCost, delCost, insCost);
    }
  }

  const aligned: { expected: string; student: string; sIdx: number; eIdx: number }[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (
      i > 0 &&
      j > 0 &&
      Math.abs(
        dp[i][j] - (dp[i - 1][j - 1] + wordSimCost(expectedWords[i - 1], studentWords[j - 1]))
      ) < 1e-6
    ) {
      aligned.push({
        expected: expectedWords[i - 1],
        student: studentWords[j - 1],
        eIdx: i - 1,
        sIdx: j - 1,
      });
      i--;
      j--;
    } else if (i > 0 && (j === 0 || Math.abs(dp[i][j] - (dp[i - 1][j] + 1.0)) < 1e-6)) {
      aligned.push({
        expected: expectedWords[i - 1],
        student: "",
        eIdx: i - 1,
        sIdx: Math.max(0, j - 1),
      });
      i--;
    } else {
      aligned.push({
        expected: "",
        student: studentWords[j - 1],
        eIdx: Math.max(0, i - 1),
        sIdx: j - 1,
      });
      j--;
    }
  }

  return aligned.reverse();
};

const getLopNumber = (clsStr?: string | number, fallback = 1): number => {
  if (typeof clsStr === "number") return clsStr;
  if (!clsStr) return fallback;
  const num = parseInt(String(clsStr).replace(/\D/g, ""), 10);
  return !isNaN(num) && num > 0 ? num : fallback;
};

// File audio chính tả dựng sẵn (có ngắt nghỉ từng cụm từ chuẩn tiểu học) dùng làm dự phòng khi file /uploads chưa tải được
const LOCAL_DICTATION_AUDIO_BY_ID: Record<number, any> = {
  1: require("../../../../../text-to-speech/doclop1.wav"),
  2: require("../../../../../text-to-speech/doclop1_doannho.wav"),
  3: require("../../../../../text-to-speech/doclop3_haidoanlon.wav"),
  4: require("../../../../../text-to-speech/doclop1_tho.wav"),
};

export default function DynamicSpellingStudentsScreen({
  navigation,
  route,
  defaultLopId = 1,
  multiRegionOcrDefault = false,
}: any) {
  const params = useLocalSearchParams<{
    ho_ten?: string;
    ten_ky_nang?: string;
    id_nguoi_dung?: string;
  }>();

  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || params?.ho_ten || "Mai Thanh An"
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    route?.params?.selectedClass || `Lớp ${defaultLopId}`
  );
  const [classes, setClasses] = useState<ClassInfo[]>(
    route?.params?.classes && route.params.classes.length > 0
      ? route.params.classes
      : [{ lop: 1 }, { lop: 2 }, { lop: 3 }]
  );
  const [tenKyNang, setTenKyNang] = useState<string>(
    route?.params?.ten_ky_nang || params?.ten_ky_nang || `Chính tả lớp ${defaultLopId}`
  );

  const currentLopId = useMemo(
    () => getLopNumber(selectedClass, defaultLopId),
    [selectedClass, defaultLopId]
  );

  // Danh sách toàn bộ bài chính tả của lớp từ bảng bai_chinh_ta_hs
  const [lessons, setLessons] = useState<BaiChinhTaRow[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [isLoadingLesson, setIsLoadingLesson] = useState<boolean>(true);

  const currentLesson = useMemo<BaiChinhTaRow | null>(() => {
    if (!lessons.length) return null;
    return lessons.find((l) => l.id === selectedLessonId) || lessons[0];
  }, [lessons, selectedLessonId]);

  const baiChinhTaId = currentLesson?.id ?? null;
  const tieuDe = cleanDbString(currentLesson?.tieu_de) || "";
  const huongDan = cleanDbString(currentLesson?.huong_dan) || "";
  const targetPrompt = cleanDbString(currentLesson?.de_bai_goc) || "";
  const fileAudioMau = cleanDbString(currentLesson?.file_audio_mau);
  const remoteAudioSource = useMemo(
    () => resolveAdminAudioSource(fileAudioMau),
    [fileAudioMau]
  );
  const localFallbackAudio = baiChinhTaId
    ? LOCAL_DICTATION_AUDIO_BY_ID[baiChinhTaId] || null
    : null;
  const audioSource = remoteAudioSource || localFallbackAudio;

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name || params?.ho_ten;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang || params?.ten_ky_nang) {
      setTenKyNang(route?.params?.ten_ky_nang || (params?.ten_ky_nang as string));
    }
  }, [route?.params, (params as any)?.ho_ten, (params as any)?.ten_ky_nang]);

  useEffect(() => {
    setTenKyNang(`Chính tả lớp ${currentLopId}`);
  }, [currentLopId]);

  // ==========================================
  // KHUNG 1: AUDIO VÀ BỘ ĐẾM GIÂY THỰC TẾ (EXPO-AUDIO)
  // ==========================================
  const playerRef = useRef<any>(null);
  const playerSubRef = useRef<any>(null);
  const metadataProbeRef = useRef<any>(null);
  const ttsPauseTimeoutRef = useRef<any>(null);
  const ttsCancelledRef = useRef<boolean>(false);
  const wasPlayingRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentSeconds, setCurrentSeconds] = useState<number>(0);
  const [totalSeconds, setTotalSeconds] = useState<number>(0);
  const timerIntervalRef = useRef<any>(null);

  const clearTimersOnly = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (metadataProbeRef.current) {
      clearInterval(metadataProbeRef.current);
      metadataProbeRef.current = null;
    }
    if (ttsPauseTimeoutRef.current) {
      clearTimeout(ttsPauseTimeoutRef.current);
      ttsPauseTimeoutRef.current = null;
    }
  }, []);

  const stopAndCleanupAudio = useCallback(() => {
    ttsCancelledRef.current = true;
    wasPlayingRef.current = false;
    clearTimersOnly();
    try {
      Speech.stop();
    } catch (_) {}
    if (playerSubRef.current) {
      try {
        playerSubRef.current.remove();
      } catch (_) {}
      playerSubRef.current = null;
    }
    if (playerRef.current) {
      try {
        playerRef.current.pause();
      } catch (_) {}
      try {
        playerRef.current.remove();
      } catch (_) {}
      playerRef.current = null;
    }
    setIsPlaying(false);
    setCurrentSeconds(0);
    setTotalSeconds(0);
  }, [clearTimersOnly]);

  // Dừng hẳn khi phát hết bài (BẮT BUỘC pause() trước khi seekTo(0) để tuyệt đối không tự phát lặp lại)
  const finishAudioAtEnd = useCallback((p?: any) => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    wasPlayingRef.current = false;
    const targetPlayer = p || playerRef.current;
    if (targetPlayer) {
      try {
        targetPlayer.pause();
      } catch (_) {}
      try {
        targetPlayer.seekTo(0);
      } catch (_) {}
    }
    setIsPlaying(false);
    setCurrentSeconds(0);
  }, []);

  // Đọc chính tả dự phòng có ngắt nghỉ từng cụm từ (chỉ dùng khi bài mới trên Admin chưa có bất kỳ file audio nào)
  const speakTargetPromptWithPauses = useCallback(() => {
    if (!targetPrompt) {
      setIsPlaying(false);
      Alert.alert("Thông báo", "Chưa có nội dung bài nghe chính tả.");
      return;
    }

    const phrases = targetPrompt
      .split(/(?<=[.,!?;:\n])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (phrases.length === 0) return;

    ttsCancelledRef.current = false;
    wasPlayingRef.current = true;
    setIsPlaying(true);
    setCurrentSeconds(0);

    // Ước lượng tổng thời gian đọc + nghỉ 2.5s mỗi câu để hiển thị ngay đồng hồ thay vì --:--
    const estimatedTotal = Math.max(
      6,
      phrases.reduce((sum, ph) => sum + Math.max(2, Math.ceil(ph.split(/\s+/).length * 0.65)) + 3, 0)
    );
    setTotalSeconds(estimatedTotal);

    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = setInterval(() => {
      setCurrentSeconds((prev) => (prev < estimatedTotal ? prev + 1 : prev));
    }, 1000);

    const speakNextPhrase = (idx: number) => {
      if (ttsCancelledRef.current || idx >= phrases.length) {
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
        wasPlayingRef.current = false;
        setIsPlaying(false);
        setCurrentSeconds(0);
        return;
      }

      Speech.speak(phrases[idx], {
        language: "vi-VN",
        rate: 0.72,
        onDone: () => {
          if (ttsCancelledRef.current) return;
          if (idx + 1 >= phrases.length) {
            speakNextPhrase(idx + 1);
          } else {
            // Nghỉ 2.5 giây sau mỗi câu/cụm để học sinh kịp viết vào vở
            ttsPauseTimeoutRef.current = setTimeout(() => {
              speakNextPhrase(idx + 1);
            }, 2500);
          }
        },
        onStopped: () => {
          if (ttsCancelledRef.current) {
            setIsPlaying(false);
          }
        },
        onError: () => {
          wasPlayingRef.current = false;
          setIsPlaying(false);
        },
      });
    };

    speakNextPhrase(0);
  }, [targetPrompt]);

  const startPlaybackMonitorTimer = useCallback(() => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    let startedAtLeastOnce = false;
    let ticks = 0;

    timerIntervalRef.current = setInterval(() => {
      ticks += 1;
      const p = playerRef.current;
      if (!p) return;

      const dur = Number(p.duration || 0);
      const cur = Number(p.currentTime || 0);
      const webEnded = Boolean((p as any)?.media?.ended);

      if (dur > 0) {
        setTotalSeconds(Math.round(dur));
      }
      if (cur >= 0) {
        setCurrentSeconds(Math.min(dur > 0 ? Math.round(dur) : Math.floor(cur), Math.floor(cur)));
      }
      if (p.playing && (dur > 0 || cur > 0.1)) {
        startedAtLeastOnce = true;
      }

      // Chỉ kết thúc khi file thực sự phát xong (webEnded hoặc p.playing chuyển về false sau khi đã chạy)
      if (
        webEnded ||
        (startedAtLeastOnce && !p.playing && ticks > 1) ||
        (dur > 0 && cur >= dur && ticks > 2)
      ) {
        finishAudioAtEnd(p);
      }
    }, 250);
  }, [finishAudioAtEnd]);

  // Khởi tạo sẵn AudioPlayer ngay khi vào màn hình / chọn bài để lấy luôn tổng thời lượng (không còn --:--)
  const preloadAudioPlayer = useCallback(
    (sourceToLoad: any, allowFallbackToLocal: boolean, autoPlayAfterLoad = false) => {
      if (!sourceToLoad) return;

      if (playerSubRef.current) {
        try {
          playerSubRef.current.remove();
        } catch (_) {}
        playerSubRef.current = null;
      }
      if (playerRef.current) {
        try {
          playerRef.current.pause();
        } catch (_) {}
        try {
          playerRef.current.remove();
        } catch (_) {}
        playerRef.current = null;
      }
      if (metadataProbeRef.current) {
        clearInterval(metadataProbeRef.current);
        metadataProbeRef.current = null;
      }

      try {
        const p = createAudioPlayer(sourceToLoad);
        p.loop = false;
        playerRef.current = p;

        playerSubRef.current = p.addListener("playbackStatusUpdate", (status: any) => {
          const state = String(status?.playbackState || "").toLowerCase();
          if (status?.error || state.includes("error") || state.includes("fail")) {
            const shouldAutoPlay = wasPlayingRef.current || autoPlayAfterLoad;
            console.warn("Không tải được nguồn audio chính tả, chuyển sang nguồn dự phòng:", sourceToLoad);
            if (allowFallbackToLocal && localFallbackAudio) {
              preloadAudioPlayer(localFallbackAudio, false, shouldAutoPlay);
            } else {
              stopAndCleanupAudio();
              if (shouldAutoPlay) {
                speakTargetPromptWithPauses();
              }
            }
            return;
          }

          const sDur = Number(status?.duration || p.duration || 0);
          if (sDur > 0) {
            setTotalSeconds(Math.round(sDur));
          }

          if (status?.didJustFinish) {
            finishAudioAtEnd(p);
          }
        });

        // Quét nhanh metadata trong vài giây đầu khi mới vào màn hình để hiện tổng giây ngay lập tức
        let probeTicks = 0;
        metadataProbeRef.current = setInterval(() => {
          probeTicks += 1;
          const curP = playerRef.current;
          if (!curP || curP !== p) {
            clearInterval(metadataProbeRef.current);
            metadataProbeRef.current = null;
            return;
          }
          const d = Number(curP.duration || 0);
          if (d > 0) {
            setTotalSeconds(Math.round(d));
            clearInterval(metadataProbeRef.current);
            metadataProbeRef.current = null;
          } else if (probeTicks >= 25) {
            clearInterval(metadataProbeRef.current);
            metadataProbeRef.current = null;
          }
        }, 200);

        if (autoPlayAfterLoad) {
          ensurePrimaryAudioMode();
          wasPlayingRef.current = true;
          p.play();
          setIsPlaying(true);
          startPlaybackMonitorTimer();
        }
      } catch (err) {
        console.warn("Lỗi khởi tạo preload audio chính tả:", err);
        if (allowFallbackToLocal && localFallbackAudio) {
          preloadAudioPlayer(localFallbackAudio, false, autoPlayAfterLoad);
        }
      }
    },
    [
      finishAudioAtEnd,
      localFallbackAudio,
      speakTargetPromptWithPauses,
      startPlaybackMonitorTimer,
      stopAndCleanupAudio,
    ]
  );

  const loadLessonsFromDb = useCallback(async () => {
    setIsLoadingLesson(true);
    try {
      const response = await fetchWithRegion(
        `${API_ENDPOINTS.GET_CHINH_TA_HS}?lop_id=${currentLopId}`
      );
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          setLessons(data);
          setSelectedLessonId((prevId) =>
            prevId && data.some((d: BaiChinhTaRow) => d.id === prevId)
              ? prevId
              : data[0].id
          );
        } else {
          setLessons([]);
          setSelectedLessonId(null);
        }
      }
    } catch (err) {
      console.log("Lỗi tải dữ liệu bai_chinh_ta_hs:", err);
    } finally {
      setIsLoadingLesson(false);
    }
  }, [currentLopId]);

  useFocusEffect(
    useCallback(() => {
      loadLessonsFromDb();
      return () => {
        stopAndCleanupAudio();
      };
    }, [loadLessonsFromDb, stopAndCleanupAudio])
  );

  // KHUNG 2: BÀI LÀM & NHẬN DẠNG OCR THẬT
  const [hasCapturedImage, setHasCapturedImage] = useState<boolean>(false);
  const [capturedImageUri, setCapturedImageUri] = useState<string | null>(null);
  const [capturedImageBase64, setCapturedImageBase64] = useState<string | null>(null);
  const [capturedImageMime, setCapturedImageMime] = useState<string>("image/jpeg");
  const [capturedImageAspect, setCapturedImageAspect] = useState<number>(1.75);
  const [ocrWordsCache, setOcrWordsCache] = useState<OcrWordFromAi[]>([]);
  const [isManualTextEdited, setIsManualTextEdited] = useState<boolean>(false);
  const [isOcrLoading, setIsOcrLoading] = useState<boolean>(false);

  const [submissionText, setSubmissionText] = useState<string>("");
  const [isGraded, setIsGraded] = useState<boolean>(false);
  const [gradingResult, setGradingResult] = useState<ScoringResult | null>(null);
  const [capturedTime, setCapturedTime] = useState<string>("");

  // CHẾ ĐỘ DÒ TỪNG CHỮ THẬT CHẬM VÀ KỸ CÀNG
  const [slowCarefulMode, setSlowCarefulMode] = useState<boolean>(true);
  const [slowSpeedPreset, setSlowSpeedPreset] = useState<"slow" | "very_slow_voice">("slow");
  // Chế độ tách vùng đoạn văn & khử nhiễu lưới ô ly cho bài viết dài từ 2 đoạn trở lên (mặc định bật cho Lớp 3)
  const [splitLongPageMode, setSplitLongPageMode] = useState<boolean>(
    Boolean(multiRegionOcrDefault || defaultLopId >= 3)
  );
  const [isInspectingWords, setIsInspectingWords] = useState<boolean>(false);
  const [isInspectPaused, setIsInspectPaused] = useState<boolean>(false);
  const [inspectCurrentIdx, setInspectCurrentIdx] = useState<number>(-1);
  const [selectedTokenIdx, setSelectedTokenIdx] = useState<number | null>(null);
  const inspectTimerRef = useRef<any>(null);
  const inspectorCardYRef = useRef<number>(0);

  const stopWordInspectionTimer = useCallback(() => {
    if (inspectTimerRef.current) {
      clearTimeout(inspectTimerRef.current);
      inspectTimerRef.current = null;
    }
  }, []);

  // Tự động đẩy khung nhập liệu lên trên bàn phím (Android & iOS)
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const khung2YRef = useRef<number>(0);
  const capturedContainerYRef = useRef<number>(0);
  const ocrBoxYRef = useRef<number>(0);
  const isOcrFocusedRef = useRef<boolean>(false);
  const [keyboardHeight, setKeyboardHeight] = useState<number>(0);

  const scrollToOcrInput = useCallback((delayMs = 120) => {
    setTimeout(() => {
      const targetY =
        khung2YRef.current +
        capturedContainerYRef.current +
        ocrBoxYRef.current -
        30;
      if (targetY > 0) {
        scrollViewRef.current?.scrollTo({
          y: Math.max(0, targetY),
          animated: true,
        });
      } else {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }
    }, delayMs);
  }, []);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e?.endCoordinates?.height || 280;
      setKeyboardHeight(h);
      if (isOcrFocusedRef.current) {
        scrollToOcrInput(80);
      }
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollToOcrInput]);

  // Khi học sinh chuyển sang bài chính tả khác hoặc đổi lớp -> reset trạng thái nghe & bài chấm cũ
  const handleSelectLesson = (lessonId: number) => {
    if (lessonId === selectedLessonId) return;
    stopAndCleanupAudio();
    stopWordInspectionTimer();
    setIsInspectingWords(false);
    setInspectCurrentIdx(-1);
    setSelectedTokenIdx(null);
    setSelectedLessonId(lessonId);
    setIsGraded(false);
    setGradingResult(null);
    setSubmissionText("");
    setOcrWordsCache([]);
    setIsManualTextEdited(false);
  };

  useEffect(() => {
    stopAndCleanupAudio();
    stopWordInspectionTimer();
    setIsInspectingWords(false);
    setInspectCurrentIdx(-1);
    setSelectedTokenIdx(null);
    setIsGraded(false);
    setGradingResult(null);
    setSubmissionText("");
    setOcrWordsCache([]);
    setIsManualTextEdited(false);
  }, [currentLopId, stopAndCleanupAudio, stopWordInspectionTimer]);

  useEffect(() => {
    return () => {
      stopWordInspectionTimer();
    };
  }, [stopWordInspectionTimer]);

  // Tự động nạp metadata tổng thời lượng ngay khi vừa mở màn hình hoặc đổi bài chính tả
  useEffect(() => {
    stopAndCleanupAudio();
    const initialSource = remoteAudioSource || localFallbackAudio;
    if (initialSource) {
      const canFallback = Boolean(remoteAudioSource && localFallbackAudio);
      preloadAudioPlayer(initialSource, canFallback, false);
    } else if (targetPrompt) {
      const phrases = targetPrompt
        .split(/(?<=[.,!?;:\n])\s+|\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const estimatedTotal = Math.max(
        6,
        phrases.reduce((sum, ph) => sum + Math.max(2, Math.ceil(ph.split(/\s+/).length * 0.65)) + 3, 0)
      );
      setTotalSeconds(estimatedTotal);
    }
    return () => {
      stopAndCleanupAudio();
    };
  }, [baiChinhTaId, remoteAudioSource?.uri, localFallbackAudio, targetPrompt]);

  const handleTogglePlayAudio = () => {
    ensurePrimaryAudioMode();

    if (!audioSource) {
      if (targetPrompt) {
        if (isPlaying) {
          ttsCancelledRef.current = true;
          wasPlayingRef.current = false;
          clearTimersOnly();
          try {
            Speech.stop();
          } catch (_) {}
          setIsPlaying(false);
        } else {
          speakTargetPromptWithPauses();
        }
        return;
      }
      Alert.alert("Thông báo", "Chưa có bài nghe");
      return;
    }

    try {
      if (isPlaying) {
        ttsCancelledRef.current = true;
        wasPlayingRef.current = false;
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
        if (ttsPauseTimeoutRef.current) {
          clearTimeout(ttsPauseTimeoutRef.current);
          ttsPauseTimeoutRef.current = null;
        }
        try {
          Speech.stop();
        } catch (_) {}
        if (playerRef.current) {
          try {
            playerRef.current.pause();
          } catch (_) {}
        }
        setIsPlaying(false);
      } else {
        if (!playerRef.current) {
          const initialSource = remoteAudioSource || localFallbackAudio;
          const canFallback = Boolean(remoteAudioSource && localFallbackAudio);
          preloadAudioPlayer(initialSource, canFallback, true);
          return;
        }

        const p = playerRef.current;
        p.loop = false;
        const dur = Number(p.duration || totalSeconds || 0);
        const cur = Number(p.currentTime || 0);
        const webEnded = Boolean((p as any)?.media?.ended);

        if (webEnded || (dur > 0 && cur >= dur - 0.1)) {
          try {
            p.seekTo(0);
          } catch (_) {}
          setCurrentSeconds(0);
        }

        wasPlayingRef.current = true;
        p.play();
        setIsPlaying(true);
        startPlaybackMonitorTimer();
      }
    } catch (error) {
      console.error("Audio playback error:", error);
      stopAndCleanupAudio();
      speakTargetPromptWithPauses();
    }
  };

  const formatTime = (secs: number) => {
    const safe = Math.max(0, Math.floor(secs || 0));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m < 10 ? "0" + m : m}:${s < 10 ? "0" + s : s}`;
  };

  useEffect(() => {
    const targetParagraphCount = targetPrompt
      .trim()
      .split(/\r?\n+/)
      .map((p) => p.trim())
      .filter(Boolean).length;
    const targetWordsLen = targetPrompt.trim().split(/\s+/).filter(Boolean).length;
    setSplitLongPageMode(
      Boolean(
        multiRegionOcrDefault ||
          currentLopId >= 3 ||
          targetParagraphCount >= 2 ||
          targetWordsLen >= 40
      )
    );
  }, [currentLopId, multiRegionOcrDefault, targetPrompt]);

  const extractBase64FromUriFallback = async (uri: string): Promise<string | null> => {
    try {
      const resp = await fetch(uri);
      const blob = await resp.blob();
      return await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const resStr = typeof reader.result === "string" ? reader.result : "";
          const b64 = resStr.includes(",") ? resStr.split(",")[1] : resStr;
          resolve(b64 || null);
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };

  // Chuẩn hóa ảnh trên Web: giữ cạnh dài 1500px–2000px & tăng nhẹ contrast tách nét mực khỏi lưới ô ly
  // (Trên Android/iOS ảnh gốc quality=1 sẽ được Backend chuẩn hóa tương đương bằng jpeg-js)
  const prepareHighResContrastImageOnWeb = async (
    uri: string
  ): Promise<{ base64: string; mime: string; width: number; height: number } | null> => {
    if (
      Platform.OS !== "web" ||
      typeof window === "undefined" ||
      typeof document === "undefined"
    ) {
      return null;
    }
    return await new Promise((resolve) => {
      try {
        const img = new window.Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const srcW = img.naturalWidth || img.width;
            const srcH = img.naturalHeight || img.height;
            if (!srcW || !srcH) {
              resolve(null);
              return;
            }
            const longEdge = Math.max(srcW, srcH);
            let dstW = srcW;
            let dstH = srcH;
            if (longEdge < 1500) {
              const scale = 1750 / longEdge;
              dstW = Math.round(srcW * scale);
              dstH = Math.round(srcH * scale);
            } else if (longEdge > 2100) {
              const scale = 1950 / longEdge;
              dstW = Math.round(srcW * scale);
              dstH = Math.round(srcH * scale);
            }

            const canvas = document.createElement("canvas");
            canvas.width = dstW;
            canvas.height = dstH;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, dstW, dstH);
            ctx.filter = "contrast(1.16) brightness(1.03)";
            ctx.drawImage(img, 0, 0, dstW, dstH);

            const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
            const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
            if (!b64) {
              resolve(null);
              return;
            }
            resolve({
              base64: b64,
              mime: "image/jpeg",
              width: dstW,
              height: dstH,
            });
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = uri;
      } catch {
        resolve(null);
      }
    });
  };

  const applyNewCapturedAsset = async (
    asset: ImagePicker.ImagePickerAsset,
    labelStr: string
  ) => {
    stopWordInspectionTimer();
    setIsInspectingWords(false);
    setInspectCurrentIdx(-1);
    setSelectedTokenIdx(null);

    const photoUri = asset.uri;
    setCapturedImageUri(photoUri);
    setHasCapturedImage(true);
    if (asset.width && asset.height && asset.height > 0) {
      // Hỗ trợ cả ảnh trang vở dọc (portrait 9:16 ~ 0.45) không bị bóp méo tỷ lệ khung khoanh lỗi
      const ratio = Math.max(0.35, Math.min(3.5, asset.width / asset.height));
      setCapturedImageAspect(ratio);
    } else {
      setCapturedImageAspect(1.75);
    }

    let mime = asset.mimeType || "image/jpeg";
    let b64 = asset.base64 || null;

    if (photoUri && Platform.OS === "web") {
      const enhancedWeb = await prepareHighResContrastImageOnWeb(photoUri);
      if (enhancedWeb) {
        b64 = enhancedWeb.base64;
        mime = enhancedWeb.mime;
        if (enhancedWeb.height > 0) {
          setCapturedImageAspect(
            Math.max(0.35, Math.min(3.5, enhancedWeb.width / enhancedWeb.height))
          );
        }
      }
    }

    if (!b64 && photoUri) {
      b64 = await extractBase64FromUriFallback(photoUri);
    }
    setCapturedImageMime(mime);
    setCapturedImageBase64(b64);

    // Xóa văn bản bài cũ để bắt buộc nhận dạng OCR thật từ ảnh mới chụp
    setSubmissionText("");
    setOcrWordsCache([]);
    setIsManualTextEdited(false);
    setCapturedTime(labelStr);
    setIsGraded(false);
    setGradingResult(null);
  };

  const handleCaptureRealCamera = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Cần cấp quyền Camera",
          "Em hãy cấp quyền sử dụng máy ảnh trong cài đặt thiết bị để chụp bài làm nhé!"
        );
        return;
      }

      // Giữ nguyên độ phân giải gốc (quality: 1) và tắt ép cắt khung vuông với bài dài Lớp 3 để không bị khuyết dòng cuối trang
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: currentLopId < 3,
        quality: 1,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const now = new Date();
        const timeStr = now.toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        await applyNewCapturedAsset(
          result.assets[0],
          `Ảnh chụp từ Camera lúc ${timeStr}`
        );

        Alert.alert(
          "📸 Chụp bài làm thành công!",
          "Ảnh bài viết tay đã sẵn sàng! Em hãy nhấn nút chấm điểm bên dưới để hệ thống AI nhận dạng và dò từng chữ nhé."
        );
      }
    } catch (error) {
      console.error("Lỗi mở camera:", error);
      Alert.alert(
        "Thông báo",
        "Không thể mở camera trên môi trường này. Em có thể bấm chọn tệp ảnh có sẵn nhé!"
      );
    }
  };

  const handlePickFileOrGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Cần cấp quyền thư viện",
          "Em hãy cấp quyền truy cập thư viện ảnh để chọn bài làm nhé!"
        );
        return;
      }

      // Giữ trọn trang vở gốc (allowsEditing: false, quality: 1) tránh bị crop cụt đoạn 2 hoặc giảm độ nét dưới 1500px
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        await applyNewCapturedAsset(
          result.assets[0],
          "Ảnh bài làm chọn từ thiết bị"
        );

        Alert.alert(
          "✅ Tải ảnh thành công!",
          "Đã tải ảnh bài làm vào khung. Em hãy nhấn nút chấm điểm bên dưới để AI nhận dạng và dò từng chữ nhé!"
        );
      }
    } catch (error) {
      console.error("Lỗi chọn ảnh:", error);
    }
  };

  // ==========================================
  // BỘ MÁY CHẤM ĐIỂM & DÒ KỸ TỪNG CHỮ CÁI / DẤU THANH
  // ==========================================
  const evaluateWritingAlgorithm = (
    studentText: string,
    targetText: string,
    aiWords: OcrWordFromAi[] = []
  ): ScoringResult => {
    let score = 10.0;
    const deductions: string[] = [];
    const errors: WordError[] = [];
    const tokens: InspectedWordToken[] = [];

    const targetLines = targetText
      .trim()
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const studentLines = studentText
      .trim()
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    // Nếu học sinh viết gộp dòng hoặc khác số dòng quá nhiều thì gióng hàng toàn văn bản, ngược lại gióng theo từng dòng
    const lineCountMatches =
      targetLines.length > 0 &&
      Math.abs(targetLines.length - studentLines.length) <= 1;

    const linePairs: { tWords: string[]; sWords: string[]; lineIdx: number }[] = [];
    if (lineCountMatches) {
      const maxL = Math.max(targetLines.length, studentLines.length);
      for (let li = 0; li < maxL; li++) {
        linePairs.push({
          lineIdx: li,
          tWords: (targetLines[li] || "").split(/\s+/).filter(Boolean),
          sWords: (studentLines[li] || "").split(/\s+/).filter(Boolean),
        });
      }
    } else {
      linePairs.push({
        lineIdx: 0,
        tWords: targetText.trim().split(/\s+/).filter(Boolean),
        sWords: studentText.trim().split(/\s+/).filter(Boolean),
      });
    }

    // Lập chỉ mục tọa độ bbox từ Gemini Vision OCR cho từng từ học sinh viết (tự động tiến con trỏ trên trang viết nhiều dòng Lớp 3)
    let flatAiCursor = 0;
    const findAiWordMeta = (lineIdx: number, sWordIdx: number, sWord: string) => {
      if (!aiWords || aiWords.length === 0) return null;
      const cleanTarget = splitTokenPunctuation(sWord).core.toLowerCase();

      // 1. Ưu tiên khớp cùng line_index & word_index gần vị trí con trỏ hiện tại và cập nhật luôn flatAiCursor
      if (lineCountMatches) {
        const byLineIdx = aiWords.findIndex(
          (w, idx) =>
            idx >= Math.max(0, flatAiCursor - 2) &&
            Number(w.line_index) === lineIdx &&
            Math.abs(Number(w.word_index ?? sWordIdx) - sWordIdx) <= 2 &&
            splitTokenPunctuation(w.student_word || "").core.toLowerCase() === cleanTarget
        );
        if (byLineIdx >= 0) {
          flatAiCursor = byLineIdx + 1;
          return aiWords[byLineIdx];
        }
      }

      // 2. Dò tuần tự theo thứ tự đọc từ trên xuống dưới (phù hợp trang vở dài 10–18 dòng)
      for (let k = flatAiCursor; k < Math.min(aiWords.length, flatAiCursor + 8); k++) {
        const cand = aiWords[k];
        if (
          splitTokenPunctuation(cand?.student_word || "").core.toLowerCase() ===
          cleanTarget
        ) {
          flatAiCursor = k + 1;
          return cand;
        }
      }
      if (flatAiCursor < aiWords.length) {
        const fallbackCand = aiWords[flatAiCursor];
        flatAiCursor += 1;
        return fallbackCand;
      }
      return null;
    };

    let spellingDeduction = 0.0;
    const totalLinesForFallback = Math.max(linePairs.length, studentLines.length, 1);

    for (const lp of linePairs) {
      const aligned = alignWordSequences(lp.tWords, lp.sWords);

      aligned.forEach((pair, localIdx) => {
        const sWord = pair.student;
        const tWord = pair.expected;
        const analysis = analyzeVietnameseWordDifference(sWord, tWord);
        const aiMeta = sWord ? findAiWordMeta(lp.lineIdx, pair.sIdx, sWord) : null;

        // Tính tọa độ khoanh lỗi từ bbox thật của Gemini Vision (0..1000), nếu không có mới ước lượng theo dòng/cột
        let topRatio =
          totalLinesForFallback <= 1
            ? 0.34
            : 0.14 + (lp.lineIdx / Math.max(totalLinesForFallback - 1, 1)) * 0.68;
        let leftRatio =
          0.08 + (pair.sIdx / Math.max(lp.sWords.length, 5)) * 0.76;
        let widthRatio = 0.14;
        let heightRatio = totalLinesForFallback >= 6 ? 0.075 : 0.18;

        const b = aiMeta?.bbox;
        if (
          b &&
          typeof b.ymin === "number" &&
          typeof b.xmin === "number" &&
          typeof b.ymax === "number" &&
          typeof b.xmax === "number" &&
          b.xmax > b.xmin &&
          b.ymax > b.ymin
        ) {
          const padX = 0.01;
          const padY = totalLinesForFallback >= 6 ? 0.008 : 0.018;
          leftRatio = Math.max(0.005, b.xmin / 1000 - padX);
          topRatio = Math.max(0.005, b.ymin / 1000 - padY);
          widthRatio = Math.min(
            0.99 - leftRatio,
            Math.max(0.055, (b.xmax - b.xmin) / 1000 + padX * 2)
          );
          heightRatio = Math.min(
            0.99 - topRatio,
            Math.max(0.045, (b.ymax - b.ymin) / 1000 + padY * 2)
          );
        }

        // Nếu bộ phân tích xác định chữ giống nhau nhưng AI OCR phát hiện lỗi đặt sai nét/dấu trên giấy viết tay
        let isCorrect = analysis.isExact;
        let errorType = analysis.errorType;
        let detail = analysis.detail;
        let penalty = analysis.penalty;

        if (
          isCorrect &&
          aiMeta &&
          aiMeta.is_correct === false &&
          aiMeta.error_type &&
          aiMeta.error_type !== "null"
        ) {
          isCorrect = false;
          errorType = aiMeta.error_type;
          detail =
            cleanDbString(aiMeta.detail) ||
            `Phát hiện nét chữ chưa chuẩn ở từ "${sWord}" (chuẩn: "${tWord}").`;
          penalty = 0.5;
        } else if (!isCorrect && aiMeta && cleanDbString(aiMeta.detail)) {
          // Bổ sung nhận xét nét viết tay từ AI nếu có
          detail = analysis.detail;
        }

        const tokenObj: InspectedWordToken = {
          index: tokens.length,
          lineIndex: lp.lineIdx,
          wordIndexInLine: localIdx,
          studentWord: sWord || "(thiếu chữ)",
          expectedWord: tWord || "(dư chữ)",
          isCorrect,
          errorType,
          detail,
          charCells: buildCharDiffCells(
            splitTokenPunctuation(sWord).core || sWord,
            splitTokenPunctuation(tWord).core || tWord
          ),
          boxTopRatio: topRatio,
          boxLeftRatio: leftRatio,
          boxWidthRatio: widthRatio,
          boxHeightRatio: heightRatio,
        };
        tokens.push(tokenObj);

        if (!isCorrect) {
          spellingDeduction += penalty;
          deductions.push(
            `❌ Dòng ${lp.lineIdx + 1}: ${detail} (trừ ${penalty.toFixed(2).replace(/\.00$/, ".0").replace(/0$/, "")} điểm)`
          );
          errors.push({
            lineIndex: lp.lineIdx,
            wordIndex: pair.sIdx,
            wrongWord: sWord || "(bỏ sót)",
            correctWord: tWord || "(viết dư)",
            errorType: errorType || "sai_chinh_ta",
            detail,
            boxTopRatio: topRatio,
            boxLeftRatio: leftRatio,
            boxWidthRatio: widthRatio,
            boxHeightRatio: heightRatio,
          });
        }
      });
    }

    spellingDeduction = Math.min(spellingDeduction, 8.0);
    score = Math.max(0.0, Math.min(10.0, 10.0 - spellingDeduction));
    score = Math.round(score * 10) / 10;

    let rankCode = "A+";
    let rankName = "Xuất sắc tuyệt đối";
    let badgeColor = "#16a34a";
    let rankDesc =
      "Chữ viết hoàn hảo, đúng tuyệt đối từng chữ cái, dấu thanh và dấu câu.";

    if (!errors.length && score >= 9.9) {
      rankCode = "A+";
      rankName = "Xuất sắc tuyệt đối";
      badgeColor = "#16a34a";
    } else if (score >= 9.0) {
      rankCode = "A";
      rankName = "Xuất sắc";
      badgeColor = "#16a34a";
      rankDesc = `Bài viết rất tốt nhưng vẫn còn ${errors.length} lỗi nhỏ về chữ cái/dấu câu cần lưu ý sửa lại cho trọn vẹn.`;
    } else if (score >= 8.0) {
      rankCode = "B+";
      rankName = "Khá giỏi";
      badgeColor = "#2563eb";
      rankDesc = `Con viết khá rõ chữ nhưng mắc ${errors.length} lỗi chính tả/dấu thanh. Con hãy xem kỹ từng chữ được khoanh đỏ bên dưới nhé!`;
    } else if (score >= 7.0) {
      rankCode = "B";
      rankName = "Khá";
      badgeColor = "#ca8a04";
      rankDesc = `Bài viết còn ${errors.length} lỗi chính tả. Con cần rèn thêm cách phân biệt phụ âm đầu và vị trí đặt dấu thanh.`;
    } else if (score >= 5.0) {
      rankCode = "C";
      rankName = "Trung bình";
      badgeColor = "#ea580c";
      rankDesc = `Phát hiện ${errors.length} lỗi sai so với đề bài mẫu. Con hãy luyện viết lại các chữ bị khoanh đỏ nhé.`;
    } else {
      rankCode = "D";
      rankName = "Cần cố gắng thêm";
      badgeColor = "#dc2626";
      rankDesc = `Bài viết còn sai hoặc thiếu nhiều chữ (${errors.length} lỗi). Con hãy nghe lại thật chậm và tập viết lại từng câu nhé!`;
    }

    const hasErrors = errors.length > 0 || deductions.length > 0;

    return {
      score,
      rankCode,
      rankName,
      badgeColor,
      rankDesc,
      deductions,
      recognizedText: studentText,
      hasErrors,
      errors,
      tokens,
    };
  };

  // Chạy hoạt ảnh dò chậm từng chữ 1 -> N (dừng lâu hơn ở chữ sai + đọc giọng nhắc lỗi nếu bật)
  const runSlowWordByWordSequence = useCallback(
    (tokensList: InspectedWordToken[], startAt = 0) => {
      stopWordInspectionTimer();
      if (!tokensList || tokensList.length === 0) {
        setIsInspectingWords(false);
        return;
      }

      setIsInspectingWords(true);
      setIsInspectPaused(false);
      setInspectCurrentIdx(startAt);
      setSelectedTokenIdx(startAt);

      const stepFn = (idx: number) => {
        if (idx >= tokensList.length) {
          setIsInspectingWords(false);
          setInspectCurrentIdx(tokensList.length - 1);
          // Tự động chọn từ sai đầu tiên (nếu có) khi dò xong để học sinh dễ quan sát
          const firstWrong = tokensList.find((t) => !t.isCorrect);
          if (firstWrong) {
            setSelectedTokenIdx(firstWrong.index);
          }
          return;
        }

        setInspectCurrentIdx(idx);
        setSelectedTokenIdx(idx);

        const tok = tokensList[idx];
        const baseDelay = slowSpeedPreset === "very_slow_voice" ? 1450 : 850;
        const stepDelay = tok.isCorrect ? baseDelay : baseDelay + 950;

        if (!tok.isCorrect && slowSpeedPreset === "very_slow_voice") {
          try {
            Speech.stop();
            Speech.speak(
              `Chữ ${tok.studentWord} chưa đúng, viết chuẩn là ${tok.expectedWord}.`,
              { language: "vi-VN", rate: 0.85 }
            );
          } catch (_) {}
        }

        inspectTimerRef.current = setTimeout(() => {
          stepFn(idx + 1);
        }, stepDelay);
      };

      stepFn(startAt);
    },
    [slowSpeedPreset, stopWordInspectionTimer]
  );

  const handleTogglePauseInspection = () => {
    if (!gradingResult?.tokens?.length) return;
    if (isInspectPaused) {
      const nextIdx =
        inspectCurrentIdx >= 0 && inspectCurrentIdx < gradingResult.tokens.length - 1
          ? inspectCurrentIdx + 1
          : 0;
      runSlowWordByWordSequence(gradingResult.tokens, nextIdx);
    } else {
      stopWordInspectionTimer();
      try {
        Speech.stop();
      } catch (_) {}
      setIsInspectPaused(true);
    }
  };

  const performHandwritingOcrFromPhoto = async (): Promise<{
    text: string;
    words: OcrWordFromAi[];
  } | null> => {
    let b64 = capturedImageBase64;
    if (!b64 && capturedImageUri) {
      b64 = await extractBase64FromUriFallback(capturedImageUri);
      if (b64) setCapturedImageBase64(b64);
    }

    if (!b64) {
      Alert.alert(
        "Không đọc được dữ liệu ảnh",
        "Em hãy chụp lại ảnh bài viết rõ nét hơn hoặc nhập nội dung chữ viết vào ô bên dưới để chấm điểm nhé!"
      );
      return null;
    }

    setIsOcrLoading(true);
    // Tăng timeout request OCR lên 65 giây (>= 30s) để bài viết dài nhiều đoạn Lớp 3 xử lý trọn vẹn
    const ocrAbortCtrl = new AbortController();
    const ocrTimeoutId = setTimeout(() => ocrAbortCtrl.abort(), 65000);

    try {
      const targetParagraphCount = targetPrompt
        .trim()
        .split(/\r?\n+/)
        .map((p) => p.trim())
        .filter(Boolean).length;
      const shouldSplitRegions =
        splitLongPageMode || currentLopId >= 3 || targetParagraphCount >= 2;

      const res = await fetchWithRegion(API_ENDPOINTS.OCR_CHINH_TA_HS, {
        method: "POST",
        signal: ocrAbortCtrl.signal,
        body: JSON.stringify({
          image_base64: b64,
          mime_type: capturedImageMime || "image/jpeg",
          target_text: targetPrompt,
          careful_mode: slowCarefulMode,
          lop_id: currentLopId,
          split_long_page: shouldSplitRegions,
        }),
      });
      clearTimeout(ocrTimeoutId);

      const rawText = await res.text();
      // In thẳng chuỗi phản hồi gốc trước khi parse JSON để kiểm tra đầy đủ đoạn 1, đoạn 2 hoặc lỗi cắt cụt
      console.log(
        `📜 [OCR Client RAW HTTP response.text | Lớp ${currentLopId} | status=${res.status} | len=${rawText.length}]:`,
        rawText
      );

      let data: any = null;
      try {
        data = JSON.parse(rawText);
      } catch (parseErr) {
        console.error("❌ Lỗi JSON.parse trên phản hồi OCR:", parseErr, rawText);
        data = null;
      }

      if (Array.isArray(data?.raw_responses)) {
        data.raw_responses.forEach((seg: any) => {
          console.log(
            `📜 [Gemini Model RAW response.text | ${seg?.region} | finishReason=${seg?.finish_reason}]:\n`,
            seg?.raw_text
          );
        });
      }

      if (!res.ok || !data?.success || typeof data?.transcribed_text !== "string") {
        const msg =
          data?.message ||
          "Chưa kết nối được dịch vụ nhận dạng chữ viết tay trên Backend (hãy kiểm tra đã khởi động lại node backend/server.js chưa). Em cũng có thể gõ chữ trong ảnh vào ô nhập để đối chiếu ngay!";
        Alert.alert("Chưa nhận dạng được ảnh chữ viết", msg);
        return null;
      }

      const cleanTranscribed = data.transcribed_text.trim();
      const wordsArr: OcrWordFromAi[] = Array.isArray(data.words) ? data.words : [];
      setSubmissionText(cleanTranscribed);
      setOcrWordsCache(wordsArr);
      setIsManualTextEdited(false);
      return { text: cleanTranscribed, words: wordsArr };
    } catch (err: any) {
      clearTimeout(ocrTimeoutId);
      const isAborted = err?.name === "AbortError";
      Alert.alert(
        isAborted ? "Quá thời gian chờ nhận dạng" : "Lỗi kết nối nhận dạng ảnh",
        isAborted
          ? "Ảnh bài làm dài và mất quá 65 giây để xử lý. Em hãy thử bấm quét lại với mạng ổn định hơn hoặc gõ bổ sung vào ô bên dưới nhé!"
          : "Không gọi được API nhận dạng chữ viết tay (/api/ocr-chinh-ta-hs). Bạn hãy khởi động lại node backend/server.js hoặc nhập văn bản bài làm vào ô bên dưới nhé!"
      );
      return null;
    } finally {
      clearTimeout(ocrTimeoutId);
      setIsOcrLoading(false);
    }
  };

  const handleGradeSubmission = async () => {
    if (!hasCapturedImage || !capturedImageUri) {
      Alert.alert(
        "Thông báo",
        "Bạn chưa chụp kết quả! Em hãy chụp ảnh bài làm hoặc chọn ảnh trước khi chấm điểm nhé."
      );
      return;
    }

    if (!targetPrompt.trim()) {
      Alert.alert(
        "Thông báo",
        "Chưa có đề bài gốc trong cơ sở dữ liệu để đối chiếu chấm điểm."
      );
      return;
    }

    Keyboard.dismiss();
    stopWordInspectionTimer();

    let textToEvaluate = submissionText.trim();
    let aiWordsToUse = ocrWordsCache;

    // Nếu chưa có văn bản nhận dạng (hoặc người dùng chưa tự gõ tay), BẮT BUỘC nhận dạng OCR thật từ ảnh (TUYỆT ĐỐI KHÔNG copy đề bài gốc!)
    if (!textToEvaluate || (!isManualTextEdited && ocrWordsCache.length === 0)) {
      const ocrOut = await performHandwritingOcrFromPhoto();
      if (!ocrOut || !ocrOut.text) {
        return;
      }
      textToEvaluate = ocrOut.text;
      aiWordsToUse = ocrOut.words;
    }

    const result = evaluateWritingAlgorithm(
      textToEvaluate,
      targetPrompt,
      aiWordsToUse
    );
    setGradingResult(result);
    setIsGraded(true);

    if (slowCarefulMode && result.tokens.length > 0) {
      runSlowWordByWordSequence(result.tokens, 0);
      setTimeout(() => {
        if (inspectorCardYRef.current > 0) {
          scrollViewRef.current?.scrollTo({
            y: Math.max(0, inspectorCardYRef.current - 20),
            animated: true,
          });
        }
      }, 200);
    } else {
      setIsInspectingWords(false);
      setInspectCurrentIdx(result.tokens.length - 1);
      const firstErr = result.tokens.find((t) => !t.isCorrect);
      setSelectedTokenIdx(firstErr ? firstErr.index : 0);
    }

    const userId =
      route?.params?.id_nguoi_dung || (params as any)?.id_nguoi_dung || 1;

    try {
      await Promise.all([
        fetchWithRegion(API_ENDPOINTS.SAVE_KET_QUA_CHINH_TA_HS, {
          method: "POST",
          body: JSON.stringify({
            nguoi_dung_id: userId,
            bai_chinh_ta_id: baiChinhTaId || null,
            lop_id: currentLopId,
            van_ban_ocr: result.recognizedText,
            duong_dan_anh_goc: capturedImageUri,
            duong_dan_anh_khoanh_loi: null,
            tong_tu_sai: result.errors.length,
            chi_tiet_loi: result.errors,
            diem_so: result.score,
          }),
        }),
        fetchWithRegion(API_ENDPOINTS.SAVE_YEU_CAU_OCR, {
          method: "POST",
          body: JSON.stringify({
            nguoi_dung_id: userId,
            loai_doi_tuong: "hoc_sinh",
            duong_dan_anh: capturedImageUri,
            van_ban_nhan: result.recognizedText,
            do_chinh_xac: result.score * 10,
            ngon_ngu_nhan: "vi",
            trang_thai: "hoan_thanh",
          }),
        }).catch(() => null),
      ]);
    } catch (e) {
      console.log("Lỗi lưu kết quả chính tả vào MySQL:", e);
    }
  };

  const showResults =
    hasCapturedImage &&
    Boolean(capturedImageUri) &&
    isGraded &&
    Boolean(gradingResult);

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <Header
        name={name}
        classes={classes}
        selectedClass={selectedClass}
        setSelectedClass={setSelectedClass}
        navigation={navigation}
        route={route}
        onBack={() =>
          navigation?.canGoBack?.()
            ? navigation.goBack()
            : navigation?.navigate?.("HomePrimary")
        }
      />

      {/* Banner Kỹ năng */}
      <View style={styles.bannerContainer}>
        <ImageBackground
          source={require("@/assets/images/banner-chuong-trinh.png")}
          style={styles.bannerBackground}
          resizeMode="contain"
        >
          <View style={styles.bannerTextContainer}>
            <Text style={styles.bannerTitle}>KỸ NĂNG</Text>
            <Text style={styles.bannerSubtitle}>{tenKyNang}</Text>
          </View>
        </ImageBackground>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={true}
          contentContainerStyle={[
            styles.scrollContent,
            keyboardHeight > 0 && { paddingBottom: keyboardHeight + 120 },
          ]}
        >
        {/* Nút chuyển bài gọn như tab chế độ (chỉ hiện khi lớp đó có từ 2 bài chính tả trở lên) */}
        {lessons.length > 1 && (
          <View style={styles.compactTabsRow}>
            {lessons.map((item, idx) => {
              const isSelected = currentLesson?.id === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.compactTabPill,
                    isSelected && styles.compactTabPillActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => handleSelectLesson(item.id)}
                >
                  <Text
                    style={[
                      styles.compactTabText,
                      isSelected && styles.compactTabTextActive,
                    ]}
                  >
                    Bài {idx + 1}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* ======================================================== */}
        {/* KHUNG 1: NGHE (TỪ BẢNG bai_chinh_ta_hs) */}
        {/* ======================================================== */}
        <View style={styles.storyBox}>
          <View style={styles.tabHeader}>
            <Text style={styles.tabTitle}>1. Nghe</Text>
          </View>

          {tieuDe ? <Text style={styles.lessonTitleText}>{tieuDe}</Text> : null}

          <Text style={styles.instructionText}>
            {huongDan ||
              "Em hãy nhấn nút Play (▶️) để nghe sau đó viết lại vô vở:"}
          </Text>

          {isLoadingLesson && !currentLesson ? (
            <View style={styles.emptyAudioBox}>
              <ActivityIndicator size="small" color="#2563EB" />
              <Text style={styles.emptyAudioText}>Đang tải bài nghe...</Text>
            </View>
          ) : audioSource ? (
            <View style={styles.audioPlayerContainer}>
              <TouchableOpacity
                style={[
                  styles.playButtonCircle,
                  isPlaying && styles.playingButtonCircle,
                ]}
                onPress={handleTogglePlayAudio}
                activeOpacity={0.8}
              >
                <Text style={styles.playIconText}>{isPlaying ? "⏸️" : "▶️"}</Text>
              </TouchableOpacity>

              <View style={styles.audioProgressWrapper}>
                <View style={styles.progressBarBackground}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${
                          totalSeconds > 0
                            ? Math.min(100, (currentSeconds / totalSeconds) * 100)
                            : isPlaying
                            ? 35
                            : 0
                        }%`,
                      },
                    ]}
                  />
                </View>
                <View style={styles.timeRow}>
                  <Text style={styles.timeNumberText}>
                    {formatTime(currentSeconds)}
                  </Text>
                  <Text style={styles.timeNumberText}>
                    {totalSeconds > 0 ? formatTime(totalSeconds) : "--:--"}
                  </Text>
                </View>
              </View>
            </View>
          ) : targetPrompt ? (
            <TouchableOpacity
              style={styles.ttsFallbackBtn}
              onPress={handleTogglePlayAudio}
              activeOpacity={0.82}
            >
              <Text style={styles.ttsFallbackBtnText}>
                {isPlaying
                  ? "⏸️ Đang đọc đề bài (Nhấn để dừng)"
                  : "🗣️ Nghe đọc đề bài mẫu (Giọng AI)"}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.emptyAudioBox}>
              <Text style={styles.emptyAudioIcon}>🔇</Text>
              <Text style={styles.emptyAudioText}>Chưa có bài nghe</Text>
            </View>
          )}
        </View>

        {/* ======================================================== */}
        {/* KHUNG 2: BÀI LÀM */}
        {/* ======================================================== */}
        <View
          style={styles.storyBox}
          onLayout={(e) => {
            khung2YRef.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.tabHeader}>
            <Text style={styles.tabTitle}>2. Bài làm</Text>
          </View>

          <Text style={styles.instructionText}>
            Em hãy chụp bài làm hoặc chọn ảnh bài viết vô khung này:
          </Text>

          <View style={styles.captureActionRow}>
            <TouchableOpacity
              style={styles.actionBtnCamera}
              onPress={handleCaptureRealCamera}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnCameraText}>
                📸 Chụp ảnh bài làm (Camera)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtnFile}
              onPress={handlePickFileOrGallery}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnFileText}>
                📄 Chọn tệp PDF / Thư viện
              </Text>
            </TouchableOpacity>
          </View>

          {hasCapturedImage && capturedImageUri ? (
            <View
              style={styles.capturedImageContainer}
              onLayout={(e) => {
                capturedContainerYRef.current = e.nativeEvent.layout.y;
              }}
            >
              <View style={styles.realPhotoCard}>
                <Image
                  source={{ uri: capturedImageUri }}
                  style={styles.realPhotoImage}
                  resizeMode="contain"
                />
                <TouchableOpacity
                  style={styles.retakeBtn}
                  onPress={handleCaptureRealCamera}
                >
                  <Text style={styles.retakeBtnText}>🔄 Chụp lại</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.imageLabel}>📷 {capturedTime}</Text>

              <View
                style={styles.ocrInputWrapper}
                onLayout={(e) => {
                  ocrBoxYRef.current = e.nativeEvent.layout.y;
                }}
              >
                <View style={styles.ocrLabelHeaderRow}>
                  <Text style={[styles.ocrInputLabel, { flex: 1, marginBottom: 0 }]}>
                    ✍️ Văn bản nhận dạng từ ảnh (tự động điền khi chấm hoặc gõ chỉnh tay):
                  </Text>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {capturedImageUri && !isOcrLoading && (
                      <TouchableOpacity
                        style={styles.rescanPhotoBtn}
                        onPress={async () => {
                          Keyboard.dismiss();
                          await performHandwritingOcrFromPhoto();
                        }}
                      >
                        <Text style={styles.rescanPhotoBtnText}>🔍 Quét ảnh</Text>
                      </TouchableOpacity>
                    )}
                    {keyboardHeight > 0 && (
                      <TouchableOpacity
                        style={styles.dismissKeyboardBtn}
                        onPress={() => Keyboard.dismiss()}
                      >
                        <Text style={styles.dismissKeyboardBtnText}>Ẩn phím ✓</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <TextInput
                  style={styles.ocrTextInput}
                  placeholder="Nhấn 'Chấm điểm' bên dưới để AI tự đọc chữ viết tay trong ảnh (hoặc gõ vào đây)..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  textAlignVertical="top"
                  scrollEnabled={false}
                  value={submissionText}
                  onFocus={() => {
                    isOcrFocusedRef.current = true;
                    scrollToOcrInput(150);
                  }}
                  onBlur={() => {
                    isOcrFocusedRef.current = false;
                  }}
                  onContentSizeChange={() => {
                    if (isOcrFocusedRef.current) {
                      scrollToOcrInput(60);
                    }
                  }}
                  onChangeText={(txt) => {
                    setSubmissionText(txt);
                    setIsManualTextEdited(true);
                    setIsGraded(false);
                  }}
                />
              </View>
            </View>
          ) : (
            <View style={styles.emptyCaptureBox}>
              <Text style={styles.emptyCaptureIcon}>📷</Text>
              <Text style={styles.emptyCaptureText}>Bạn chưa chụp kết quả</Text>
            </View>
          )}

          {/* BẢNG CHỌN CHẾ ĐỘ DÒ TỪNG CHỮ THẬT CHẬM VÀ KỸ CÀNG */}
          <View style={styles.carefulModeCard}>
            <View style={styles.carefulModeTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.carefulModeTitle}>
                  🔎 Chế độ dò từng chữ thật chậm & kỹ càng
                </Text>
                <Text style={styles.carefulModeSub}>
                  Soi từng chữ cái, phụ âm đầu (ch/tr, s/x...), vần và vị trí đặt dấu thanh
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.carefulToggleBtn,
                  slowCarefulMode
                    ? styles.carefulToggleBtnOn
                    : styles.carefulToggleBtnOff,
                ]}
                onPress={() => setSlowCarefulMode((prev) => !prev)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.carefulToggleBtnText,
                    slowCarefulMode
                      ? { color: "#FFFFFF" }
                      : { color: "#475569" },
                  ]}
                >
                  {slowCarefulMode ? "ĐANG BẬT" : "TẮT"}
                </Text>
              </TouchableOpacity>
            </View>

            {slowCarefulMode && (
              <View style={styles.speedPresetRow}>
                <TouchableOpacity
                  style={[
                    styles.speedPresetBtn,
                    slowSpeedPreset === "slow" && styles.speedPresetBtnActive,
                  ]}
                  onPress={() => setSlowSpeedPreset("slow")}
                >
                  <Text
                    style={[
                      styles.speedPresetText,
                      slowSpeedPreset === "slow" && styles.speedPresetTextActive,
                    ]}
                  >
                    🐢 Dò chậm từng chữ
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.speedPresetBtn,
                    slowSpeedPreset === "very_slow_voice" &&
                      styles.speedPresetBtnActive,
                  ]}
                  onPress={() => setSlowSpeedPreset("very_slow_voice")}
                >
                  <Text
                    style={[
                      styles.speedPresetText,
                      slowSpeedPreset === "very_slow_voice" &&
                        styles.speedPresetTextActive,
                    ]}
                  >
                    🗣️ Rất chậm + Đọc lỗi
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {(currentLopId >= 3 || splitLongPageMode) && (
              <View
                style={[
                  styles.carefulModeTopRow,
                  {
                    marginTop: 10,
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderTopColor: "#BAE6FD",
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.carefulModeTitle}>
                    ✂️ Tách từng đoạn & Khử nhiễu ô ly (Bài dài Lớp {currentLopId})
                  </Text>
                  <Text style={styles.carefulModeSub}>
                    Tăng nét mực 1500–2000px, bỏ qua chữ gạch xóa/khoanh tròn và quét đủ mọi đoạn văn
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.carefulToggleBtn,
                    splitLongPageMode
                      ? styles.carefulToggleBtnOn
                      : styles.carefulToggleBtnOff,
                  ]}
                  onPress={() => setSplitLongPageMode((prev) => !prev)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.carefulToggleBtnText,
                      splitLongPageMode
                        ? { color: "#FFFFFF" }
                        : { color: "#475569" },
                    ]}
                  >
                    {splitLongPageMode ? "TÁCH ĐOẠN" : "1 TRANG"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.submitGradingButton,
              (!hasCapturedImage || !capturedImageUri || isOcrLoading) &&
                styles.submitGradingButtonDisabled,
            ]}
            onPress={handleGradeSubmission}
            disabled={isOcrLoading}
            activeOpacity={0.85}
          >
            {isOcrLoading ? (
              <View style={styles.ocrLoadingRow}>
                <ActivityIndicator color="#FFFFFF" size="small" />
                <Text style={styles.submitGradingButtonText}>
                  🔍 AI đang soi kỹ từng nét chữ & dấu thanh...
                </Text>
              </View>
            ) : (
              <Text style={styles.submitGradingButtonText}>
                {slowCarefulMode
                  ? "🔎 Dò chậm từng chữ & Chấm điểm"
                  : "🚀 Chấm điểm bài viết tay"}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ======================================================== */}
        {/* BÀN SOI DÒ TỪNG CHỮ CÁI & DẤU THANH THẬT CHẬM, KỸ CÀNG */}
        {/* ======================================================== */}
        {showResults && gradingResult && gradingResult.tokens.length > 0 && (
          <View
            style={[styles.storyBox, styles.inspectorStoryBox]}
            onLayout={(e) => {
              inspectorCardYRef.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={[styles.tabHeader, styles.inspectorTabHeader]}>
              <Text style={styles.inspectorTabTitle}>
                🔎 Dò từng chữ thật chậm & kỹ càng
              </Text>
            </View>

            {/* Thanh tiến trình & nút điều khiển dò chậm */}
            <View style={styles.inspectorHeaderRow}>
              <Text style={styles.inspectorStatusText}>
                {isInspectingWords
                  ? isInspectPaused
                    ? `⏸ Đang tạm dừng ở chữ ${Math.min(inspectCurrentIdx + 1, gradingResult.tokens.length)}/${gradingResult.tokens.length}`
                    : `🔎 Đang soi kỹ chữ ${Math.min(inspectCurrentIdx + 1, gradingResult.tokens.length)}/${gradingResult.tokens.length}...`
                  : `✅ Đã dò kỹ ${gradingResult.tokens.length}/${gradingResult.tokens.length} chữ (${gradingResult.errors.length} lỗi)`}
              </Text>

              <View style={styles.inspectorControlRow}>
                {isInspectingWords && (
                  <TouchableOpacity
                    style={styles.inspectorCtrlBtn}
                    onPress={handleTogglePauseInspection}
                  >
                    <Text style={styles.inspectorCtrlBtnText}>
                      {isInspectPaused ? "▶ Tiếp tục" : "⏸ Dừng"}
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.inspectorCtrlBtn, styles.inspectorReplayBtn]}
                  onPress={() => runSlowWordByWordSequence(gradingResult.tokens, 0)}
                >
                  <Text style={[styles.inspectorCtrlBtnText, { color: "#FFFFFF" }]}>
                    🔄 Dò lại chậm
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Thanh tiến độ quét từng từ */}
            <View style={styles.inspectorProgressTrack}>
              <View
                style={[
                  styles.inspectorProgressFill,
                  {
                    width: `${
                      gradingResult.tokens.length > 0
                        ? Math.min(
                            100,
                            ((Math.max(0, inspectCurrentIdx) + 1) /
                              gradingResult.tokens.length) *
                              100
                          )
                        : 100
                    }%`,
                  },
                ]}
              />
            </View>

            {/* Kính lúp soi từng chữ cái & dấu thanh của chữ đang chọn / đang quét */}
            {(() => {
              const activeIdx =
                selectedTokenIdx !== null &&
                selectedTokenIdx >= 0 &&
                selectedTokenIdx < gradingResult.tokens.length
                  ? selectedTokenIdx
                  : Math.max(0, Math.min(inspectCurrentIdx, gradingResult.tokens.length - 1));
              const activeTok = gradingResult.tokens[activeIdx];
              if (!activeTok) return null;

              return (
                <View
                  style={[
                    styles.lensCard,
                    activeTok.isCorrect
                      ? styles.lensCardCorrect
                      : styles.lensCardWrong,
                  ]}
                >
                  <Text style={styles.lensWordCounter}>
                    Chữ thứ {activeTok.index + 1} (Dòng {activeTok.lineIndex + 1}) —{" "}
                    {activeTok.isCorrect ? "✅ CHÍNH XÁC" : "❌ PHÁT HIỆN LỖI"}
                  </Text>

                  <View style={styles.lensCompareRow}>
                    <View style={styles.lensColumn}>
                      <Text style={styles.lensColLabel}>Chữ trong bài làm:</Text>
                      <View style={styles.charTilesRow}>
                        {activeTok.charCells.map((cell, ci) => (
                          <View
                            key={ci}
                            style={[
                              styles.charTile,
                              cell.ok ? styles.charTileOk : styles.charTileWrong,
                            ]}
                          >
                            <Text
                              style={[
                                styles.charTileText,
                                cell.ok
                                  ? styles.charTileTextOk
                                  : styles.charTileTextWrong,
                              ]}
                            >
                              {cell.char}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>

                    <Text style={styles.lensArrow}>➔</Text>

                    <View style={styles.lensColumn}>
                      <Text style={styles.lensColLabel}>Chữ chuẩn SGK:</Text>
                      <View style={styles.expectedWordPill}>
                        <Text style={styles.expectedWordPillText}>
                          {activeTok.expectedWord}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.lensDetailText,
                      activeTok.isCorrect
                        ? { color: "#166534" }
                        : { color: "#991B1B" },
                    ]}
                  >
                    {activeTok.isCorrect ? "✓ " : "⚠️ "}
                    {activeTok.detail}
                  </Text>
                </View>
              );
            })()}

            {/* Danh sách toàn bộ các từ được dò lần lượt (chạm vào từ bất kỳ để soi từng chữ cái) */}
            <Text style={styles.tokensSectionHint}>
              👆 Chạm vào bất kỳ chữ nào bên dưới để soi chi tiết từng chữ cái & dấu thanh:
            </Text>
            <View style={styles.tokensWrapGrid}>
              {gradingResult.tokens.map((tok) => {
                const isScanned = !isInspectingWords || tok.index <= inspectCurrentIdx;
                const isCurrentScanning =
                  isInspectingWords && tok.index === inspectCurrentIdx;
                const isSelected = selectedTokenIdx === tok.index;

                return (
                  <TouchableOpacity
                    key={tok.index}
                    activeOpacity={0.75}
                    onPress={() => setSelectedTokenIdx(tok.index)}
                    style={[
                      styles.wordTokenChip,
                      !isScanned && styles.wordTokenPending,
                      isScanned && tok.isCorrect && styles.wordTokenCorrect,
                      isScanned && !tok.isCorrect && styles.wordTokenWrong,
                      isCurrentScanning && styles.wordTokenScanning,
                      isSelected && styles.wordTokenSelectedBorder,
                    ]}
                  >
                    <Text
                      style={[
                        styles.wordTokenText,
                        !isScanned && { color: "#94A3B8" },
                        isScanned && tok.isCorrect && { color: "#166534" },
                        isScanned && !tok.isCorrect && { color: "#DC2626" },
                      ]}
                    >
                      {isCurrentScanning ? "🔎 " : ""}
                      {tok.studentWord}
                      {isScanned ? (tok.isCorrect ? " ✓" : " ✗") : ""}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* ======================================================== */}
        {/* KHUNG 3: ĐỀ BÀI GỐC & VĂN BẢN NHẬN DẠNG ĐƯỢC */}
        {/* ======================================================== */}
        {showResults && gradingResult && (
          <View style={styles.storyBox}>
            <View style={styles.tabHeader}>
              <Text style={styles.tabTitle}>3. Đối chiếu văn bản</Text>
            </View>

            <Text style={styles.originalTargetTitle}>CHỮ VIẾT TAY NHẬN DẠNG TỪ ẢNH</Text>
            <View style={styles.recognizedStudentBox}>
              <Text style={styles.recognizedStudentParagraph}>
                {gradingResult.recognizedText || "Chưa có văn bản nhận dạng"}
              </Text>
            </View>

            <Text style={[styles.originalTargetTitle, { marginTop: 14 }]}>
              ĐỀ BÀI GỐC CHUẨN ĐỐI CHIẾU
            </Text>
            <View style={styles.originalTargetBox}>
              <Text style={styles.originalTargetParagraph}>
                {targetPrompt || "Chưa có đề bài gốc"}
              </Text>
            </View>
          </View>
        )}

        {/* ======================================================== */}
        {/* KHUNG 4: KHOANH TRÒN CHỖ SAI TRÊN HÌNH */}
        {/* ======================================================== */}
        {showResults && gradingResult && gradingResult.hasErrors && (
          <View style={[styles.storyBox, styles.errorBoxBorder]}>
            <View style={[styles.tabHeader, styles.errorTabHeader]}>
              <Text style={styles.errorTabTitle}>
                4. Khoanh tròn chỗ sai trên hình
              </Text>
            </View>

            <Text style={styles.errorNoticeText}>
              ⚠️ Phát hiện{" "}
              <Text style={{ fontWeight: "700" }}>
                {gradingResult.errors.length} lỗi chính tả
              </Text>
              . Vị trí chữ viết sai đã được khoanh tròn đỏ trên ảnh bài làm:
            </Text>

            {capturedImageUri && (
              <View style={styles.annotatedImageWrapper}>
                <View
                  style={[
                    styles.realPhotoCard,
                    {
                      height: undefined,
                      aspectRatio: capturedImageAspect || 1.75,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: capturedImageUri }}
                    style={styles.realPhotoImage}
                    resizeMode="stretch"
                  />
                  {gradingResult.errors.map((err, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.circleHighlight,
                        {
                          top: `${Math.max(0, Math.min(96, err.boxTopRatio * 100))}%`,
                          left: `${Math.max(0, Math.min(95, err.boxLeftRatio * 100))}%`,
                          width: `${Math.max(5.5, Math.min(48, err.boxWidthRatio * 100))}%`,
                          height: `${Math.max(
                            4.5,
                            Math.min(45, (err.boxHeightRatio || 0.14) * 100)
                          )}%`,
                        },
                      ]}
                    />
                  ))}
                </View>
              </View>
            )}

            {gradingResult.errors.length > 0 && (
              <View style={styles.errorListCard}>
                <Text style={styles.errorListCardHeader}>
                  🔍 Chi tiết từng chữ bị khoanh tròn:
                </Text>
                {gradingResult.errors.map((err, idx) => (
                  <View key={idx} style={styles.errorDetailBlock}>
                    <View style={styles.errorItemRow}>
                      <Text style={styles.errorItemWrong}>
                        ❌ Viết sai:{" "}
                        <Text style={styles.boldRed}>{err.wrongWord}</Text>
                      </Text>
                      <Text style={styles.errorItemArrow}>➔</Text>
                      <Text style={styles.errorItemCorrect}>
                        Chuẩn:{" "}
                        <Text style={styles.boldGreen}>{err.correctWord}</Text>
                      </Text>
                    </View>
                    {err.detail ? (
                      <Text style={styles.errorExplanationSub}>
                        ↳ {err.detail}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* ======================================================== */}
        {/* KHUNG 5: KẾT QUẢ CHẤM ĐIỂM */}
        {/* ======================================================== */}
        {showResults && gradingResult && (
          <View
            style={[
              styles.storyBox,
              gradingResult.hasErrors
                ? styles.gradingBoxBorderWrong
                : styles.gradingBoxBorderCorrect,
            ]}
          >
            <View
              style={[
                styles.tabHeader,
                gradingResult.hasErrors
                  ? styles.gradingTabHeaderWrong
                  : styles.gradingTabHeaderCorrect,
              ]}
            >
              <Text style={styles.tabTitle}>5. Kết quả chấm điểm</Text>
            </View>

            <View style={styles.scoreHeaderRow}>
              <View>
                <Text style={styles.scoreSubTitle}>ĐIỂM SỐ BÀI VIẾT TAY</Text>
                <Text style={styles.scoreNumberText}>
                  {gradingResult.score}{" "}
                  <Text style={styles.scoreOutOfText}>/ 10</Text>
                </Text>
              </View>

              <View style={styles.badgeWrapper}>
                <View
                  style={[
                    styles.rankBadge,
                    { backgroundColor: gradingResult.badgeColor },
                  ]}
                >
                  <Text style={styles.rankBadgeText}>
                    {gradingResult.rankCode}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.rankNameText,
                    { color: gradingResult.badgeColor },
                  ]}
                >
                  {gradingResult.rankName}
                </Text>
              </View>
            </View>

            {!gradingResult.hasErrors && (
              <View style={styles.perfectScoreBanner}>
                <Text style={styles.perfectScoreEmoji}>🎉🌟👏</Text>
                <Text style={styles.perfectScoreText}>
                  TUYỆT VỜI! Con đã viết đúng hoàn toàn chính tả và các dấu câu!
                </Text>
              </View>
            )}

            <View style={styles.feedbackSection}>
              <Text style={styles.feedbackSectionTitle}>
                📝 Nhận xét của giáo viên:
              </Text>
              <Text style={styles.feedbackContentText}>
                {gradingResult.rankDesc}
              </Text>
            </View>

            {gradingResult.deductions.length > 0 ? (
              <View style={styles.deductionSection}>
                <Text style={styles.deductionSectionTitle}>
                  ⚠️ Chi tiết các lỗi trừ điểm:
                </Text>
                {gradingResult.deductions.map((d, i) => (
                  <Text key={i} style={styles.deductionItemText}>
                    • {d}
                  </Text>
                ))}
              </View>
            ) : (
              <View style={styles.noDeductionSection}>
                <Text style={styles.noDeductionText}>
                  ✅ Không phát hiện lỗi chính tả nào. Đạt điểm tối đa 10/10!
                </Text>
              </View>
            )}
          </View>
        )}
        </ScrollView>
      </KeyboardAvoidingView>

      {keyboardHeight === 0 && <Footer />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFF",
  },
  bannerContainer: {
    width: "100%",
    height: 95,
    justifyContent: "center",
    alignItems: "center",
  },
  bannerBackground: {
    width: "100%",
    height: 95,
    justifyContent: "center",
    alignItems: "center",
  },
  bannerTextContainer: {
    alignItems: "center",
    marginTop: -25,
    width: "90%",
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#E53E3E",
  },
  bannerSubtitle: {
    fontSize: 13,
    color: "#2B6CB0",
    marginTop: 2,
    textTransform: "uppercase",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 20,
  },

  // Tab chọn bài chính tả tối giản (Bài 1, Bài 2...)
  compactTabsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  compactTabPill: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: "#E2E8F0",
  },
  compactTabPillActive: {
    backgroundColor: "#2563EB",
  },
  compactTabText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
  },
  compactTabTextActive: {
    color: "#FFFFFF",
  },

  storyBox: {
    borderWidth: 2,
    borderColor: "#2B6CB0",
    borderRadius: 20,
    padding: 18,
    backgroundColor: "#FFFFFF",
    marginTop: 6,
  },
  tabHeader: {
    position: "absolute",
    top: -14,
    left: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#2B6CB0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    zIndex: 10,
  },
  tabTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E3A8A",
  },
  lessonTitleText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1D4ED8",
    marginTop: 6,
    marginBottom: 2,
  },
  instructionText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
    marginTop: 6,
    marginBottom: 14,
    lineHeight: 22,
  },
  ttsFallbackBtn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1.5,
    borderColor: "#60A5FA",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  ttsFallbackBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#1D4ED8",
  },

  audioPlayerContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0F7FF",
    borderWidth: 1.5,
    borderColor: "#93C5FD",
    borderRadius: 16,
    padding: 12,
    gap: 14,
  },
  emptyAudioBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#CBD5E1",
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 14,
    gap: 8,
  },
  emptyAudioIcon: {
    fontSize: 20,
  },
  emptyAudioText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#64748B",
  },
  playButtonCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  playingButtonCircle: {
    backgroundColor: "#DC2626",
  },
  playIconText: {
    fontSize: 20,
    color: "#FFFFFF",
  },
  audioProgressWrapper: {
    flex: 1,
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: "#E2E8F0",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#2563EB",
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  timeNumberText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E40AF",
  },

  captureActionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  actionBtnCamera: {
    flex: 1,
    backgroundColor: "#2563EB",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnCameraText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13.5,
    textAlign: "center",
  },
  actionBtnFile: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnFileText: {
    color: "#334155",
    fontWeight: "600",
    fontSize: 13.5,
    textAlign: "center",
  },
  emptyCaptureBox: {
    width: "100%",
    minHeight: 110,
    backgroundColor: "#F8FAFC",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#CBD5E1",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 14,
    gap: 6,
  },
  emptyCaptureIcon: {
    fontSize: 28,
  },
  emptyCaptureText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#64748B",
    textAlign: "center",
  },
  capturedImageContainer: {
    marginTop: 6,
    marginBottom: 14,
    alignItems: "center",
    width: "100%",
  },
  imageLabel: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 6,
    fontStyle: "italic",
  },
  ocrInputWrapper: {
    width: "100%",
    marginTop: 10,
  },
  ocrLabelHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 6,
  },
  dismissKeyboardBtn: {
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dismissKeyboardBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  ocrInputLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 6,
  },
  ocrTextInput: {
    width: "100%",
    minHeight: 68,
    backgroundColor: "#F8FAFC",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: "#1E293B",
    textAlignVertical: "top",
  },
  submitGradingButton: {
    backgroundColor: "#16A34A",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#16A34A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 4,
  },
  submitGradingButtonDisabled: {
    backgroundColor: "#94A3B8",
    shadowOpacity: 0,
    elevation: 0,
  },
  submitGradingButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },

  originalTargetTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E3A8A",
    textAlign: "center",
    marginBottom: 8,
    marginTop: 4,
    letterSpacing: 0.5,
  },
  originalTargetBox: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1.5,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    padding: 14,
  },
  originalTargetParagraph: {
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 26,
    color: "#1E293B",
  },

  errorBoxBorder: {
    borderColor: "#DC2626",
    backgroundColor: "#FFFBFB",
  },
  errorTabHeader: {
    borderColor: "#DC2626",
  },
  errorTabTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#DC2626",
  },
  errorNoticeText: {
    fontSize: 14,
    color: "#991B1B",
    marginTop: 4,
    marginBottom: 10,
    lineHeight: 20,
  },
  annotatedImageWrapper: {
    marginBottom: 12,
    position: "relative",
  },
  circleHighlight: {
    position: "absolute",
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: "#DC2626",
    backgroundColor: "rgba(220, 38, 38, 0.16)",
  },
  rescanPhotoBtn: {
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#F59E0B",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  rescanPhotoBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#B45309",
  },
  carefulModeCard: {
    backgroundColor: "#F0F9FF",
    borderWidth: 1.5,
    borderColor: "#7DD3FC",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  carefulModeTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  carefulModeTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0369A1",
  },
  carefulModeSub: {
    fontSize: 11.5,
    color: "#475569",
    marginTop: 2,
    lineHeight: 16,
  },
  carefulToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    minWidth: 78,
    alignItems: "center",
  },
  carefulToggleBtnOn: {
    backgroundColor: "#0284C7",
  },
  carefulToggleBtnOff: {
    backgroundColor: "#E2E8F0",
  },
  carefulToggleBtnText: {
    fontSize: 11.5,
    fontWeight: "800",
  },
  speedPresetRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  speedPresetBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#BAE6FD",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },
  speedPresetBtnActive: {
    backgroundColor: "#0284C7",
    borderColor: "#0284C7",
  },
  speedPresetText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0369A1",
  },
  speedPresetTextActive: {
    color: "#FFFFFF",
  },
  ocrLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  inspectorStoryBox: {
    borderColor: "#0284C7",
    backgroundColor: "#F8FDFF",
  },
  inspectorTabHeader: {
    borderColor: "#0284C7",
  },
  inspectorTabTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0369A1",
  },
  inspectorHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 6,
    marginBottom: 8,
  },
  inspectorStatusText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    flex: 1,
  },
  inspectorControlRow: {
    flexDirection: "row",
    gap: 6,
  },
  inspectorCtrlBtn: {
    backgroundColor: "#E0F2FE",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  inspectorReplayBtn: {
    backgroundColor: "#0284C7",
  },
  inspectorCtrlBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0369A1",
  },
  inspectorProgressTrack: {
    height: 7,
    backgroundColor: "#E2E8F0",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 12,
  },
  inspectorProgressFill: {
    height: "100%",
    backgroundColor: "#0284C7",
  },
  lensCard: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    marginBottom: 12,
  },
  lensCardCorrect: {
    backgroundColor: "#F0FDF4",
    borderColor: "#86EFAC",
  },
  lensCardWrong: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
  },
  lensWordCounter: {
    fontSize: 12,
    fontWeight: "800",
    color: "#334155",
    marginBottom: 8,
  },
  lensCompareRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  lensColumn: {
    flex: 1,
    minWidth: 115,
  },
  lensColLabel: {
    fontSize: 11.5,
    color: "#64748B",
    fontWeight: "600",
    marginBottom: 4,
  },
  charTilesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  charTile: {
    minWidth: 26,
    height: 32,
    paddingHorizontal: 5,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  charTileOk: {
    backgroundColor: "#DCFCE7",
    borderColor: "#22C55E",
  },
  charTileWrong: {
    backgroundColor: "#FEE2E2",
    borderColor: "#EF4444",
  },
  charTileText: {
    fontSize: 16,
    fontWeight: "800",
  },
  charTileTextOk: {
    color: "#15803D",
  },
  charTileTextWrong: {
    color: "#DC2626",
  },
  lensArrow: {
    fontSize: 18,
    fontWeight: "800",
    color: "#64748B",
    marginTop: 14,
  },
  expectedWordPill: {
    backgroundColor: "#DCFCE7",
    borderWidth: 1.5,
    borderColor: "#22C55E",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignSelf: "flex-start",
  },
  expectedWordPillText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#166534",
  },
  lensDetailText: {
    fontSize: 12.5,
    fontWeight: "700",
    lineHeight: 18,
  },
  tokensSectionHint: {
    fontSize: 12,
    color: "#475569",
    fontStyle: "italic",
    marginBottom: 8,
  },
  tokensWrapGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  wordTokenChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  wordTokenPending: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
  },
  wordTokenCorrect: {
    backgroundColor: "#F0FDF4",
    borderColor: "#86EFAC",
  },
  wordTokenWrong: {
    backgroundColor: "#FEF2F2",
    borderColor: "#F87171",
  },
  wordTokenScanning: {
    backgroundColor: "#FEF9C3",
    borderColor: "#EAB308",
    transform: [{ scale: 1.05 }],
  },
  wordTokenSelectedBorder: {
    borderWidth: 2.5,
    borderColor: "#0284C7",
  },
  wordTokenText: {
    fontSize: 14,
    fontWeight: "700",
  },
  recognizedStudentBox: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1.5,
    borderColor: "#FDE68A",
    borderRadius: 12,
    padding: 14,
  },
  recognizedStudentParagraph: {
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 26,
    color: "#78350F",
  },
  errorDetailBlock: {
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#FECACA",
  },
  errorExplanationSub: {
    fontSize: 12,
    color: "#991B1B",
    fontStyle: "italic",
    marginTop: 2,
    lineHeight: 17,
  },
  errorListCard: {
    backgroundColor: "#FEF2F2",
    borderLeftWidth: 4,
    borderLeftColor: "#DC2626",
    padding: 10,
    borderRadius: 6,
  },
  errorListCardHeader: {
    fontSize: 13,
    fontWeight: "700",
    color: "#991B1B",
    marginBottom: 6,
  },
  errorItemRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: 4,
  },
  errorItemWrong: {
    fontSize: 13,
    color: "#7F1D1D",
  },
  errorItemArrow: {
    marginHorizontal: 8,
    color: "#991B1B",
    fontWeight: "700",
  },
  errorItemCorrect: {
    fontSize: 13,
    color: "#166534",
  },
  boldRed: {
    fontWeight: "800",
    color: "#DC2626",
  },
  boldGreen: {
    fontWeight: "800",
    color: "#16A34A",
  },

  gradingBoxBorderWrong: {
    borderColor: "#EA580C",
  },
  gradingBoxBorderCorrect: {
    borderColor: "#16A34A",
  },
  gradingTabHeaderWrong: {
    borderColor: "#EA580C",
  },
  gradingTabHeaderCorrect: {
    borderColor: "#16A34A",
  },
  scoreHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1.5,
    borderBottomColor: "#E2E8F0",
    paddingBottom: 12,
    marginBottom: 12,
    marginTop: 4,
  },
  scoreSubTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
  },
  scoreNumberText: {
    fontSize: 32,
    fontWeight: "900",
    color: "#DC2626",
  },
  scoreOutOfText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#64748B",
  },
  badgeWrapper: {
    alignItems: "flex-end",
  },
  rankBadge: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 16,
  },
  rankBadgeText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  rankNameText: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },
  perfectScoreBanner: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1.5,
    borderColor: "#86EFAC",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  perfectScoreEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  perfectScoreText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#15803D",
    textAlign: "center",
    lineHeight: 20,
  },
  feedbackSection: {
    backgroundColor: "#F8FAFC",
    borderLeftWidth: 4,
    borderLeftColor: "#2563EB",
    padding: 10,
    borderRadius: 6,
    marginBottom: 10,
  },
  feedbackSectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E40AF",
    marginBottom: 4,
  },
  feedbackContentText: {
    fontSize: 13,
    color: "#334155",
    lineHeight: 18,
  },
  deductionSection: {
    backgroundColor: "#FEF2F2",
    borderLeftWidth: 4,
    borderLeftColor: "#DC2626",
    padding: 10,
    borderRadius: 6,
  },
  deductionSectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#991B1B",
    marginBottom: 4,
  },
  deductionItemText: {
    fontSize: 12.5,
    color: "#7F1D1D",
    lineHeight: 18,
  },
  noDeductionSection: {
    backgroundColor: "#F0FDF4",
    borderLeftWidth: 4,
    borderLeftColor: "#16A34A",
    padding: 10,
    borderRadius: 6,
  },
  noDeductionText: {
    fontSize: 13,
    color: "#166534",
    fontWeight: "600",
  },
  realPhotoCard: {
    width: "100%",
    height: 190,
    backgroundColor: "#0F172A",
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#3B82F6",
  },
  realPhotoImage: {
    width: "100%",
    height: "100%",
  },
  retakeBtn: {
    position: "absolute",
    bottom: 8,
    right: 8,
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#94A3B8",
  },
  retakeBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
});

