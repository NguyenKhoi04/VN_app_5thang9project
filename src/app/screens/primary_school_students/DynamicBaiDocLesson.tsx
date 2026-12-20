// Màn hình học Bài đọc Đoạn văn / Thơ (giữ đúng giao diện gốc tối giản, đồng bộ dữ liệu động từ Admin)
import { API_ENDPOINTS } from "@/config/api";
import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  Image,
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Footer from "../Footer";
import Header, { ClassInfo } from "./Header";
import {
  cleanDbString,
  fetchWithRegion,
  playAdminOrFallbackAudio,
  resolveAdminImageUri,
  stopSharedAdminAudio,
} from "./primaryMediaUtils";

const { width } = Dimensions.get("window");

interface BaiDocDetail {
  id: number;
  lop_id: number;
  chu_de_id?: number | null;
  tuan_so?: number | null;
  bai_so?: number | null;
  ten_bai: string;
  hinh_anh_bai?: string | null;
  tac_gia?: string | null;
  noi_dung_day_du: string;
}

interface DoanVanRow {
  id: number;
  bai_doc_id: number;
  so_doan: number;
  noi_dung: string;
  ghi_chu?: string | null;
}

interface TuKhoRow {
  id: number;
  bai_doc_id: number;
  tu: string;
  tu_goc?: string;
  giai_thich: string;
  am_thanh?: string | null;
  ma_key?: string | null;
  chu_thich_vung_mien?: string;
}

interface CauHoiBaiDocRow {
  id: number;
  bai_doc_id: number;
  so_cau: number;
  noi_dung_cau: string;
  dap_an: string;
  am_thanh_cau?: string | null;
  am_thanh_dap?: string | null;
  ma_key_cau?: string | null;
  ma_key_dap?: string | null;
}

interface AmThanhBaiDocRow {
  id: number;
  bai_doc_id: number;
  doan_id?: number | null;
  loai: "toan_bai" | "doan" | string;
  ma_key?: string | null;
  duong_dan?: string | null;
}

const LOCAL_BAIDOC_AUDIO_MAP: Record<string, any> = {
  docmau_bai1_topic1: require("../../../../text-to-speech/speech_docmau_bai1_topic1.wav"),
  bai1_doan1: require("../../../../text-to-speech/speech_docmau_doan1_bai1_topic1.wav"),
  bai1_doan2: require("../../../../text-to-speech/speech_docmau_doan2_bai1_topic1.wav"),
  bai1_doan3: require("../../../../text-to-speech/speech_docmau_doan3_bai1_topic1.wav"),
  dong_phuc: require("../../../../text-to-speech/speech_docmau_dong_phuc.wav"),
  hanh_dien: require("../../../../text-to-speech/speech_docmau_hanh_dien.wav"),
  chung_chac: require("../../../../text-to-speech/speech_docmau_chung_chac.wav"),

  docmau_bai5week3: require("../../../../text-to-speech/speech_docmau_bai5week3.wav"),
  doan1: require("../../../../text-to-speech/speech_docmau_doan1_bai5week3.wav"),
  doan2: require("../../../../text-to-speech/speech_docmau_doan2_bai5week3.wav"),
  doan3: require("../../../../text-to-speech/speech_docmau_doan3_bai5week3.wav"),
  doan4: require("../../../../text-to-speech/speech_docmau_doan4_bai5week3.wav"),
  cau_hoi_1: require("../../../../text-to-speech/speech_cau_hoi_1_bai5week3.wav"),
  cau_hoi_2: require("../../../../text-to-speech/speech_cau_hoi_2_bai5week3.wav"),
  dap_an_1: require("../../../../text-to-speech/speech_dap_an_1_bai5week3.wav"),
  dap_an_2: require("../../../../text-to-speech/speech_dap_an_2_bai5week3.wav"),

  docmau_bai6_week3: require("../../../../text-to-speech/speech_docmau_bai6_week3.wav"),
  bai3_doan1: require("../../../../text-to-speech/speech_doan1_bai6_week3.wav"),
  bai3_doan2: require("../../../../text-to-speech/speech_doan2_bai6_week3.wav"),
  bai3_doan3: require("../../../../text-to-speech/speech_doan3_bai6_week3.wav"),
  bai3_doan4: require("../../../../text-to-speech/speech_doan4_bai6_week3.wav"),
  lung_tung: require("../../../../text-to-speech/speech_lung_tung.wav"),
  kien_nhan: require("../../../../text-to-speech/speech_kien_nhan.wav"),
  cau_hoi_bai6_1: require("../../../../text-to-speech/speech_cauhoi1_bai6_week3.wav"),
  dap_an_bai6_1: require("../../../../text-to-speech/speech_dapan1_bai6_week3.wav"),

  docmau_bai9_week5: require("../../../../text-to-speech/speech_docmau_bai9_week5.wav"),
  docmau_bai11_week6: require("../../../../text-to-speech/speech_docmau_bai11_week6.wav"),
  docmau_bai2_week3class3: require("../../../../text-to-speech/speech_docmau_bai2_week3class3.wav"),
  chap_chon: require("../../../../text-to-speech/speech_chapchon.wav"),
};

