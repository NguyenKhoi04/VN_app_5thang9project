// Component hiển thị động bài học Lớp 1 Phần 1 từ CSDL (bai_hoc_lop1_phan1, chu_am_van, am_thanh_chu_am)
import { API_ENDPOINTS } from "@/config/api";
import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Footer from "../../Footer";
import Header, { ClassInfo } from "../Header";
import {
  cleanDbString,
  fetchWithRegion,
  playAdminOrFallbackAudio,
  resolveAdminImageUri,
} from "../primaryMediaUtils";

const { width } = Dimensions.get("window");

export interface AmThanhChuAmRow {
  id: number;
  chu_am_id: number;
  loai_am: "doc_chinh" | "danh_van" | "cau_luyen_tap" | string;
  ma_key: string;
  duong_dan: string;
  thu_tu: number;
}

export interface ChuAmVanRow {
  id: number;
  bai_hoc_id: number;
  noi_dung: string;
  cach_doc?: string | null;
  cach_doc_danh_van?: string | null;
  kieu_hien_thi?: number;
  hinh_minh_hoa?: string | null;
  la_chu_cai?: number;
  thanh_dieu?: string | null;
  thu_tu?: number;
  duong_dan_am_thanh?: string | null;
  am_thanh_list?: AmThanhChuAmRow[];
}

// Kho âm thanh tĩnh dự phòng cho các chữ/vần mặc định có sẵn trong app
const LOCAL_AUDIO_FALLBACK: Record<string, any> = {
  a: require("../../../../../text-to-speech/speech_a.wav"),
  b: require("../../../../../text-to-speech/speech_b.wav"),
  c: require("../../../../../text-to-speech/speech_c.wav"),
  ba: require("../../../../../text-to-speech/speech_ba.wav"),
  bà: require("../../../../../text-to-speech/speech_ba_huyen.wav"),
  ca: require("../../../../../text-to-speech/speech_ca.wav"),
  cá: require("../../../../../text-to-speech/speech_ca_sac.wav"),
  a_ba: require("../../../../../text-to-speech/speech_a_ba.wav"),
  "a, bà.": require("../../../../../text-to-speech/speech_a_ba.wav"),
  a_ca: require("../../../../../text-to-speech/speech_a_ca.wav"),
  "a, cá.": require("../../../../../text-to-speech/speech_a_ca.wav"),
  i: require("../../../../../text-to-speech/speech_i.wav"),
  k: require("../../../../../text-to-speech/speech_k.wav"),
  ki: require("../../../../../text-to-speech/speech_ki.wav"),
  kì: require("../../../../../text-to-speech/speech_ki_huyen.wav"),
  kí: require("../../../../../text-to-speech/speech_ki_sac.wav"),
  kỉ: require("../../../../../text-to-speech/speech_ki_hoi.wav"),
  kĩ: require("../../../../../text-to-speech/speech_ki_nga.wav"),
  kè: require("../../../../../text-to-speech/speech_ke_huyen.wav"),
  kẻ: require("../../../../../text-to-speech/speech_ke_hoi.wav"),
  kệ: require("../../../../../text-to-speech/speech_ke_nang.wav"),
  "bí đỏ": require("../../../../../text-to-speech/speech_bi_do.wav"),
  "kì đà": require("../../../../../text-to-speech/speech_ki_da.wav"),
  r: require("../../../../../text-to-speech/speech_r.wav"),
  ra: require("../../../../../text-to-speech/speech_ra.wav"),
  rạ: require("../../../../../text-to-speech/speech_ra_nang.wav"),
  rế: require("../../../../../text-to-speech/speech_re_sac.wav"),
  rẻ: require("../../../../../text-to-speech/speech_re_hoi.wav"),
  rẽ: require("../../../../../text-to-speech/speech_re_nga.wav"),
  rổ: require("../../../../../text-to-speech/speech_ro_hoi.wav"),
  s: require("../../../../../text-to-speech/speech_s.wav"),
  sa: require("../../../../../text-to-speech/speech_sa.wav"),
  sả: require("../../../../../text-to-speech/speech_sa_hoi.wav"),
  sẽ: require("../../../../../text-to-speech/speech_se_nga.wav"),
  sẻ: require("../../../../../text-to-speech/speech_se_hoi.wav"),
  sổ: require("../../../../../text-to-speech/speech_so_hoi.wav"),
  sò: require("../../../../../text-to-speech/speech_so_huyen.wav"),
  "rổ rá": require("../../../../../text-to-speech/speech_ro_ra.wav"),
  "cá rô": require("../../../../../text-to-speech/speech_ca_ro.wav"),
  "su su": require("../../../../../text-to-speech/speech_su_su.wav"),
  "chữ số": require("../../../../../text-to-speech/speech_chu_so.wav"),
  "ốc sò": require("../../../../../text-to-speech/speech_oc_so.wav"),
  "chim sẻ": require("../../../../../text-to-speech/speech_chim_se.wav"),
};

