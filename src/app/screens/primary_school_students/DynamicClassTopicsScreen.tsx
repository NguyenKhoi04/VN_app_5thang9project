// Màn hình danh mục Chủ đề & Bài đọc cho Lớp 2 và Lớp 3 (đồng bộ động từ phan_hoc, chu_de, bai_doc)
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
import Footer from "../Footer";
import Header, { ClassInfo } from "./Header";
import {
  cleanDbString,
  fetchWithRegion,
  resolveAdminImageUri,
} from "./primaryMediaUtils";

const { width } = Dimensions.get("window");
const CARD_SIZE = (width - 16 * 2 - 12) / 2;

interface PhanHocRow {
  id: number;
  lop_id: number;
  so_phan: number;
  ten_phan: string;
  mo_ta?: string | null;
}

interface ChuDeRow {
  id: number;
  lop_id: number;
  so_chu_de: number;
  ten_chu_de: string;
  hinh_anh?: string | null;
  thu_tu?: number;
}

interface BaiDocSummary {
  id: number;
  lop_id: number;
  chu_de_id?: number | null;
  tuan_so?: number | null;
  bai_so?: number | null;
  ten_bai: string;
  hinh_anh_bai?: string | null;
  tac_gia?: string | null;
}

const getTopicFallbackImage = (lopId: number, idx: number) => {
  if (lopId === 2) {
    const imgs = [
      require("@/assets/images/lop2/em_lonlen.png"),
      require("@/assets/images/lop2/hoc_vui.png"),
      require("@/assets/images/lop2/tuoi_tho.png"),
      require("@/assets/images/lop2/gia_dinh.png"),
    ];
    return imgs[idx % imgs.length];
  }
  return require("@/assets/images/chude1.png");
};

const getTopicDetailRoute = (lopId: number) => {
  if (lopId === 2) return "ReadingWeekDetailsClass2Topic1week3";
  return "ReadingWeekDetailsClass3Topic1";
};

const getLessonDetailRoute = (lopId: number) => {
  if (lopId === 2) return "ReadingPronunciation_bai5_week3";
  return "ReadingPronunciationClass3Bai2Week3";
};