const DEFAULT_FULL_AUDIO_BY_DOC_ID: Record<number, any> = {
  1: LOCAL_BAIDOC_AUDIO_MAP.docmau_bai1_topic1,
  2: LOCAL_BAIDOC_AUDIO_MAP.docmau_bai5week3,
  3: LOCAL_BAIDOC_AUDIO_MAP.docmau_bai6_week3,
  4: LOCAL_BAIDOC_AUDIO_MAP.docmau_bai9_week5,
  5: LOCAL_BAIDOC_AUDIO_MAP.docmau_bai11_week6,
  6: LOCAL_BAIDOC_AUDIO_MAP.docmau_bai2_week3class3,
};

const DEFAULT_TU_KHO_DOC_1: TuKhoRow[] = [
  {
    id: 101,
    bai_doc_id: 1,
    tu: "đồng phục",
    giai_thich: "Đồng phục là bộ quần áo giống nhau của học sinh khi đến trường.",
    ma_key: "dong_phuc",
  },
  {
    id: 102,
    bai_doc_id: 1,
    tu: "hãnh diện",
    giai_thich: "Hãnh diện nghĩa là cảm thấy tự hào, vui vẻ vì điều gì đó tốt đẹp.",
    ma_key: "hanh_dien",
  },
  {
    id: 103,
    bai_doc_id: 1,
    tu: "chững chạc",
    giai_thich: "Chững chạc nghĩa là trông người lớn hơn, đứng đắn, chín chắn hơn.",
    ma_key: "chung_chac",
  },
];

type TabMode = "mau" | "tu_kho" | "tung_doan" | "cau_hoi";

