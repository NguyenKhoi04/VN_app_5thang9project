// Màn hình học âm/vần Lớp 1 Phần 1 (giữ đúng giao diện gốc theo ảnh chụp, đồng bộ động chu_am_van & am_thanh_chu_am từ Admin)
import { API_ENDPOINTS } from "@/config/api";
import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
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
  stopSharedAdminAudio,
} from "../primaryMediaUtils";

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
  bi_do: require("../../../../../text-to-speech/speech_bi_do.wav"),
  "kì đà": require("../../../../../text-to-speech/speech_ki_da.wav"),
  ki_da: require("../../../../../text-to-speech/speech_ki_da.wav"),
  NVKD: require("../../../../../text-to-speech/speech_nam_ve_ki_da.wav"),
  nvkd: require("../../../../../text-to-speech/speech_nam_ve_ki_da.wav"),
  "nam vẽ kì đà.": require("../../../../../text-to-speech/speech_nam_ve_ki_da.wav"),
  kdbokd: require("../../../../../text-to-speech/speech_kida_keda.wav"),
  "kì đà bò kề đá.": require("../../../../../text-to-speech/speech_kida_keda.wav"),
  r: require("../../../../../text-to-speech/speech_r.wav"),
  ra: require("../../../../../text-to-speech/speech_ra.wav"),
  rạ: require("../../../../../text-to-speech/speech_ra_nang.wav"),
  ra_nang: require("../../../../../text-to-speech/speech_ra_nang.wav"),
  rế: require("../../../../../text-to-speech/speech_re_sac.wav"),
  resac: require("../../../../../text-to-speech/speech_re_sac.wav"),
  re_sac: require("../../../../../text-to-speech/speech_re_sac.wav"),
  rẻ: require("../../../../../text-to-speech/speech_re_hoi.wav"),
  rẽ: require("../../../../../text-to-speech/speech_re_nga.wav"),
  rổ: require("../../../../../text-to-speech/speech_ro_hoi.wav"),
  s: require("../../../../../text-to-speech/speech_s.wav"),
  sa: require("../../../../../text-to-speech/speech_sa.wav"),
  sả: require("../../../../../text-to-speech/speech_sa_hoi.wav"),
  sẽ: require("../../../../../text-to-speech/speech_se_nga.wav"),
  sẻ: require("../../../../../text-to-speech/speech_se_hoi.wav"),
  se_hoi: require("../../../../../text-to-speech/speech_se_hoi.wav"),
  sổ: require("../../../../../text-to-speech/speech_so_hoi.wav"),
  sò: require("../../../../../text-to-speech/speech_so_huyen.wav"),
  "rổ rá": require("../../../../../text-to-speech/speech_ro_ra.wav"),
  "rỏ rá": require("../../../../../text-to-speech/speech_ro_ra.wav"),
  "cá rô": require("../../../../../text-to-speech/speech_ca_ro.wav"),
  "su su": require("../../../../../text-to-speech/speech_su_su.wav"),
  "chữ số": require("../../../../../text-to-speech/speech_chu_so.wav"),
  "ốc sò": require("../../../../../text-to-speech/speech_oc_so.wav"),
  "chim sẻ": require("../../../../../text-to-speech/speech_chim_se.wav"),
  "bầy sẻ non ríu ra ríu rít bên mẹ.": require("../../../../../text-to-speech/speech_bay_se.wav"),
  "chợ có gà ri, cá rô, su su. chợ có cả rổ rá.": require("../../../../../text-to-speech/speech_cho_roca.wav"),
};