// Hình minh họa tĩnh dự phòng khi cột hinh_minh_hoa trong DB để NULL
const LOCAL_IMAGE_FALLBACK: Record<string, any> = {
  bà: require("@/assets/images/hinh_ba.png"),
  ca: require("@/assets/images/hinh_ca.png"),
  cá: require("@/assets/images/con_ca.png"),
  "bí đỏ": require("@/assets/images/bi_do.png"),
  "kì đà": require("@/assets/images/ki_da.png"),
  "rổ rá": require("@/assets/images/ro_ra.png"),
  "cá rô": require("@/assets/images/ca_ro.png"),
  "su su": require("@/assets/images/su_su.png"),
  "chữ số": require("@/assets/images/chu_so.png"),
  "ốc sò": require("@/assets/images/oc_so.png"),
  "chim sẻ": require("@/assets/images/chim_se.png"),
};

// Tách âm đầu và vần cho âm tiết tiếng Việt để dựng bảng ghép vần trực quan
const splitVietnameseSyllable = (word: string): [string, string] | null => {
  const clean = (word || "").trim();
  if (!clean || clean.includes(" ") || clean.length < 2) return null;
  const multiInitials = ["ngh", "ng", "nh", "ch", "gh", "gi", "kh", "ph", "qu", "th", "tr"];
  const lower = clean.toLowerCase();
  for (const init of multiInitials) {
    if (lower.startsWith(init) && clean.length > init.length) {
      return [clean.slice(0, init.length), clean.slice(init.length)];
    }
  }
  const firstChar = lower[0];
  const vowels = "aăâeêioôơuưyáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ";
  if (!vowels.includes(firstChar) && clean.length >= 2) {
    return [clean.slice(0, 1), clean.slice(1)];
  }
  return null;
};

