// Danh mục Tập đọc Lớp 1 — Đồng bộ động từ CSDL:
// - phan_hoc (Phần 1: Đọc âm, từ, câu | Phần 2: Đoạn văn)
// - tuan_hoc_lop1 (Danh sách tuần + hình ảnh từ Admin)
// - chu_de (Danh sách chủ đề Lớp 1 + hình ảnh từ Admin)
// - bai_doc (Các bài đọc thêm chưa gắn chủ đề nếu có)

import { API_ENDPOINTS } from "@/config/api";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ImageBackground,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Footer from "../../Footer";
import Header, { ClassInfo } from "../Header";
import {
  cleanDbString,
  fetchWithRegion,
  resolveAdminImageUri,
} from "../primaryMediaUtils";

const { width } = Dimensions.get("window");
const CARD_SIZE = (width - 16 * 2 - 12) / 2;

interface PhanHocRow {
  id: number;
  lop_id: number;
  so_phan: number;
  ten_phan: string;
  mo_ta?: string | null;
}

interface TuanHocRow {
  id: number;
  so_tuan: number;
  ten_tuan: string;
  hinh_anh?: string | null;
  thu_tu?: number;
}

interface ChuDeRow {
  id: number;
  lop_id: number;
  so_chu_de: number;
  ten_chu_de: string;
  hinh_anh?: string | null;
  thu_tu?: number;
}

interface BaiDocRow {
  id: number;
  lop_id: number;
  chu_de_id?: number | null;
  tuan_so?: number | null;
  bai_so?: number | null;
  ten_bai: string;
  hinh_anh_bai?: string | null;
  tac_gia?: string | null;
}

const DEFAULT_TUAN_LOP1: TuanHocRow[] = [
  { id: 1, so_tuan: 1, ten_tuan: "Tuần 1", hinh_anh: null, thu_tu: 1 },
  { id: 2, so_tuan: 3, ten_tuan: "Tuần 3", hinh_anh: null, thu_tu: 2 },
  { id: 3, so_tuan: 5, ten_tuan: "Tuần 5", hinh_anh: null, thu_tu: 3 },
];

const DEFAULT_CHU_DE_LOP1: ChuDeRow[] = [
  { id: 1, lop_id: 1, so_chu_de: 1, ten_chu_de: "Chủ đề 1", hinh_anh: null, thu_tu: 1 },
];

const getLocalWeekFallbackImage = (soTuan: number) => {
  if (soTuan === 1) return require("@/assets/images/hsth_tuan1.png");
  if (soTuan === 3) return require("@/assets/images/hsth_tuan3.png");
  if (soTuan === 5) return require("@/assets/images/hsth_tuan5.png");
  return require("@/assets/images/hsth_tuan1.png");
};