export default function DynamicClassTopicsScreen({
  navigation,
  route,
  lopId = 2,
}: any) {
  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || "Mai Thanh An"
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
    route?.params?.ten_ky_nang || `Tập đọc lớp ${lopId}`
  );

  const [phanHoc, setPhanHoc] = useState<PhanHocRow | null>(null);
  const [topics, setTopics] = useState<ChuDeRow[]>([]);
  const [allDocs, setAllDocs] = useState<BaiDocSummary[]>([]);
  const [failedTopicImgs, setFailedTopicImgs] = useState<Record<number, boolean>>({});
  const [failedDocImgs, setFailedDocImgs] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang) setTenKyNang(route.params.ten_ky_nang);
  }, [route?.params]);

  const loadClassReadingData = useCallback(async () => {
    setLoading(true);
    try {
      const [phanRes, topicRes, docRes] = await Promise.all([
        fetchWithRegion(`${API_ENDPOINTS.GET_PHAN_HOC}?lop_id=${lopId}`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_CHU_DE}?lop_id=${lopId}`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_BAI_DOC}?lop_id=${lopId}`).catch(() => null),
      ]);

      if (phanRes && phanRes.ok) {
        const pArr = await phanRes.json();
        if (Array.isArray(pArr) && pArr.length > 0) setPhanHoc(pArr[0]);
      }

      if (topicRes && topicRes.ok) {
        const tArr = await topicRes.json();
        if (Array.isArray(tArr)) setTopics(tArr);
      }

      if (docRes && docRes.ok) {
        const dArr = await docRes.json();
        if (Array.isArray(dArr)) setAllDocs(dArr);
      }
    } catch (err) {
      console.log(`Lỗi tải dữ liệu Tập đọc Lớp ${lopId}:`, err);
    } finally {
      setLoading(false);
    }
  }, [lopId]);

  useFocusEffect(
    useCallback(() => {
      loadClassReadingData();
    }, [loadClassReadingData])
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
        showsVerticalScrollIndicator={false}
      >
        {loading && topics.length === 0 && allDocs.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#2563EB" />
          </View>
        ) : (
          <>
            {/* Tiêu đề phần học từ bảng phan_hoc */}
            <View style={styles.partHeaderBox}>
              <Text style={styles.partTitle}>
                📚 Chủ đề {cleanDbString(phanHoc?.ten_phan) || "Đoạn văn"} — Lớp {lopId}
              </Text>
              {cleanDbString(phanHoc?.mo_ta) && (
                <Text style={styles.partDesc}>{phanHoc?.mo_ta}</Text>
              )}
            </View>

            {/* Danh sách chủ đề từ bảng chu_de */}
            {topics.length > 0 && (
              <View style={styles.cardsWrap}>
                {topics.map((topic, idx) => {
                  const adminTopicImg = !failedTopicImgs[topic.id]
                    ? resolveAdminImageUri(topic.hinh_anh)
                    : null;
                  const countInTopic = allDocs.filter(
                    (d) => Number(d.chu_de_id) === Number(topic.id)
                  ).length;

                  return (
                    <TouchableOpacity
                      key={`topic-${topic.id}`}
                      style={styles.cardWrapper}
                      activeOpacity={0.82}
                      onPress={() =>
                        navigation.navigate(getTopicDetailRoute(lopId), {
                          ...navParams,
                          lop_id: lopId,
                          chu_de_id: topic.id,
                          so_chu_de: topic.so_chu_de,
                          ten_chu_de: topic.ten_chu_de,
                        })
                      }
                    >
                      {adminTopicImg ? (
                        <Image
                          source={{ uri: adminTopicImg }}
                          style={styles.imageBox}
                          resizeMode="cover"
                          onError={() =>
                            setFailedTopicImgs((prev) => ({
                              ...prev,
                              [topic.id]: true,
                            }))
                          }
                        />
                      ) : (
                        <Image
                          source={getTopicFallbackImage(lopId, idx)}
                          style={styles.imageBox}
                          resizeMode="cover"
                        />
                      )}
                      <View style={styles.captionBox}>
                        <Text style={styles.cardTitle}>{topic.ten_chu_de}</Text>
                        <Text style={styles.cardMeta}>
                          {countInTopic} bài đọc
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Danh sách nhanh toàn bộ Bài đọc Lớp 2/3 trong bảng bai_doc (kể cả bài chưa gắn chủ đề) */}
            {allDocs.length > 0 && (
              <>
                <View style={[styles.partHeaderBox, { marginTop: 22 }]}>
                  <Text style={styles.partTitle}>
                    📖 Tất cả bài đọc Lớp {lopId} ({allDocs.length} bài)
                  </Text>
                </View>

                <View style={styles.cardsWrap}>
                  {allDocs.map((doc, idx) => {
                    const adminDocImg = !failedDocImgs[doc.id]
                      ? resolveAdminImageUri(doc.hinh_anh_bai)
                      : null;
                    const fallbackDocImg =
                      idx % 2 === 0
                        ? require("@/assets/images/lop2/bai5_lop2.png")
                        : require("@/assets/images/lop2/bai6_lop2.png");
                    const badgeParts: string[] = [];
                    if (doc.tuan_so) badgeParts.push(`Tuần ${doc.tuan_so}`);
                    if (doc.bai_so) badgeParts.push(`Bài ${doc.bai_so}`);

                    return (
                      <TouchableOpacity
                        key={`doc-${doc.id}`}
                        style={styles.cardWrapper}
                        activeOpacity={0.82}
                        onPress={() =>
                          navigation.navigate(getLessonDetailRoute(lopId), {
                            ...navParams,
                            lop_id: lopId,
                            bai_doc_id: doc.id,
                            ten_bai: doc.ten_bai,
                          })
                        }
                      >
                        {adminDocImg ? (
                          <Image
                            source={{ uri: adminDocImg }}
                            style={styles.imageBox}
                            resizeMode="cover"
                            onError={() =>
                              setFailedDocImgs((prev) => ({
                                ...prev,
                                [doc.id]: true,
                              }))
                            }
                          />
                        ) : (
                          <Image
                            source={fallbackDocImg}
                            style={styles.imageBox}
                            resizeMode="cover"
                          />
                        )}
                        <View style={styles.captionBox}>
                          {badgeParts.length > 0 && (
                            <Text style={styles.badgeText}>
                              {badgeParts.join(" • ")}
                            </Text>
                          )}
                          <Text style={styles.cardTitle} numberOfLines={2}>
                            {doc.ten_bai}
                          </Text>
                        </View>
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
    marginTop: 10,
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
    rowGap: 16,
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
  captionBox: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#2563EB",
    marginBottom: 2,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
    textAlign: "center",
  },
  cardMeta: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
});

