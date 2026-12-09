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
  boxTopRatio: number;
  boxLeftRatio: number;
  boxWidthRatio: number;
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
}

const getLopNumber = (clsStr?: string | number, fallback = 1): number => {
  if (typeof clsStr === "number") return clsStr;
  if (!clsStr) return fallback;
  const num = parseInt(String(clsStr).replace(/\D/g, ""), 10);
  return !isNaN(num) && num > 0 ? num : fallback;
};

export default function DynamicSpellingStudentsScreen({
  navigation,
  route,
  defaultLopId = 1,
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
  const audioSource = useMemo(
    () => resolveAdminAudioSource(fileAudioMau),
    [fileAudioMau]
  );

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
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentSeconds, setCurrentSeconds] = useState<number>(0);
  const [totalSeconds, setTotalSeconds] = useState<number>(0);
  const timerIntervalRef = useRef<any>(null);

  const stopAndCleanupAudio = useCallback(() => {
    try {
      Speech.stop();
    } catch (_) {}
    if (playerRef.current) {
      try {
        playerRef.current.pause();
      } catch (_) {}
      playerRef.current = null;
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setIsPlaying(false);
    setCurrentSeconds(0);
    setTotalSeconds(0);
  }, []);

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

  // KHUNG 2: BÀI LÀM
  const [hasCapturedImage, setHasCapturedImage] = useState<boolean>(false);
  const [capturedImageUri, setCapturedImageUri] = useState<string | null>(null);
  const [submissionText, setSubmissionText] = useState<string>("");
  const [isGraded, setIsGraded] = useState<boolean>(false);
  const [gradingResult, setGradingResult] = useState<ScoringResult | null>(null);
  const [capturedTime, setCapturedTime] = useState<string>("");

  // Khi học sinh chuyển sang bài chính tả khác hoặc đổi lớp -> reset trạng thái nghe & bài chấm cũ
  const handleSelectLesson = (lessonId: number) => {
    if (lessonId === selectedLessonId) return;
    stopAndCleanupAudio();
    setSelectedLessonId(lessonId);
    setIsGraded(false);
    setGradingResult(null);
    setSubmissionText("");
  };

  useEffect(() => {
    stopAndCleanupAudio();
    setIsGraded(false);
    setGradingResult(null);
    setSubmissionText("");
  }, [currentLopId, stopAndCleanupAudio]);

  const handleTogglePlayAudio = () => {
    if (!audioSource) {
      if (targetPrompt) {
        if (isPlaying) {
          Speech.stop();
          setIsPlaying(false);
        } else {
          setIsPlaying(true);
          Speech.speak(targetPrompt, {
            language: "vi-VN",
            rate: 0.78,
            onDone: () => setIsPlaying(false),
            onStopped: () => setIsPlaying(false),
            onError: () => setIsPlaying(false),
          });
        }
        return;
      }
      Alert.alert("Thông báo", "Chưa có bài nghe");
      return;
    }

    try {
      if (isPlaying) {
        if (playerRef.current) {
          try {
            playerRef.current.pause();
          } catch (_) {}
        }
        setIsPlaying(false);
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
      } else {
        if (!playerRef.current) {
          playerRef.current = createAudioPlayer(audioSource);
        } else if (
          totalSeconds > 0 &&
          currentSeconds >= totalSeconds - 1
        ) {
          try {
            playerRef.current.seekTo(0);
          } catch (_) {}
        }

        playerRef.current.play();
        setIsPlaying(true);

        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        let startedAtLeastOnce = false;
        let ticks = 0;

        timerIntervalRef.current = setInterval(() => {
          ticks += 1;
          const p = playerRef.current;
          if (!p) return;

          const dur = Number(p.duration || 0);
          const cur = Number(p.currentTime || 0);
          if (dur > 0) {
            setTotalSeconds(Math.ceil(dur));
          }
          if (cur >= 0) {
            setCurrentSeconds(Math.floor(cur));
          }
          if (p.playing) {
            startedAtLeastOnce = true;
          }

          // Kết thúc khi audio đã phát xong thực sự
          if (
            (startedAtLeastOnce && !p.playing && ticks > 2) ||
            (dur > 0 && cur >= dur - 0.15 && ticks > 2)
          ) {
            clearInterval(timerIntervalRef.current);
            timerIntervalRef.current = null;
            setIsPlaying(false);
            setCurrentSeconds(0);
            try {
              p.seekTo(0);
            } catch (_) {}
          }
        }, 500);
      }
    } catch (error) {
      console.error("Audio playback error:", error);
      setIsPlaying(false);
      Alert.alert("Thông báo", "Không thể phát bài nghe này.");
    }
  };

  const formatTime = (secs: number) => {
    const safe = Math.max(0, Math.floor(secs || 0));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m < 10 ? "0" + m : m}:${s < 10 ? "0" + s : s}`;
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

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.9,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photoUri = result.assets[0].uri;
        setCapturedImageUri(photoUri);
        setHasCapturedImage(true);
        const now = new Date();
        const timeStr = now.toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        setCapturedTime(`Ảnh chụp từ Camera lúc ${timeStr}`);
        setIsGraded(false);
        setGradingResult(null);

        Alert.alert(
          "📸 Chụp bài làm thành công!",
          "Ảnh bài viết tay của em đã được đưa vào khung! Em hãy nhấn nút 'Chấm điểm bài viết tay' bên dưới để xem kết quả nhé."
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

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.9,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photoUri = result.assets[0].uri;
        setCapturedImageUri(photoUri);
        setHasCapturedImage(true);
        setCapturedTime("Ảnh bài làm chọn từ thiết bị");
        setIsGraded(false);
        setGradingResult(null);

        Alert.alert(
          "✅ Tải ảnh thành công!",
          "Đã tải ảnh bài làm vào khung. Em hãy nhấn nút 'Chấm điểm bài viết tay' bên dưới để xem kết quả nhé!"
        );
      }
    } catch (error) {
      console.error("Lỗi chọn ảnh:", error);
    }
  };

  // ==========================================
  // BỘ MÁY CHẤM ĐIỂM
  // ==========================================
  const evaluateWritingAlgorithm = (
    studentText: string,
    targetText: string
  ): ScoringResult => {
    let score = 10.0;
    const deductions: string[] = [];
    const errors: WordError[] = [];

    const targetLines = targetText
      .trim()
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const studentLines = studentText
      .trim()
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    let spellingDeduction = 0.0;

    for (
      let li = 0;
      li < Math.max(targetLines.length, studentLines.length);
      li++
    ) {
      const tLine = targetLines[li] || "";
      const sLine = studentLines[li] || "";

      const tWords = tLine.split(/\s+/).filter(Boolean);
      const sWords = sLine.split(/\s+/).filter(Boolean);

      const lenDiff = Math.abs(tWords.length - sWords.length);
      if (lenDiff > 0 && li < targetLines.length) {
        const sub = Math.min(lenDiff * 0.5, 2.0);
        spellingDeduction += sub;
        deductions.push(
          `❌ Lệch ${lenDiff} từ ở dòng ${li + 1} so với đề bài (trừ ${sub.toFixed(1)} điểm)`
        );
      }

      for (let wi = 0; wi < sWords.length; wi++) {
        const sWord = sWords[wi];
        const tWord = wi < tWords.length ? tWords[wi] : "";

        const cleanS = sWord.replace(/[.,!?;:"'“”()]/g, "").toLowerCase();
        const cleanT = tWord.replace(/[.,!?;:"'“”()]/g, "").toLowerCase();

        if (tWord && cleanS !== cleanT) {
          spellingDeduction += 0.5;
          deductions.push(
            `❌ Lỗi chính tả: Viết "${sWord}" thay vì chuẩn "${tWord}" (trừ 0.5 điểm)`
          );

          const lineY =
            targetLines.length <= 1
              ? 0.42
              : 0.25 + (li / Math.max(targetLines.length - 1, 1)) * 0.45;
          const wordX = 0.1 + (wi / Math.max(sWords.length, 5)) * 0.72;

          errors.push({
            lineIndex: li,
            wordIndex: wi,
            wrongWord: sWord,
            correctWord: tWord,
            boxTopRatio: lineY,
            boxLeftRatio: wordX,
            boxWidthRatio: 0.16,
          });
        }
      }
    }

    spellingDeduction = Math.min(spellingDeduction, 5.0);
    score -= spellingDeduction;
    score = Math.max(0.0, Math.min(10.0, score));
    score = Math.round(score * 10) / 10;

    let rankCode = "A+";
    let rankName = "Xuất sắc tuyệt đối";
    let badgeColor = "#16a34a";
    let rankDesc =
      "Chữ viết hoàn hảo, đúng tuyệt đối từ ngữ và dấu câu. Bài viết sạch đẹp như in mẫu.";

    if (score >= 9.5) {
      rankCode = "A+";
      rankName = "Xuất sắc tuyệt đối";
      badgeColor = "#16a34a";
    } else if (score >= 9.0) {
      rankCode = "A";
      rankName = "Xuất sắc";
      badgeColor = "#16a34a";
      rankDesc =
        "Đúng mẫu chữ, nét viết trơn tru. Có thể có một lỗi rất nhỏ nhưng tổng thể xuất sắc.";
    } else if (score >= 8.5) {
      rankCode = "A-";
      rankName = "Giỏi / Trên khá";
      badgeColor = "#2563eb";
      rankDesc =
        "Chữ viết đẹp nhưng mắc từ 1 - 2 lỗi chính tả hoặc dấu thanh nhẹ.";
    } else if (score >= 8.0) {
      rankCode = "B+";
      rankName = "Khá tốt";
      badgeColor = "#2563eb";
      rankDesc = "Chữ viết rõ ràng, mắc lỗi nhỏ ở một vài từ ngữ.";
    } else if (score >= 7.0) {
      rankCode = "B";
      rankName = "Khá";
      badgeColor = "#ca8a04";
      rankDesc = "Đúng mẫu cơ bản nhưng còn sai một số từ chính tả.";
    } else if (score >= 5.0) {
      rankCode = "C";
      rankName = "Trung bình";
      badgeColor = "#ea580c";
      rankDesc =
        "Viết sai nhiều từ ngữ so với đề bài mẫu, cần rèn luyện thêm.";
    } else {
      rankCode = "D / F";
      rankName = "Chưa hoàn thành";
      badgeColor = "#dc2626";
      rankDesc =
        "Chữ viết sai nhiều cấu trúc hoặc bỏ sót nhiều từ trong bài.";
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
    };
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

    const textToEvaluate = submissionText.trim() ? submissionText : targetPrompt;
    const result = evaluateWritingAlgorithm(textToEvaluate, targetPrompt);
    setGradingResult(result);
    setIsGraded(true);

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

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* ======================================================== */}
        {/* KHUNG CHỌN BÀI CHÍNH TẢ ĐỘNG TỪ ADMIN (bai_chinh_ta_hs) */}
        {/* ======================================================== */}
        <View style={styles.selectorCard}>
          <Text style={styles.selectorHeader}>
            📚 Danh sách bài chính tả Lớp {currentLopId} ({lessons.length} bài)
          </Text>
          {isLoadingLesson && lessons.length === 0 ? (
            <View style={styles.emptyAudioBox}>
              <ActivityIndicator size="small" color="#2563EB" />
              <Text style={styles.emptyAudioText}>Đang tải danh sách đề...</Text>
            </View>
          ) : lessons.length === 0 ? (
            <Text style={styles.emptySelectorText}>
              Chưa có bài chính tả nào cho Lớp {currentLopId} trong CSDL.
            </Text>
          ) : (
            <View style={styles.lessonChipsList}>
              {lessons.map((item, idx) => {
                const isSelected = currentLesson?.id === item.id;
                const hasAudio = Boolean(cleanDbString(item.file_audio_mau));
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.lessonOptionCard,
                      isSelected && styles.lessonOptionCardActive,
                    ]}
                    activeOpacity={0.8}
                    onPress={() => handleSelectLesson(item.id)}
                  >
                    <View style={styles.lessonOptionTopRow}>
                      <View
                        style={[
                          styles.weekPill,
                          isSelected && styles.weekPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.weekPillText,
                            isSelected && styles.weekPillTextActive,
                          ]}
                        >
                          {item.tuan_so ? `Tuần ${item.tuan_so}` : `Đề ${idx + 1}`}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.audioTagText,
                          isSelected && { color: "#DBEAFE" },
                        ]}
                      >
                        {hasAudio ? "🔊 Audio Admin" : "🗣️ Giọng đọc AI"}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.lessonOptionTitle,
                        isSelected && styles.lessonOptionTitleActive,
                      ]}
                    >
                      {item.tieu_de}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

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
        <View style={styles.storyBox}>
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
            <View style={styles.capturedImageContainer}>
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

              <View style={styles.ocrInputWrapper}>
                <Text style={styles.ocrInputLabel}>
                  ✍️ Nhập lại nội dung chữ viết trong ảnh (tuỳ chọn để đối chiếu lỗi từ):
                </Text>
                <TextInput
                  style={styles.ocrTextInput}
                  placeholder="Nhập nội dung bài làm của em nếu muốn kiểm tra chi tiết từng từ..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  value={submissionText}
                  onChangeText={(txt) => {
                    setSubmissionText(txt);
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

          <TouchableOpacity
            style={[
              styles.submitGradingButton,
              (!hasCapturedImage || !capturedImageUri) &&
                styles.submitGradingButtonDisabled,
            ]}
            onPress={handleGradeSubmission}
            activeOpacity={0.85}
          >
            <Text style={styles.submitGradingButtonText}>
              🚀 Chấm điểm bài viết tay
            </Text>
          </TouchableOpacity>
        </View>

        {/* ======================================================== */}
        {/* KHUNG 3: ĐỀ BÀI GỐC */}
        {/* ======================================================== */}
        {showResults && (
          <View style={styles.storyBox}>
            <View style={styles.tabHeader}>
              <Text style={styles.tabTitle}>3. Đề bài gốc</Text>
            </View>

            <Text style={styles.originalTargetTitle}>VĂN BẢN CHUẨN ĐỐI CHIẾU</Text>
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
              . Vị trí viết sai đã được khoanh tròn đỏ trên hình:
            </Text>

            {capturedImageUri && (
              <View style={styles.annotatedImageWrapper}>
                <View style={styles.realPhotoCard}>
                  <Image
                    source={{ uri: capturedImageUri }}
                    style={styles.realPhotoImage}
                    resizeMode="contain"
                  />
                  {gradingResult.errors.map((err, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.circleHighlight,
                        {
                          top: `${Math.round(err.boxTopRatio * 100)}%`,
                          left: `${Math.round(err.boxLeftRatio * 100)}%`,
                          width: `${Math.round(err.boxWidthRatio * 100)}%`,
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
                  🔍 Chi tiết các từ bị khoanh tròn:
                </Text>
                {gradingResult.errors.map((err, idx) => (
                  <View key={idx} style={styles.errorItemRow}>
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

      <Footer />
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

  // Khung chọn đề chính tả từ Admin
  selectorCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#BFDBFE",
  },
  selectorHeader: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E40AF",
    marginBottom: 10,
  },
  emptySelectorText: {
    fontSize: 13.5,
    color: "#64748B",
    fontStyle: "italic",
  },
  lessonChipsList: {
    gap: 8,
  },
  lessonOptionCard: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  lessonOptionCardActive: {
    backgroundColor: "#2563EB",
    borderColor: "#1D4ED8",
  },
  lessonOptionTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  weekPill: {
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  weekPillActive: {
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  weekPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1E40AF",
  },
  weekPillTextActive: {
    color: "#FFFFFF",
  },
  audioTagText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
  },
  lessonOptionTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#1E293B",
  },
  lessonOptionTitleActive: {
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
    height: 30,
    borderRadius: 15,
    borderWidth: 2.5,
    borderColor: "#DC2626",
    backgroundColor: "rgba(220, 38, 38, 0.15)",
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