export default function DynamicBaiDocLesson({
  navigation,
  route,
  defaultBaiDocId,
  defaultLopId = 1,
  defaultTuanSo,
  defaultBaiSo,
  fallbackRoute = "HomePrimary",
}: any) {
  const params = useLocalSearchParams<{
    ho_ten?: string;
    ten_ky_nang?: string;
    bai_doc_id?: string;
  }>();

  const requestedDocId = Number(
    route?.params?.bai_doc_id || params?.bai_doc_id || defaultBaiDocId || 0
  );
  const lopId = Number(route?.params?.lop_id || defaultLopId || 1);

  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || params?.ho_ten || "Mai Thanh An"
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    route?.params?.selectedClass || `Lớp ${lopId}`
  );
  const [classes, setClasses] = useState<ClassInfo[]>(
    route?.params?.classes && route.params.classes.length > 0
      ? route.params.classes
      : [{ lop: 1 }, { lop: 2 }, { lop: 3 }]
  );
  const [tenKyNang, setTenKyNang] = useState<string>(
    route?.params?.ten_ky_nang || params?.ten_ky_nang || `Tập đọc lớp ${lopId}`
  );

  const [doc, setDoc] = useState<BaiDocDetail | null>(null);
  const [doanList, setDoanList] = useState<DoanVanRow[]>([]);
  const [tuKhoList, setTuKhoList] = useState<TuKhoRow[]>([]);
  const [cauHoiList, setCauHoiList] = useState<CauHoiBaiDocRow[]>([]);
  const [amThanhList, setAmThanhList] = useState<AmThanhBaiDocRow[]>([]);

  const [mode, setMode] = useState<TabMode>("mau");
  const [openAnswers, setOpenAnswers] = useState<Record<number, boolean>>({});
  const [showExplain, setShowExplain] = useState<boolean>(false);
  const [explainItem, setExplainItem] = useState<TuKhoRow | null>(null);
  const [docImageFailed, setDocImageFailed] = useState<boolean>(false);

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name || params?.ho_ten;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang || params?.ten_ky_nang) {
      setTenKyNang(route?.params?.ten_ky_nang || (params?.ten_ky_nang as string));
    }
  }, [route?.params, (params as any)?.ho_ten, (params as any)?.ten_ky_nang]);

  const loadAllBaiDocData = useCallback(async () => {
    try {
      let targetDoc: BaiDocDetail | null = null;

      if (requestedDocId > 0) {
        const resById = await fetchWithRegion(
          `${API_ENDPOINTS.GET_BAI_DOC}/${requestedDocId}`
        ).catch(() => null);
        if (resById && resById.ok) {
          targetDoc = await resById.json();
        }
      }

      if (!targetDoc) {
        const qs: string[] = [`lop_id=${lopId}`];
        if (defaultTuanSo) qs.push(`tuan_so=${defaultTuanSo}`);
        if (defaultBaiSo) qs.push(`bai_so=${defaultBaiSo}`);
        const resQuery = await fetchWithRegion(
          `${API_ENDPOINTS.GET_BAI_DOC}?${qs.join("&")}`
        ).catch(() => null);
        if (resQuery && resQuery.ok) {
          const arr = await resQuery.json();
          if (Array.isArray(arr) && arr.length > 0) {
            targetDoc = arr[0];
          }
        }
      }

      if (!targetDoc) return;
      setDoc(targetDoc);
      setDocImageFailed(false);

      const docId = targetDoc.id;
      const [doanRes, tuKhoRes, cauHoiRes, amThanhRes] = await Promise.all([
        fetchWithRegion(`${API_ENDPOINTS.GET_DOAN_VAN}?bai_doc_id=${docId}`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_TU_KHO}?bai_doc_id=${docId}`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_CAU_HOI_BAI_DOC}?bai_doc_id=${docId}`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_AM_THANH_BAI_DOC}?bai_doc_id=${docId}`).catch(() => null),
      ]);

      if (doanRes && doanRes.ok) {
        const dArr = await doanRes.json();
        setDoanList(Array.isArray(dArr) ? dArr : []);
      }

      if (tuKhoRes && tuKhoRes.ok) {
        const tkArr = await tuKhoRes.json();
        if (Array.isArray(tkArr) && tkArr.length > 0) {
          // Giữ đầy đủ toàn bộ từ khó & file âm thanh Admin đã cấu hình cho bài đọc này
          setTuKhoList(tkArr);
        } else if (docId === 1) {
          setTuKhoList(DEFAULT_TU_KHO_DOC_1);
        } else {
          setTuKhoList([]);
        }
      }

      if (cauHoiRes && cauHoiRes.ok) {
        const qArr = await cauHoiRes.json();
        setCauHoiList(Array.isArray(qArr) ? qArr : []);
      }

      if (amThanhRes && amThanhRes.ok) {
        const aArr = await amThanhRes.json();
        setAmThanhList(Array.isArray(aArr) ? aArr : []);
      }
    } catch (err) {
      console.log("Lỗi tải chi tiết bài đọc từ CSDL:", err);
    }
  }, [requestedDocId, lopId, defaultTuanSo, defaultBaiSo]);

  useFocusEffect(
    useCallback(() => {
      loadAllBaiDocData();
      return () => {
        stopSharedAdminAudio();
      };
    }, [loadAllBaiDocData])
  );

  const docIllustrationUri = useMemo(() => {
    if (docImageFailed || !doc?.hinh_anh_bai) return null;
    return resolveAdminImageUri(doc.hinh_anh_bai);
  }, [doc?.hinh_anh_bai, docImageFailed]);

  const effectiveParagraphs = useMemo<DoanVanRow[]>(() => {
    if (doanList.length > 0) return doanList;
    if (!doc?.noi_dung_day_du) return [];
    const lines = doc.noi_dung_day_du
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return lines.map((line, idx) => ({
      id: -(idx + 1),
      bai_doc_id: doc.id,
      so_doan: idx + 1,
      noi_dung: line,
    }));
  }, [doanList, doc]);

  const isPoem = useMemo(() => {
    if (!doc?.noi_dung_day_du) return false;
    const lines = doc.noi_dung_day_du.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length < 4) return false;
    const avgWords =
      lines.reduce((acc, l) => acc + l.split(/\s+/).length, 0) / lines.length;
    return avgWords <= 7;
  }, [doc]);

  const handlePlayFullAudio = () => {
    if (!doc) return;
    const toanBaiRow = amThanhList.find((a) => a.loai === "toan_bai");
    const dbPath = cleanDbString(toanBaiRow?.duong_dan);
    const maKey = cleanDbString(toanBaiRow?.ma_key);
    const localFallback =
      (maKey && LOCAL_BAIDOC_AUDIO_MAP[maKey]) ||
      DEFAULT_FULL_AUDIO_BY_DOC_ID[doc.id] ||
      null;
    playAdminOrFallbackAudio(
      dbPath,
      localFallback,
      `${doc.ten_bai}. ${doc.noi_dung_day_du}`
    );
  };

  const handlePlayParagraphAudio = (para: DoanVanRow, index: number) => {
    if (!doc) return;
    const soDoanNum = Number(para.so_doan || index + 1);
    const doanAudioRows = amThanhList.filter((a) => a.loai === "doan");
    const matched =
      doanAudioRows.find(
        (a) => para.id > 0 && Number(a.doan_id) === Number(para.id)
      ) ||
      doanAudioRows.find((a) => Number(a.doan_id) === soDoanNum) ||
      doanAudioRows.find(
        (a) =>
          cleanDbString(a.ma_key) === `doan${soDoanNum}` ||
          cleanDbString(a.ma_key) === `bai${doc.id}_doan${soDoanNum}`
      ) ||
      doanAudioRows[index] ||
      null;

    const dbPath = cleanDbString(matched?.duong_dan);
    const maKey = cleanDbString(matched?.ma_key);
    const docSpecificKey = `bai${doc.id}_doan${soDoanNum}`;
    const localFallback =
      LOCAL_BAIDOC_AUDIO_MAP[docSpecificKey] ||
      (maKey ? LOCAL_BAIDOC_AUDIO_MAP[maKey] : null) ||
      null;

    playAdminOrFallbackAudio(dbPath, localFallback, para.noi_dung);
  };

  const handleOpenTuKho = (tk: TuKhoRow) => {
    setExplainItem(tk);
    setShowExplain(true);
    const dbPath = cleanDbString(tk.am_thanh);
    const maKey = cleanDbString(tk.ma_key);
    const localFallback = maKey ? LOCAL_BAIDOC_AUDIO_MAP[maKey] : null;
    playAdminOrFallbackAudio(dbPath, localFallback, tk.tu);
  };

  const handlePlayQuestionAudio = (q: CauHoiBaiDocRow, type: "cau" | "dap") => {
    const dbPath = cleanDbString(type === "cau" ? q.am_thanh_cau : q.am_thanh_dap);
    const maKey = cleanDbString(type === "cau" ? q.ma_key_cau : q.ma_key_dap);
    const localFallback = maKey ? LOCAL_BAIDOC_AUDIO_MAP[maKey] : null;
    const tts = type === "cau" ? q.noi_dung_cau : q.dap_an;
    playAdminOrFallbackAudio(dbPath, localFallback, tts);
  };

  const renderHighlightedParagraph = (text: string) => {
    if (!tuKhoList.length) return text;
    const targets: { phrase: string; row: TuKhoRow }[] = [];
    tuKhoList.forEach((tk) => {
      if (cleanDbString(tk.tu)) targets.push({ phrase: tk.tu.trim(), row: tk });
      if (cleanDbString(tk.tu_goc) && tk.tu_goc !== tk.tu) {
        targets.push({ phrase: tk.tu_goc!.trim(), row: tk });
      }
    });
    if (!targets.length) return text;

    targets.sort((a, b) => b.phrase.length - a.phrase.length);
    const escaped = targets.map((t) =>
      t.phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );
    const regex = new RegExp(`(${escaped.join("|")})`, "gi");
    const parts = text.split(regex);

    return parts.map((part, idx) => {
      const found = targets.find(
        (t) => t.phrase.toLowerCase() === part.toLowerCase()
      );
      if (!found) return <React.Fragment key={idx}>{part}</React.Fragment>;
      return (
        <Text
          key={idx}
          style={styles.hardWord}
          onPress={() => handleOpenTuKho(found.row)}
        >
          {part}
          <Text style={styles.questionMark}> ?</Text>
        </Text>
      );
    });
  };

  const availableTabs = useMemo(() => {
    const tabs: { key: TabMode; label: string }[] = [{ key: "mau", label: "Mẫu" }];
    if (tuKhoList.length > 0) {
      tabs.push({ key: "tu_kho", label: "Hiểu từ khó" });
    }
    tabs.push({
      key: "tung_doan",
      label: isPoem ? "Hiểu từng khổ" : "Đọc theo mẫu",
    });
    if (cauHoiList.length > 0) {
      tabs.push({ key: "cau_hoi", label: "Tìm hiểu bài học" });
    }
    return tabs.map((t, i) => ({ ...t, numberedLabel: `${i + 1}. ${t.label}` }));
  }, [tuKhoList.length, cauHoiList.length, isPoem]);

  useEffect(() => {
    if (!availableTabs.some((t) => t.key === mode)) {
      setMode("mau");
    }
  }, [availableTabs, mode]);

  const rawFullLines = useMemo(() => {
    if (!doc?.noi_dung_day_du) return [];
    return doc.noi_dung_day_du
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
  }, [doc]);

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
            : navigation?.navigate?.(fallbackRoute)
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

      {doc && (
        <>
          {/* Nút chuyển chế độ giống y bản gốc */}
          <View
            style={[
              styles.modeButtons,
              availableTabs.length <= 3 && styles.modeButtonsRow,
            ]}
          >
            {availableTabs.map((tab) => (
              <Pressable
                key={tab.key}
                style={[
                  styles.modeBtn,
                  availableTabs.length > 3 && styles.modeBtnHalf,
                  mode === tab.key && styles.modeBtnActive,
                ]}
                onPress={() => setMode(tab.key)}
              >
                <Text
                  style={[
                    styles.modeText,
                    mode === tab.key && styles.modeTextActive,
                  ]}
                >
                  {tab.numberedLabel}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            {/* 1. Mẫu */}
            {mode === "mau" && (
              <View style={styles.storyBox}>
                <View style={styles.tabHeader}>
                  <Pressable onPress={handlePlayFullAudio}>
                    <Text style={styles.speaker}>🔊</Text>
                  </Pressable>
                </View>

                <Text style={styles.title}>{doc.ten_bai}</Text>

                {docIllustrationUri && (
                  <Image
                    source={{ uri: docIllustrationUri }}
                    style={styles.articleIllustration}
                    resizeMode="contain"
                    onError={() => setDocImageFailed(true)}
                  />
                )}

                {rawFullLines.map((line, idx) => (
                  <Text
                    key={idx}
                    style={isPoem ? styles.poemStanza : styles.paragraph}
                  >
                    {isPoem ? line : `\u00A0\u00A0\u00A0\u00A0${line}`}
                  </Text>
                ))}

                {cleanDbString(doc.tac_gia) && (
                  <Text style={styles.author}>({doc.tac_gia})</Text>
                )}
              </View>
            )}

            {/* 2. Hiểu từ khó */}
            {mode === "tu_kho" && (
              <View style={styles.storyBox}>
                <View style={styles.tabHeader}>
                  <Text style={styles.tabTitle}>Hiểu từ khó</Text>
                  <Pressable onPress={handlePlayFullAudio}>
                    <Text style={styles.speaker}>🔊</Text>
                  </Pressable>
                </View>

                <Text style={styles.title}>{doc.ten_bai}</Text>

                {docIllustrationUri && (
                  <Image
                    source={{ uri: docIllustrationUri }}
                    style={styles.articleIllustration}
                    resizeMode="contain"
                    onError={() => setDocImageFailed(true)}
                  />
                )}

                {rawFullLines.map((line, idx) => (
                  <Text
                    key={idx}
                    style={isPoem ? styles.poemStanza : styles.paragraph}
                  >
                    {!isPoem && "\u00A0\u00A0\u00A0\u00A0"}
                    {renderHighlightedParagraph(line)}
                  </Text>
                ))}

                {cleanDbString(doc.tac_gia) && (
                  <Text style={styles.author}>({doc.tac_gia})</Text>
                )}

                {mode === "tu_kho" && tuKhoList.length > 0 && (
                  <View style={styles.tuKhoChipsCard}>
                    <Text style={styles.tuKhoChipsHeader}>
                      📌 Chạm vào từ khó để nghe phát âm & xem giải nghĩa:
                    </Text>
                    <View style={styles.tuKhoChipsRow}>
                      {tuKhoList.map((tk) => (
                        <Pressable
                          key={tk.id}
                          style={({ pressed }) => [
                            styles.tuKhoChip,
                            pressed && styles.pressed,
                          ]}
                          onPress={() => handleOpenTuKho(tk)}
                        >
                          <Text style={styles.tuKhoChipText}>🔊 {tk.tu}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* 3. Đọc theo mẫu (nền trắng sạch giống bản gốc) */}
            {mode === "tung_doan" && (
              <View style={styles.storyBox}>
                <View style={styles.tabHeader}>
                  <Text style={styles.tabTitle}>
                    {isPoem ? "Đọc từng khổ thơ" : "Đọc theo mẫu"}
                  </Text>
                </View>

                <Text style={styles.title}>{doc.ten_bai}</Text>

                {effectiveParagraphs.map((para, idx) => (
                  <Pressable
                    key={para.id || idx}
                    style={({ pressed }) => [
                      styles.sentenceLine,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => handlePlayParagraphAudio(para, idx)}
                  >
                    <Text style={styles.speaker_2}>🔊</Text>
                    <Text
                      style={
                        isPoem ? styles.poemStanzaLine : styles.paragraph
                      }
                    >
                      {!isPoem && "\u00A0\u00A0\u00A0\u00A0"}
                      {para.noi_dung}
                    </Text>
                  </Pressable>
                ))}

                {cleanDbString(doc.tac_gia) && (
                  <Text style={styles.author}>({doc.tac_gia})</Text>
                )}
              </View>
            )}

            {/* 4. Tìm hiểu bài học */}
            {mode === "cau_hoi" && (
              <View>
                <View style={styles.storyBox}>
                  <View style={styles.tabHeader}>
                    <Text style={styles.tabTitle}>
                      Tìm hiểu bài và rút ra đại ý
                    </Text>
                  </View>

                  <Text style={styles.title}>{doc.ten_bai}</Text>

                  {rawFullLines.map((line, idx) => (
                    <Text
                      key={idx}
                      style={isPoem ? styles.poemStanza : styles.paragraph}
                    >
                      {isPoem ? line : `\u00A0\u00A0\u00A0\u00A0${line}`}
                    </Text>
                  ))}

                  {cleanDbString(doc.tac_gia) && (
                    <Text style={styles.author}>({doc.tac_gia})</Text>
                  )}
                </View>

                <View style={styles.questionSection}>
                  {cauHoiList.map((q, idx) => {
                    const isOpen = !!openAnswers[q.id];
                    return (
                      <View key={q.id} style={styles.questionBlock}>
                        <View style={styles.questionHeader}>
                          <Text style={styles.questionLabel}>
                            Câu {q.so_cau || idx + 1}
                          </Text>
                          <Pressable
                            onPress={() => handlePlayQuestionAudio(q, "cau")}
                          >
                            <Text style={styles.speaker}>🔊</Text>
                          </Pressable>
                        </View>

                        <View style={styles.questionBox}>
                          <Text style={styles.questionText}>
                            {q.noi_dung_cau}
                          </Text>
                        </View>

                        <View style={styles.answerToggleRow}>
                          <Pressable
                            style={styles.answerButton}
                            onPress={() =>
                              setOpenAnswers((prev) => ({
                                ...prev,
                                [q.id]: !prev[q.id],
                              }))
                            }
                          >
                            <Text style={styles.answerButtonText}>Trả lời</Text>
                            <Text style={styles.arrow}>
                              {isOpen ? "▲" : "▼"}
                            </Text>
                          </Pressable>
                        </View>

                        {isOpen && (
                          <View style={styles.answerBox}>
                            <Text style={styles.answerContent}>{q.dap_an}</Text>
                            <Pressable
                              onPress={() => handlePlayQuestionAudio(q, "dap")}
                            >
                              <Text style={styles.speaker}>🔊</Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </ScrollView>
        </>
      )}

      {/* Modal giải thích từ khó */}
      <Modal visible={showExplain} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalTitleRow}>
              <Text style={styles.modalTitle}>{explainItem?.tu}</Text>
              {explainItem && (
                <Pressable
                  style={styles.modalListenBtn}
                  onPress={() => {
                    const dbPath = cleanDbString(explainItem.am_thanh);
                    const maKey = cleanDbString(explainItem.ma_key);
                    const localFallback = maKey ? LOCAL_BAIDOC_AUDIO_MAP[maKey] : null;
                    playAdminOrFallbackAudio(dbPath, localFallback, explainItem.tu);
                  }}
                >
                  <Text style={styles.modalListenText}>🔊 Nghe</Text>
                </Pressable>
              )}
            </View>
            {cleanDbString(explainItem?.chu_thich_vung_mien) && (
              <Text style={styles.regionNoteText}>
                {explainItem?.chu_thich_vung_mien}
              </Text>
            )}
            <Text style={styles.modalContent}>{explainItem?.giai_thich}</Text>
            <Pressable
              style={styles.closeBtn}
              onPress={() => setShowExplain(false)}
            >
              <Text style={styles.closeText}>Đóng</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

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
  modeButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 10,
  },
  modeButtonsRow: {
    justifyContent: "space-around",
  },
  modeBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
  },
  modeBtnHalf: {
    width: (width - 52) / 2,
    paddingVertical: 10,
  },
  modeBtnActive: {
    backgroundColor: "#2563EB",
  },
  modeText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
  },
  modeTextActive: {
    color: "#FFFFFF",
  },
  storyBox: {
    borderWidth: 2,
    borderColor: "#2B6CB0",
    borderRadius: 20,
    padding: 18,
    backgroundColor: "#FFFFFF",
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
  },
  tabTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E3A8A",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 16,
    marginBottom: 16,
    color: "#1E3A8A",
  },
  articleIllustration: {
    width: "100%",
    height: 175,
    borderRadius: 12,
    marginBottom: 14,
    backgroundColor: "#F8FAFC",
  },
  tuKhoChipsCard: {
    marginTop: 16,
    padding: 12,
    backgroundColor: "#FEF2F2",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  tuKhoChipsHeader: {
    fontSize: 13,
    fontWeight: "700",
    color: "#991B1B",
    marginBottom: 8,
  },
  tuKhoChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tuKhoChip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tuKhoChipText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#DC2626",
  },
  modalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  modalListenBtn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#93C5FD",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  modalListenText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  regionNoteText: {
    fontSize: 13,
    fontStyle: "italic",
    color: "#2563EB",
    marginBottom: 8,
  },
  paragraph: {
    flex: 1,
    fontSize: 16,
    lineHeight: 26,
    color: "#1E293B",
    marginBottom: 14,
    textAlign: "justify",
  },
  poemStanza: {
    fontSize: 16,
    lineHeight: 28,
    color: "#1E293B",
    marginBottom: 10,
    textAlign: "center",
  },
  poemStanzaLine: {
    flex: 1,
    fontSize: 16,
    lineHeight: 28,
    color: "#1E293B",
    marginLeft: 10,
  },
  author: {
    textAlign: "right",
    fontStyle: "italic",
    color: "#64748B",
    marginTop: 8,
  },
  hardWord: {
    color: "#DC2626",
    fontWeight: "700",
  },
  questionMark: {
    fontSize: 12,
    color: "#DC2626",
    fontWeight: "700",
  },
  sentenceLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  speaker: {
    fontSize: 16,
    marginLeft: 5,
  },
  speaker_2: {
    fontSize: 14,
    marginRight: 4,
    marginTop: 4,
  },
  pressed: {
    opacity: 0.7,
  },
  questionSection: {
    marginTop: 24,
  },
  questionBlock: {
    marginBottom: 24,
  },
  questionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  questionLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E3A8A",
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  questionBox: {
    width: "100%",
    minHeight: 70,
    borderWidth: 1.5,
    borderColor: "#94A3B8",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
  },
  questionText: {
    fontSize: 16,
    color: "#1E293B",
    lineHeight: 24,
  },
  answerToggleRow: {
    marginTop: 10,
    alignItems: "flex-start",
  },
  answerButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 8,
  },
  answerButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 15,
  },
  arrow: {
    color: "#FFFFFF",
    fontSize: 14,
  },
  answerBox: {
    width: "100%",
    minHeight: 80,
    marginTop: 10,
    borderWidth: 1.5,
    borderColor: "#22C55E",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#F0FDF4",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  answerContent: {
    flex: 1,
    fontSize: 16,
    color: "#166534",
    lineHeight: 24,
    marginRight: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: width * 0.8,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#DC2626",
    marginBottom: 12,
  },
  modalContent: {
    fontSize: 16,
    lineHeight: 24,
    color: "#1E293B",
    marginBottom: 20,
  },
  closeBtn: {
    backgroundColor: "#2563EB",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  closeText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 16,
  },
});