export default function DynamicLop1Phan1Lesson({
  navigation,
  route,
  defaultBaiHocId = 1,
  defaultTenBaiHoc = "ba    bà    ca    cá",
}: any) {
  const params = useLocalSearchParams<{
    ho_ten?: string;
    ten_ky_nang?: string;
    bai_hoc_id?: string;
  }>();

  const baiHocId = Number(
    route?.params?.bai_hoc_id || params?.bai_hoc_id || defaultBaiHocId
  );

  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || params?.ho_ten || "Mai Thanh An"
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    route?.params?.selectedClass || "Lớp 1"
  );
  const [classes, setClasses] = useState<ClassInfo[]>(
    route?.params?.classes && route.params.classes.length > 0
      ? route.params.classes
      : [{ lop: 1 }, { lop: 2 }, { lop: 3 }]
  );
  const [tenKyNang, setTenKyNang] = useState<string>(
    route?.params?.ten_ky_nang || params?.ten_ky_nang || "Tập đọc lớp 1"
  );

  const [tenBaiHoc, setTenBaiHoc] = useState<string>(
    cleanDbString(route?.params?.ten_bai_hoc) || defaultTenBaiHoc
  );
  const [hinhAnhBaiUri, setHinhAnhBaiUri] = useState<string | null>(
    resolveAdminImageUri(route?.params?.hinh_anh_bai)
  );
  const [items, setItems] = useState<ChuAmVanRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name || params?.ho_ten;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang || params?.ten_ky_nang) {
      setTenKyNang(route?.params?.ten_ky_nang || (params?.ten_ky_nang as string));
    }
  }, [route?.params, (params as any)?.ho_ten, (params as any)?.ten_ky_nang]);

  const loadLessonDetail = useCallback(async () => {
    setLoading(true);
    try {
      const [baiRes, chuRes] = await Promise.all([
        fetchWithRegion(`${API_ENDPOINTS.GET_BAIHOC_LOP1}?id=${baiHocId}`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_CHU_AM_VAN}?bai_hoc_id=${baiHocId}`).catch(() => null),
      ]);

      if (baiRes && baiRes.ok) {
        const baiList = await baiRes.json();
        if (Array.isArray(baiList) && baiList.length > 0) {
          const b = baiList[0];
          if (cleanDbString(b.ten_bai_hoc)) setTenBaiHoc(b.ten_bai_hoc);
          setHinhAnhBaiUri(resolveAdminImageUri(b.hinh_anh_bai));
        }
      }

      if (chuRes && chuRes.ok) {
        const chuList = await chuRes.json();
        if (Array.isArray(chuList)) {
          setItems(chuList);
        }
      }
    } catch (err) {
      console.log("Lỗi tải dữ liệu bài học lớp 1 phần 1:", err);
    } finally {
      setLoading(false);
    }
  }, [baiHocId]);

  useFocusEffect(
    useCallback(() => {
      loadLessonDetail();
    }, [loadLessonDetail])
  );

  const handlePlayItemAudio = (
    item: ChuAmVanRow,
    preferredType: "doc_chinh" | "danh_van" | "cau_luyen_tap" = "doc_chinh"
  ) => {
    const list = item.am_thanh_list || [];
    const matchedAudio =
      list.find((a) => a.loai_am === preferredType) ||
      list[0] ||
      null;

    const dbAudioPath = matchedAudio?.duong_dan || item.duong_dan_am_thanh || null;
    const rawKey = (matchedAudio?.ma_key || item.noi_dung || "").trim();
    const localAudio =
      LOCAL_AUDIO_FALLBACK[rawKey] ||
      LOCAL_AUDIO_FALLBACK[rawKey.toLowerCase()] ||
      LOCAL_AUDIO_FALLBACK[(item.noi_dung || "").trim()] ||
      LOCAL_AUDIO_FALLBACK[(item.noi_dung || "").trim().toLowerCase()] ||
      null;

    const ttsText =
      preferredType === "danh_van"
        ? cleanDbString(item.cach_doc_danh_van) || item.noi_dung
        : cleanDbString(item.cach_doc) || item.noi_dung;

    playAdminOrFallbackAudio(dbAudioPath, localAudio, ttsText);
  };

  // Phân nhóm hiển thị chữ cái đơn, từ/vần có ghép âm + hình minh họa, và câu luyện tập
  const singleLetters = items.filter(
    (it) => Number(it.la_chu_cai) === 1 && !cleanDbString(it.hinh_minh_hoa)
  );
  const practiceSentences = items.filter(
    (it) =>
      Number(it.la_chu_cai) !== 1 &&
      (Number(it.kieu_hien_thi) === 4 ||
        (it.noi_dung || "").trim().split(/\s+/).length >= 3 ||
        /[.!?]$/.test((it.noi_dung || "").trim()))
  );
  const sentenceIds = new Set(practiceSentences.map((s) => s.id));
  const letterIds = new Set(singleLetters.map((l) => l.id));
  const wordItems = items.filter(
    (it) => !letterIds.has(it.id) && !sentenceIds.has(it.id)
  );

  // Giữ câu luyện tập mặc định của Bài 1 nếu trong DB chưa thêm dòng câu luyện tập
  const showDefaultBai1Sentences = baiHocId === 1 && practiceSentences.length === 0;

  return (
    <SafeAreaView style={styles.container}>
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
            : navigation?.navigate?.("PracticeReadingClass1")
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
        <Text style={styles.lessonHeaderTitle}>Bài học: {tenBaiHoc}</Text>

        {/* Hiển thị ảnh bìa bài học từ Admin nếu Admin có upload */}
        {hinhAnhBaiUri && (
          <View style={styles.lessonBannerCard}>
            <Image
              source={{ uri: hinhAnhBaiUri }}
              style={styles.lessonBannerImg}
              resizeMode="contain"
              onError={() => setHinhAnhBaiUri(null)}
            />
          </View>
        )}

        {loading && items.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>Đang tải nội dung bài học từ CSDL...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              Bài học này hiện chưa có chữ/âm/vần nào trong bảng chu_am_van.
            </Text>
          </View>
        ) : (
          <>
            {/* 1. Hàng chữ cái đơn (la_chu_cai = 1) */}
            {singleLetters.length > 0 && (
              <View style={styles.letterRow}>
                {singleLetters.map((letterItem) => (
                  <Pressable
                    key={letterItem.id}
                    style={({ pressed }) => [
                      styles.letterItem,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => handlePlayItemAudio(letterItem, "doc_chinh")}
                  >
                    <Text style={styles.letterText}>{letterItem.noi_dung}</Text>
                    <Text style={styles.speaker}>🔊</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {/* 2. Danh sách vần / từ ghép + hình minh họa từ Admin */}
            {wordItems.map((wordItem) => {
              const adminImgUri = resolveAdminImageUri(wordItem.hinh_minh_hoa);
              const cleanWord = (wordItem.noi_dung || "").trim();
              const localFallbackImg =
                LOCAL_IMAGE_FALLBACK[cleanWord] ||
                LOCAL_IMAGE_FALLBACK[cleanWord.toLowerCase()] ||
                null;
              const parts = splitVietnameseSyllable(cleanWord);
              const danhVan = cleanDbString(wordItem.cach_doc_danh_van);
              const thanhDieu = cleanDbString(wordItem.thanh_dieu);
              const hasDanhVanAudio = (wordItem.am_thanh_list || []).some(
                (a) => a.loai_am === "danh_van"
              );

              return (
                <Pressable
                  key={wordItem.id}
                  style={({ pressed }) => [
                    styles.rowItem,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => handlePlayItemAudio(wordItem, "doc_chinh")}
                >
                  {/* Cột trái: ưu tiên hình ảnh upload từ Admin -> hình mặc định -> chữ cái đại diện */}
                  <View style={styles.leftMediaCol}>
                    {adminImgUri ? (
                      <Image
                        source={{ uri: adminImgUri }}
                        style={styles.wordImage}
                        resizeMode="contain"
                      />
                    ) : cleanWord.toLowerCase() === "ba" && baiHocId === 1 ? (
                      <Text style={styles.bigNumber}>3</Text>
                    ) : localFallbackImg ? (
                      <Image
                        source={localFallbackImg}
                        style={styles.wordImage}
                        resizeMode="contain"
                      />
                    ) : (
                      <View style={styles.wordAvatarFallback}>
                        <Text style={styles.wordAvatarText}>{cleanWord}</Text>
                      </View>
                    )}
                  </View>

                  {/* Cột giữa: Bảng tách âm vần + hướng dẫn đánh vần & thanh điệu từ Admin */}
                  <View style={styles.centerSyllableCol}>
                    <View style={styles.syllableBox}>
                      {parts && (
                        <View style={styles.topRow}>
                          <View style={styles.smallBox}>
                            <Text style={styles.smallLetter}>{parts[0]}</Text>
                          </View>
                          <View style={[styles.smallBox, { borderRightWidth: 0 }]}>
                            <Text style={styles.smallLetter}>{parts[1]}</Text>
                          </View>
                        </View>
                      )}
                      <View style={styles.bottomBox}>
                        <Text style={styles.syllableText}>{cleanWord}</Text>
                      </View>
                    </View>

                    {(danhVan || thanhDieu) && (
                      <View style={styles.metaBadgesRow}>
                        {danhVan && (
                          <Pressable
                            style={styles.danhVanBadge}
                            onPress={() =>
                              handlePlayItemAudio(
                                wordItem,
                                hasDanhVanAudio ? "danh_van" : "doc_chinh"
                              )
                            }
                          >
                            <Text style={styles.danhVanText}>
                              🗣️ {danhVan}
                            </Text>
                          </Pressable>
                        )}
                        {thanhDieu && (
                          <View style={styles.thanhDieuBadge}>
                            <Text style={styles.thanhDieuText}>
                              Thanh {thanhDieu}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>

                  {/* Cột phải: Nút phát âm thanh chuẩn từ Admin */}
                  <Text style={styles.speaker}>🔊</Text>
                </Pressable>
              );
            })}

            {/* 3. Các câu luyện tập */}
            {practiceSentences.length > 0 && (
              <View style={styles.sentenceList}>
                {practiceSentences.map((sent) => {
                  const sentImg = resolveAdminImageUri(sent.hinh_minh_hoa);
                  return (
                    <Pressable
                      key={sent.id}
                      style={({ pressed }) => [
                        styles.fullSentenceBox,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => handlePlayItemAudio(sent, "cau_luyen_tap")}
                    >
                      {sentImg && (
                        <Image
                          source={{ uri: sentImg }}
                          style={styles.sentenceThumb}
                          resizeMode="contain"
                        />
                      )}
                      <Text style={styles.practiceText}>{sent.noi_dung}</Text>
                      <Text style={styles.speaker}>🔊</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {showDefaultBai1Sentences && (
              <View style={styles.practiceRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.practiceBox,
                    pressed && styles.pressed,
                  ]}
                  onPress={() =>
                    playAdminOrFallbackAudio(
                      null,
                      LOCAL_AUDIO_FALLBACK.a_ba,
                      "A, bà."
                    )
                  }
                >
                  <Text style={styles.practiceText}>A, bà.</Text>
                  <Text style={styles.speaker}>🔊</Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.practiceBox,
                    pressed && styles.pressed,
                  ]}
                  onPress={() =>
                    playAdminOrFallbackAudio(
                      null,
                      LOCAL_AUDIO_FALLBACK.a_ca,
                      "A, cá."
                    )
                  }
                >
                  <Text style={styles.practiceText}>A, cá.</Text>
                  <Text style={styles.speaker}>🔊</Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </ScrollView>

      <Footer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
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
  lessonHeaderTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E40AF",
    textAlign: "center",
    marginVertical: 8,
  },
  lessonBannerCard: {
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  lessonBannerImg: {
    width: width - 56,
    height: 130,
    borderRadius: 10,
  },
  loadingBox: {
    paddingVertical: 40,
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: "#64748B",
  },
  emptyBox: {
    padding: 24,
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    alignItems: "center",
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
  },
  letterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    marginBottom: 24,
    gap: 12,
  },
  letterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: "#EFF6FF",
  },
  letterText: {
    fontSize: 42,
    fontWeight: "700",
    color: "#1E3A8A",
  },
  speaker: {
    fontSize: 24,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.97 }],
  },
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  leftMediaCol: {
    width: 86,
    alignItems: "center",
    justifyContent: "center",
  },
  centerSyllableCol: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  bigNumber: {
    fontSize: 56,
    fontWeight: "800",
    color: "#E11D48",
    textAlign: "center",
  },
  wordImage: {
    width: 82,
    height: 82,
    borderRadius: 10,
  },
  wordAvatarFallback: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },
  wordAvatarText: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1D4ED8",
  },
  syllableBox: {
    minWidth: 96,
    borderWidth: 1.5,
    borderColor: "#94A3B8",
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
  },
  topRow: {
    flexDirection: "row",
  },
  smallBox: {
    flex: 1,
    minWidth: 46,
    height: 34,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#CBD5E1",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
  },
  smallLetter: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E40AF",
  },
  bottomBox: {
    minHeight: 40,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  syllableText: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
  },
  metaBadgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
  },
  danhVanBadge: {
    backgroundColor: "#FEF3C7",
    borderColor: "#F59E0B",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  danhVanText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#92400E",
  },
  thanhDieuBadge: {
    backgroundColor: "#E0E7FF",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
  },
  thanhDieuText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#3730A3",
  },
  sentenceList: {
    gap: 12,
    marginTop: 8,
  },
  fullSentenceBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: "#64748B",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: "#F8FAFC",
    gap: 10,
  },
  sentenceThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  practiceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  practiceBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#64748B",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    width: "48%",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
  },
  practiceText: {
    flex: 1,
    fontSize: 19,
    fontWeight: "600",
    color: "#1E3A8A",
  },
});