export default function PracticeReadingClass1Screen({ navigation, route }: any) {
  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || "Mai Thanh An"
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
    route?.params?.ten_ky_nang || "Tập đọc lớp 1"
  );

  const [phanHocList, setPhanHocList] = useState<PhanHocRow[]>([]);
  const [tuanList, setTuanList] = useState<TuanHocRow[]>(DEFAULT_TUAN_LOP1);
  const [chuDeList, setChuDeList] = useState<ChuDeRow[]>(DEFAULT_CHU_DE_LOP1);
  const [unassignedDocs, setUnassignedDocs] = useState<BaiDocRow[]>([]);
  const [failedWeekImgs, setFailedWeekImgs] = useState<Record<number, boolean>>({});
  const [failedTopicImgs, setFailedTopicImgs] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (route?.params?.ho_ten || route?.params?.name) {
      setName(route?.params?.ho_ten || route?.params?.name);
    }
    if (route?.params?.selectedClass) {
      setSelectedClass(route.params.selectedClass);
    }
    if (route?.params?.classes && route.params.classes.length > 0) {
      setClasses(route.params.classes);
    }
    if (route?.params?.ten_ky_nang) {
      setTenKyNang(route.params.ten_ky_nang);
    }
  }, [route?.params]);

  const loadDataFromDb = useCallback(async () => {
    setLoading(true);
    try {
      const [phanRes, tuanRes, chuDeRes, baiDocRes] = await Promise.all([
        fetchWithRegion(`${API_ENDPOINTS.GET_PHAN_HOC}?lop_id=1`).catch(() => null),
        fetchWithRegion(API_ENDPOINTS.GET_TUAN_HOC_LOP1).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_CHU_DE}?lop_id=1`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_BAI_DOC}?lop_id=1`).catch(() => null),
      ]);

      if (phanRes && phanRes.ok) {
        const pData = await phanRes.json();
        if (Array.isArray(pData) && pData.length > 0) setPhanHocList(pData);
      }

      if (tuanRes && tuanRes.ok) {
        const tData = await tuanRes.json();
        if (Array.isArray(tData) && tData.length > 0) {
          setTuanList(tData);
        }
      }

      let loadedChuDeIds = new Set<number>();
      if (chuDeRes && chuDeRes.ok) {
        const cData = await chuDeRes.json();
        if (Array.isArray(cData) && cData.length > 0) {
          setChuDeList(cData);
          loadedChuDeIds = new Set(cData.map((c: ChuDeRow) => Number(c.id)));
        }
      }

      if (baiDocRes && baiDocRes.ok) {
        const bData = await baiDocRes.json();
        if (Array.isArray(bData)) {
          const orphan = bData.filter(
            (b: BaiDocRow) =>
              !b.chu_de_id ||
              (loadedChuDeIds.size > 0 && !loadedChuDeIds.has(Number(b.chu_de_id)))
          );
          setUnassignedDocs(orphan);
        }
      }
    } catch (err) {
      console.log("Dùng dữ liệu mặc định Tập đọc lớp 1:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDataFromDb();
    }, [loadDataFromDb])
  );

  const navParams = {
    ho_ten: name,
    name: name,
    selectedClass: selectedClass,
    classes: classes,
    ten_ky_nang: tenKyNang,
    user: route?.params?.user || null,
    id_nguoi_dung: route?.params?.id_nguoi_dung || 1,
  };

  const phan1Info = phanHocList.find((p) => Number(p.so_phan) === 1);
  const phan2Info = phanHocList.find((p) => Number(p.so_phan) === 2);

  const handleOpenWeek = (tuan: TuanHocRow) => {
    let targetScreen = "ReadingWeekDetailsClass1week1";
    if (Number(tuan.so_tuan) === 3) targetScreen = "ReadingWeekDetailsClass1week3";
    else if (Number(tuan.so_tuan) === 5) targetScreen = "ReadingWeekDetailsClass1week5";

    navigation.navigate(targetScreen, {
      ...navParams,
      tuan_id: tuan.id,
      so_tuan: tuan.so_tuan,
      ten_tuan: tuan.ten_tuan,
    });
  };

  const handleOpenTopic = (topic: ChuDeRow) => {
    navigation.navigate("ReadingTopicDetails_Topic1Class1Screen", {
      ...navParams,
      lop_id: 1,
      chu_de_id: topic.id,
      so_chu_de: topic.so_chu_de,
      ten_chu_de: topic.ten_chu_de,
    });
  };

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
            : navigation?.navigate?.("HomePrimary", navParams)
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

      <ScrollView
        style={styles.mainContent}
        contentContainerStyle={styles.scrollContent}
      >
        {loading && tuanList.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#2563EB" />
          </View>
        ) : (
          <>
            {/* PHẦN 1: ĐỌC ÂM, TỪ, CÂU (tuan_hoc_lop1) */}
            <View style={styles.partHeaderBox}>
              <Text style={styles.partTitle}>
                🔤 Phần 1: {cleanDbString(phan1Info?.ten_phan) || "Đọc âm, từ, câu"}
              </Text>
              {cleanDbString(phan1Info?.mo_ta) && (
                <Text style={styles.partDesc}>{phan1Info?.mo_ta}</Text>
              )}
            </View>

            <View style={styles.cardsWrap}>
              {tuanList.map((tuan) => {
                const adminImg = !failedWeekImgs[tuan.id]
                  ? resolveAdminImageUri(tuan.hinh_anh)
                  : null;
                return (
                  <TouchableOpacity
                    key={`tuan-${tuan.id}`}
                    style={styles.cardWrapper}
                    activeOpacity={0.82}
                    onPress={() => handleOpenWeek(tuan)}
                  >
                    {adminImg ? (
                      <Image
                        source={{ uri: adminImg }}
                        style={styles.imageBox}
                        resizeMode="cover"
                        onError={() =>
                          setFailedWeekImgs((prev) => ({ ...prev, [tuan.id]: true }))
                        }
                      />
                    ) : (
                      <Image
                        source={getLocalWeekFallbackImage(Number(tuan.so_tuan))}
                        style={styles.imageBox}
                        resizeMode="cover"
                      />
                    )}
                    <Text style={styles.cardLabel}>{tuan.ten_tuan}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* PHẦN 2: ĐOẠN VĂN THEO CHỦ ĐỀ (chu_de & bai_doc) */}
            <View style={[styles.partHeaderBox, { marginTop: 22 }]}>
              <Text style={styles.partTitle}>
                📖 Phần 2: {cleanDbString(phan2Info?.ten_phan) || "Đoạn văn"}
              </Text>
              {cleanDbString(phan2Info?.mo_ta) && (
                <Text style={styles.partDesc}>{phan2Info?.mo_ta}</Text>
              )}
            </View>

            <View style={styles.cardsWrap}>
              {chuDeList.map((topic) => {
                const adminTopicImg = !failedTopicImgs[topic.id]
                  ? resolveAdminImageUri(topic.hinh_anh)
                  : null;
                return (
                  <TouchableOpacity
                    key={`chude-${topic.id}`}
                    style={styles.cardWrapper}
                    activeOpacity={0.82}
                    onPress={() => handleOpenTopic(topic)}
                  >
                    {adminTopicImg ? (
                      <Image
                        source={{ uri: adminTopicImg }}
                        style={styles.imageBox}
                        resizeMode="cover"
                        onError={() =>
                          setFailedTopicImgs((prev) => ({ ...prev, [topic.id]: true }))
                        }
                      />
                    ) : (
                      <Image
                        source={require("@/assets/images/chude1.png")}
                        style={styles.imageBox}
                        resizeMode="cover"
                      />
                    )}
                    <Text style={styles.cardLabel}>{topic.ten_chu_de}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Bài đọc thêm chưa chọn chủ đề (nếu Admin thêm trực tiếp vào bai_doc với chu_de_id = NULL) */}
            {unassignedDocs.length > 0 && (
              <>
                <View style={[styles.partHeaderBox, { marginTop: 20 }]}>
                  <Text style={styles.partTitle}>✨ Bài đọc bổ sung</Text>
                </View>
                <View style={styles.cardsWrap}>
                  {unassignedDocs.map((doc) => {
                    const docImg = resolveAdminImageUri(doc.hinh_anh_bai);
                    return (
                      <TouchableOpacity
                        key={`doc-${doc.id}`}
                        style={styles.cardWrapper}
                        activeOpacity={0.82}
                        onPress={() =>
                          navigation.navigate("ReadingPronunciationTopic1", {
                            ...navParams,
                            bai_doc_id: doc.id,
                            ten_bai: doc.ten_bai,
                          })
                        }
                      >
                        {docImg ? (
                          <Image
                            source={{ uri: docImg }}
                            style={styles.imageBox}
                            resizeMode="cover"
                          />
                        ) : (
                          <Image
                            source={require("@/assets/images/bai1_chude1.png")}
                            style={styles.imageBox}
                            resizeMode="cover"
                          />
                        )}
                        <Text style={styles.cardLabel} numberOfLines={2}>
                          {doc.ten_bai}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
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
    backgroundColor: "#F8F9FA",
  },
  bannerContainer: {
    alignItems: "center",
    marginHorizontal: 5,
    marginTop: 8,
    marginBottom: 5,
  },
  bannerBackground: {
    width: "100%",
    height: 85,
    justifyContent: "center",
    alignItems: "center",
  },
  bannerTextContainer: {
    alignItems: "center",
    marginTop: -25,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#E53E3E",
    letterSpacing: 0.5,
  },
  bannerSubtitle: {
    fontSize: 14,
    color: "#2B6CB0",
    marginTop: 2,
    textTransform: "uppercase",
  },
  mainContent: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  loadingBox: {
    paddingVertical: 40,
    alignItems: "center",
  },
  partHeaderBox: {
    marginTop: 8,
    marginBottom: 12,
  },
  partTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E40AF",
  },
  partDesc: {
    fontSize: 12.5,
    color: "#64748B",
    marginTop: 2,
  },
  cardsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  cardWrapper: {
    width: CARD_SIZE,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  imageBox: {
    width: "100%",
    height: CARD_SIZE,
    backgroundColor: "#E5E7EB",
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
    textAlign: "center",
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
});