const LOCAL_IMAGE_FALLBACK: Record<string, any> = {
  bà: require("@/assets/images/hinh_ba.png"),
  ca: require("@/assets/images/hinh_ca.png"),
  cá: require("@/assets/images/con_ca.png"),
  "bí đỏ": require("@/assets/images/bi_do.png"),
  "kì đà": require("@/assets/images/ki_da.png"),
  "rổ rá": require("@/assets/images/ro_ra.png"),
  "rỏ rá": require("@/assets/images/ro_ra.png"),
  "cá rô": require("@/assets/images/ca_ro.png"),
  "su su": require("@/assets/images/su_su.png"),
  "chữ số": require("@/assets/images/chu_so.png"),
  "ốc sò": require("@/assets/images/oc_so.png"),
  "chim sẻ": require("@/assets/images/chim_se.png"),
};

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
  const [items, setItems] = useState<ChuAmVanRow[]>([]);
  const [failedWordImgs, setFailedWordImgs] = useState<Record<number, boolean>>({});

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
    try {
      const [baiRes, chuRes] = await Promise.all([
        fetchWithRegion(`${API_ENDPOINTS.GET_BAIHOC_LOP1}?id=${baiHocId}`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_CHU_AM_VAN}?bai_hoc_id=${baiHocId}`).catch(() => null),
      ]);

      if (baiRes && baiRes.ok) {
        const baiList = await baiRes.json();
        if (Array.isArray(baiList) && baiList.length > 0 && cleanDbString(baiList[0].ten_bai_hoc)) {
          setTenBaiHoc(baiList[0].ten_bai_hoc);
        }
      }

      if (chuRes && chuRes.ok) {
        const chuList = await chuRes.json();
        if (Array.isArray(chuList)) {
          setItems(chuList);
          setFailedWordImgs({});
        }
      }
    } catch (err) {
      console.log("Lỗi tải dữ liệu bài học lớp 1 phần 1:", err);
    }
  }, [baiHocId]);

  useFocusEffect(
    useCallback(() => {
      loadLessonDetail();
      return () => {
        stopSharedAdminAudio();
      };
    }, [loadLessonDetail])
  );

  const handlePlayItemAudio = (
    item: ChuAmVanRow,
    preferredType: "doc_chinh" | "danh_van" | "cau_luyen_tap" = "doc_chinh"
  ) => {
    const list = item.am_thanh_list || [];
    const matchedAudio =
      list.find((a) => a.loai_am === preferredType) || list[0] || null;

    const dbAudioPath = matchedAudio?.duong_dan || item.duong_dan_am_thanh || null;
    const rawKey = (matchedAudio?.ma_key || item.noi_dung || "").trim();
    const localAudio =
      LOCAL_AUDIO_FALLBACK[rawKey] ||
      LOCAL_AUDIO_FALLBACK[rawKey.toLowerCase()] ||
      LOCAL_AUDIO_FALLBACK[(item.noi_dung || "").trim()] ||
      LOCAL_AUDIO_FALLBACK[(item.noi_dung || "").trim().toLowerCase()] ||
      null;

    const ttsText = cleanDbString(item.cach_doc) || item.noi_dung;
    playAdminOrFallbackAudio(dbAudioPath, localAudio, ttsText);
  };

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
            : navigation?.navigate?.("ReadingWeekDetailsClass1week1")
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
        <Text style={styles.lessonTitle}>Bài học: {tenBaiHoc}</Text>

        {/* Hàng chữ cái đơn (a  b  c / e  ê) */}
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

        {/* Hàng hình | bảng ghép âm | loa (nền trắng sạch giống y bản gốc) */}
        {wordItems.map((wordItem) => {
          const adminImgUri = !failedWordImgs[wordItem.id]
            ? resolveAdminImageUri(wordItem.hinh_minh_hoa)
            : null;
          const cleanWord = (wordItem.noi_dung || "").trim();
          const localFallbackImg =
            LOCAL_IMAGE_FALLBACK[cleanWord] ||
            LOCAL_IMAGE_FALLBACK[cleanWord.toLowerCase()] ||
            null;
          const parts = splitVietnameseSyllable(cleanWord);

          return (
            <Pressable
              key={wordItem.id}
              style={({ pressed }) => [
                styles.rowItem,
                pressed && styles.pressed,
              ]}
              onPress={() => handlePlayItemAudio(wordItem, "doc_chinh")}
            >
              {adminImgUri ? (
                <Image
                  source={{ uri: adminImgUri }}
                  style={styles.wordImage}
                  resizeMode="contain"
                  onError={() =>
                    setFailedWordImgs((prev) => ({
                      ...prev,
                      [wordItem.id]: true,
                    }))
                  }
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
                <View style={styles.wordSpacer}>
                  <Text style={styles.fallbackBigWord}>{cleanWord}</Text>
                </View>
              )}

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

              <Text style={styles.speaker}>🔊</Text>
            </Pressable>
          );
        })}

        {/* Câu luyện tập cuối bài */}
        {practiceSentences.length > 0 && (
          <View style={styles.practiceRowWrap}>
            {practiceSentences.map((sent) => {
              const sentImgUri = !failedWordImgs[sent.id]
                ? resolveAdminImageUri(sent.hinh_minh_hoa)
                : null;
              const isLongSentence =
                (sent.noi_dung || "").trim().split(/\s+/).length > 3 ||
                practiceSentences.length === 1;

              return (
                <Pressable
                  key={sent.id}
                  style={({ pressed }) => [
                    styles.practiceBox,
                    isLongSentence && { width: "100%" },
                    pressed && styles.pressed,
                  ]}
                  onPress={() => handlePlayItemAudio(sent, "cau_luyen_tap")}
                >
                  {sentImgUri && (
                    <Image
                      source={{ uri: sentImgUri }}
                      style={styles.sentenceThumb}
                      resizeMode="contain"
                      onError={() =>
                        setFailedWordImgs((prev) => ({
                          ...prev,
                          [sent.id]: true,
                        }))
                      }
                    />
                  )}
                  <Text style={[styles.practiceText, { flex: 1, marginRight: 8 }]}>
                    {(sent.noi_dung || "").trim()}
                  </Text>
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
                playAdminOrFallbackAudio(null, LOCAL_AUDIO_FALLBACK.a_ba, "A, bà.")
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
                playAdminOrFallbackAudio(null, LOCAL_AUDIO_FALLBACK.a_ca, "A, cá.")
              }
            >
              <Text style={styles.practiceText}>A, cá.</Text>
              <Text style={styles.speaker}>🔊</Text>
            </Pressable>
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
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  lessonTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E40AF",
    textAlign: "center",
    marginVertical: 8,
  },
  letterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    marginBottom: 28,
  },
  letterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 8,
    borderRadius: 12,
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
    marginBottom: 28,
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: 12,
  },
  bigNumber: {
    fontSize: 56,
    fontWeight: "800",
    color: "#E11D48",
    width: 80,
    textAlign: "center",
  },
  wordImage: {
    width: 80,
    height: 80,
  },
  wordSpacer: {
    width: 80,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackBigWord: {
    fontSize: 32,
    fontWeight: "800",
    color: "#1E40AF",
  },
  syllableBox: {
    borderWidth: 1.5,
    borderColor: "#94A3B8",
    borderRadius: 8,
    overflow: "hidden",
  },
  topRow: {
    flexDirection: "row",
  },
  smallBox: {
    width: 40,
    height: 34,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#CBD5E1",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },
  smallLetter: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1E40AF",
  },
  bottomBox: {
    height: 38,
    minWidth: 80,
    paddingHorizontal: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  syllableText: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
  },
  practiceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
  },
  practiceRowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 16,
    rowGap: 12,
  },
  practiceBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#64748B",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    width: "47%",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
  },
  practiceText: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1E3A8A",
  },
  sentenceThumb: {
    width: 64,
    height: 64,
    marginRight: 12,
    borderRadius: 8,
  },
});
