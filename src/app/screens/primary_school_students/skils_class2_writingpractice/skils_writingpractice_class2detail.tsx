import { API_ENDPOINTS } from "@/config/api";
import { useFocusEffect } from "@react-navigation/native";
import { useEvent } from "expo";
import { useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Footer from "../../Footer";
import Header, { ClassInfo } from "../Header";
import {
  cleanDbString,
  fetchWithRegion,
  resolveAdminVideoUri,
} from "../primaryMediaUtils";

const { width } = Dimensions.get("window");

// ================== VIDEO MAP (DỰ PHÒNG CỤC BỘ) ==================
const VIDEO_MAP: Record<string, any> = {
  // Mode 1 - Chữ hoa (hỗ trợ cả key ngắn và ma_key trong bảng chu_luyen_viet)
  A: require("@/assets/videos/a_hoa.mp4"),
  chu_hoa_a: require("@/assets/videos/a_hoa.mp4"),
  Ă: require("@/assets/videos/a_hoa_loai2.mp4"),
  chu_a_loai2: require("@/assets/videos/a_hoa_loai2.mp4"),
  Â: require("@/assets/videos/a_hoa_loai3.mp4"),
  chu_a_loai3: require("@/assets/videos/a_hoa_loai3.mp4"),
  B: require("@/assets/videos/b_hoa.mp4"),
  chu_hoa_b: require("@/assets/videos/b_hoa.mp4"),
  C: require("@/assets/videos/c_hoa.mp4"),
  chu_hoa_c: require("@/assets/videos/c_hoa.mp4"),
  D: require("@/assets/videos/d_hoa.mp4"),
  chu_d_hoa: require("@/assets/videos/d_hoa.mp4"),

  // Mode 2 - Ứng dụng
  a_ungdung: require("@/assets/videos/a_ungdung.mp4"),

  // Mode 3 - Từ khó
  lat_xat: require("@/assets/videos/lat_xat.mp4"),
  xuyt_xoa: require("@/assets/videos/xuyt_xoa.mp4"),
};

// ================== NHÃN HIỂN THỊ ==================
const LETTER_LABELS: Record<string, string> = {
  A: "A",
  Ă: "Ă",
  Â: "Â",
  B: "B",
  C: "C",
  D: "D",
  a_ungdung: "a ứng dụng",
  lat_xat: "lạt xạt",
  xuyt_xoa: "xuýt xoa",
};

// ================== GIẢI THÍCH TỪ KHÓ ==================
const WORD_MEANINGS: Record<string, string> = {
  lat_xat: "Lạt xạt: tiếng động phát ra khi mưa rơi trên lá cây hoặc mái nhà.",
  xuyt_xoa: "Xuýt xoa: tỏ vẻ đau đớn, xót xa hoặc cảm thấy tiếc nuối.",
};

// Danh sách theo từng mode
const MODE1_LETTERS = ["A", "Ă", "Â", "B", "C", "D"];
const MODE2_LETTERS = ["a_ungdung"];
const MODE3_LETTERS = ["lat_xat", "xuyt_xoa"];

interface ChuLuyenVietRow {
  id: number;
  bai_luyen_id: number;
  ma_key: string;
  nhan_hien_thi: string;
  duong_dan_video?: string | null;
  thu_tu?: number;
}

export default function WritingPracticeClass2Detail({ navigation, route }: any) {
  const params = useLocalSearchParams<{ ho_ten?: string; ten_ky_nang?: string }>();
  const baiLuyenId = Number(route?.params?.bai_luyen_id || 3);

  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || params?.ho_ten || "Mai Thanh An"
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    route?.params?.selectedClass || "Lớp 2"
  );
  const [classes, setClasses] = useState<ClassInfo[]>(
    route?.params?.classes && route.params.classes.length > 0
      ? route.params.classes
      : [{ lop: 1 }, { lop: 2 }, { lop: 3 }]
  );
  const [tenKyNang, setTenKyNang] = useState<string>(
    route?.params?.ten_ky_nang || params?.ten_ky_nang || "Luyện viết lớp 2"
  );

  const [dbItems, setDbItems] = useState<ChuLuyenVietRow[]>([]);
  const [failedVideoKeys, setFailedVideoKeys] = useState<Record<string, boolean>>({});

  // Mode chính: 1 = Chữ hoa, 2 = Ứng dụng, 3 = Từ khó
  const [mode, setMode] = useState<1 | 2 | 3>(1);

  // Chữ / từ đang chọn
  const [currentLetter, setCurrentLetter] = useState("A");

  const loadChuLuyenViet = useCallback(async () => {
    try {
      const res = await fetchWithRegion(
        `${API_ENDPOINTS.GET_CHU_LUYEN_VIET}?bai_luyen_id=${baiLuyenId}`
      );
      if (res.ok) {
        const rows: ChuLuyenVietRow[] = await res.json();
        if (Array.isArray(rows) && rows.length > 0) {
          setDbItems(rows);
          setFailedVideoKeys({});
          if (mode === 1) {
            setCurrentLetter(rows[0].ma_key);
          }
        }
      }
    } catch (err) {
      console.log("Dùng video chữ hoa mặc định cục bộ:", err);
    }
  }, [baiLuyenId]);

  useFocusEffect(
    useCallback(() => {
      loadChuLuyenViet();
    }, [loadChuLuyenViet])
  );

  const mode1List = useMemo(() => {
    if (dbItems.length > 0) {
      return dbItems
        .filter((r) => !MODE2_LETTERS.includes(r.ma_key) && !MODE3_LETTERS.includes(r.ma_key))
        .map((r) => r.ma_key);
    }
    return MODE1_LETTERS;
  }, [dbItems]);

  const labelMap = useMemo(() => {
    const merged: Record<string, string> = { ...LETTER_LABELS };
    dbItems.forEach((r) => {
      const lbl = cleanDbString(r.nhan_hien_thi);
      if (r.ma_key && lbl) {
        merged[r.ma_key] = lbl.replace(/^Chữ\s+|\s+hoa$/gi, "").trim() || lbl;
      }
    });
    return merged;
  }, [dbItems]);

  const resolveVideoSourceForKey = useCallback(
    (key: string) => {
      const found = dbItems.find((r) => r.ma_key === key);
      if (found && !failedVideoKeys[key]) {
        const remoteUri = resolveAdminVideoUri(found.duong_dan_video);
        if (remoteUri) return { uri: remoteUri };
      }
      return VIDEO_MAP[key] || VIDEO_MAP.A;
    },
    [dbItems, failedVideoKeys]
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

  // ===== Player =====
  const player = useVideoPlayer(VIDEO_MAP.A, (p) => {
    p.loop = false;
  });

  const { isPlaying } = useEvent(player, "playingChange", {
    isPlaying: player.playing,
  });

  useEffect(() => {
    const sub = player.addListener("statusChange", ({ status }: any) => {
      if (status === "error" && !failedVideoKeys[currentLetter]) {
        setFailedVideoKeys((prev) => ({ ...prev, [currentLetter]: true }));
      }
    });
    return () => sub.remove();
  }, [player, currentLetter, failedVideoKeys]);

  // Đổi video khi chọn chữ/từ mới hoặc khi dữ liệu từ Admin tải xong
  useEffect(() => {
    const changeVideo = async () => {
      try {
        const nextSource = resolveVideoSourceForKey(currentLetter);
        if (nextSource) {
          await player.replaceAsync(nextSource);
          player.pause();
        }
      } catch (e) {
        console.log("Lỗi đổi video:", e);
      }
    };
    changeVideo();
  }, [currentLetter, resolveVideoSourceForKey, player]);

  useEffect(() => {
    if (params.ho_ten) setName(params.ho_ten);
  }, [params.ho_ten]);

  // Khi đổi mode → tự chọn item đầu tiên của mode đó
  useEffect(() => {
    if (mode === 1) setCurrentLetter(mode1List[0] || "A");
    if (mode === 2) setCurrentLetter("a_ungdung");
    if (mode === 3) setCurrentLetter("lat_xat");
  }, [mode, mode1List]);

  const getCurrentList = () => {
    if (mode === 1) return mode1List;
    if (mode === 2) return MODE2_LETTERS;
    return MODE3_LETTERS;
  };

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
            : navigation?.navigate?.("WritingPracticeClass2")
        }
      />

      {/* Banner Kỹ năng - ĐÃ SỬA */}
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
        {/* ========== MENU 1 - 2 - 3 (TRƯỚC KHUNG) ========== */}
        <View style={styles.modeButtons}>
          <Pressable
            style={[styles.modeBtn, mode === 1 && styles.modeBtnActive]}
            onPress={() => setMode(1)}
          >
            <Text style={[styles.modeText, mode === 1 && styles.modeTextActive]}>
              1. Viết chữ hoa
            </Text>
          </Pressable>

          <Pressable
            style={[styles.modeBtn, mode === 2 && styles.modeBtnActive]}
            onPress={() => setMode(2)}
          >
            <Text style={[styles.modeText, mode === 2 && styles.modeTextActive]}>
              2. Ứng dụng
            </Text>
          </Pressable>

          <Pressable
            style={[styles.modeBtn, mode === 3 && styles.modeBtnActive]}
            onPress={() => setMode(3)}
          >
            <Text style={[styles.modeText, mode === 3 && styles.modeTextActive]}>
              3. Luyện từ khó
            </Text>
          </Pressable>
        </View>

        {/* ========== MENU PHỤ THEO MODE ========== */}

        {/* Mode 1 & 2: Menu ngang (gọn hơn) */}
        {(mode === 1 || mode === 2) && (
          <View style={styles.horizontalMenu}>
            {getCurrentList().map((item) => (
              <Pressable
                key={item}
                style={[
                  styles.horizontalItem,
                  currentLetter === item && styles.horizontalItemActive,
                ]}
                onPress={() => setCurrentLetter(item)}
              >
                <Text
                  style={[
                    styles.horizontalText,
                    currentLetter === item && styles.horizontalTextActive,
                  ]}
                >
                  {labelMap[item] || item}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Mode 3: Menu ngang */}
        {mode === 3 && (
          <View style={styles.horizontalMenu}>
            {MODE3_LETTERS.map((item) => (
              <Pressable
                key={item}
                style={[
                  styles.horizontalItem,
                  currentLetter === item && styles.horizontalItemActive,
                ]}
                onPress={() => setCurrentLetter(item)}
              >
                <Text
                  style={[
                    styles.horizontalText,
                    currentLetter === item && styles.horizontalTextActive,
                  ]}
                >
                  {labelMap[item] || item}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* ========== KHUNG VIDEO ========== */}
        <View style={styles.storyBox}>
          {/* Tab hiện tên đang chọn */}
          <View style={styles.tabHeader}>
            <Text style={styles.tabTitle}>
              {labelMap[currentLetter] || currentLetter}
            </Text>
          </View>

          {/* Hướng dẫn */}
          <Text style={styles.instruction}>
            Các bé xem video và viết vào vở:
          </Text>

          {/* ===== GIẢI THÍCH NGHĨA (chỉ Mode 3) ===== */}
          {mode === 3 && WORD_MEANINGS[currentLetter] && (
            <View style={styles.meaningBox}>
              <Text style={styles.meaningTitle}>Giải thích:</Text>
              <Text style={styles.meaningText}>
                {WORD_MEANINGS[currentLetter]}
              </Text>
            </View>
          )}

          {/* VIDEO */}
          <View style={styles.videoWrapper}>
            <VideoView
              style={styles.video}
              player={player}
              allowsVideoFrameAnalysis
              allowsPictureInPicture
            />
          </View>

          {/* Nút Phát / Tạm dừng */}
          <View style={styles.controlRow}>
            <Pressable
              style={styles.playBtn}
              onPress={() => {
                if (isPlaying) {
                  player.pause();
                } else {
                  player.play();
                }
              }}
            >
              <Text style={styles.playBtnText}>
                {isPlaying ? "⏸ Tạm dừng" : "▶ Phát video"}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <Footer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },

  bannerContainer: {
    alignItems: "center",
    marginHorizontal: 5,
    marginTop: 8,
    marginBottom: 5,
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
  },

  // ===== MENU 1-2-3 =====
  modeButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
  },
  modeBtnActive: {
    backgroundColor: "#2563EB",
  },
  modeText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
    textAlign: "center",
  },
  modeTextActive: {
    color: "#FFFFFF",
  },


  // ===== MENU NGANG (Mode 3) =====
  horizontalMenu: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
    justifyContent: "center",
  },
  horizontalItem: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
  },
  horizontalItemActive: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  horizontalText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
  },
  horizontalTextActive: {
    color: "#FFFFFF",
  },

  // ===== KHUNG VIDEO =====
  storyBox: {
    borderWidth: 2,
    borderColor: "#2B6CB0",
    borderRadius: 20,
    padding: 18,
    backgroundColor: "#FFFFFF",
    marginTop: 8,
  },
  tabHeader: {
    position: "absolute",
    top: -14,
    left: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#2B6CB0",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  tabTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1E3A8A",
  },
  instruction: {
    fontSize: 16,
    color: "#1E293B",
    textAlign: "center",
    marginTop: 22,
    marginBottom: 14,
    fontWeight: "500",
  },

  // Hộp giải thích nghĩa
  meaningBox: {
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderLeftWidth: 4,
    borderLeftColor: "#F59E0B",
  },
  meaningTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#92400E",
    marginBottom: 4,
  },
  meaningText: {
    fontSize: 14,
    color: "#78350F",
    lineHeight: 20,
  },

  videoWrapper: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#000",
    borderRadius: 12,
    overflow: "hidden",
  },
  video: {
    width: "100%",
    height: "100%",
  },

  controlRow: {
    marginTop: 16,
    alignItems: "center",
  },
  playBtn: {
    backgroundColor: "#2563EB",
    paddingVertical: 11,
    paddingHorizontal: 28,
    borderRadius: 12,
  },
  playBtnText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 15,
  },
});