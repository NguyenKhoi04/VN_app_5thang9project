// Danh sách bài học trong tuần của Lớp 1 Phần 1 (load động từ bảng bai_hoc_lop1_phan1)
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

interface BaiHocLop1Row {
  id: number;
  tuan_id: number;
  ten_bai_hoc: string;
  hinh_anh_bai?: string | null;
  thu_tu?: number;
  so_tuan?: number;
  ten_tuan?: string;
}

const DEFAULT_WEEK_FALLBACK: Record<
  number,
  { title: string; image: any; targetRoute: string }
> = {
  1: {
    title: "ba    bà    ca    cá",
    image: require("@/assets/images/hsth_abc.png"),
    targetRoute: "ReadingPronunciationWeek1",
  },
  3: {
    title: "ki  kì  kí  kỉ  kĩ  kè  kẻ  kệ",
    image: require("@/assets/images/hsth_Ik.png"),
    targetRoute: "ReadingPronunciationWeek3",
  },
  5: {
    title: "rạ  rế  rổ  sả  sẽ  sò",
    image: require("@/assets/images/hsth_RS.png"),
    targetRoute: "ReadingPronunciationWeek5",
  },
};

export default function DynamicWeekLessonsList({
  navigation,
  route,
  defaultSoTuan = 1,
}: any) {
  const tuanIdParam = route?.params?.tuan_id ? Number(route.params.tuan_id) : null;
  const soTuan = Number(route?.params?.so_tuan || defaultSoTuan);
  const tenTuan =
    cleanDbString(route?.params?.ten_tuan) || `Tuần ${soTuan}`;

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

  const [lessons, setLessons] = useState<BaiHocLop1Row[]>([]);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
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

  const loadLessons = useCallback(async () => {
    setLoading(true);
    try {
      const query = tuanIdParam
        ? `tuan_id=${tuanIdParam}`
        : `so_tuan=${soTuan}`;
      const res = await fetchWithRegion(`${API_ENDPOINTS.GET_BAIHOC_LOP1}?${query}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setLessons(data);
        }
      }
    } catch (err) {
      console.log("Lỗi tải danh sách bài học Lớp 1 Phần 1:", err);
    } finally {
      setLoading(false);
    }
  }, [tuanIdParam, soTuan]);

  useFocusEffect(
    useCallback(() => {
      loadLessons();
    }, [loadLessons])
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

  const fallbackInfo = DEFAULT_WEEK_FALLBACK[soTuan];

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
            : navigation?.navigate?.("PracticeReadingClass1", navParams)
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
        <Text style={styles.sectionTitle}>📚 Danh sách bài học — {tenTuan}</Text>

        {loading && lessons.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>Đang tải bài học từ CSDL...</Text>
          </View>
        ) : lessons.length > 0 ? (
          <View style={styles.cardsWrap}>
            {lessons.map((lesson, idx) => {
              const adminImg = !failedImages[lesson.id]
                ? resolveAdminImageUri(lesson.hinh_anh_bai)
                : null;
              const fallbackLocalImg =
                fallbackInfo?.image || require("@/assets/images/hsth_abc.png");

              return (
                <TouchableOpacity
                  key={lesson.id}
                  style={styles.lessonCard}
                  activeOpacity={0.82}
                  onPress={() =>
                    navigation.navigate("ReadingPronunciationWeek1", {
                      ...navParams,
                      bai_hoc_id: lesson.id,
                      ten_bai_hoc: lesson.ten_bai_hoc,
                      hinh_anh_bai: lesson.hinh_anh_bai,
                      tuan_id: lesson.tuan_id,
                      so_tuan: soTuan,
                    })
                  }
                >
                  {adminImg ? (
                    <Image
                      source={{ uri: adminImg }}
                      style={styles.imageBox}
                      resizeMode="cover"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [lesson.id]: true }))
                      }
                    />
                  ) : (
                    <Image
                      source={fallbackLocalImg}
                      style={styles.imageBox}
                      resizeMode="cover"
                    />
                  )}
                  <View style={styles.cardCaptionBox}>
                    <Text style={styles.cardBadgeText}>Bài {idx + 1}</Text>
                    <Text style={styles.cardTitleText} numberOfLines={2}>
                      {lesson.ten_bai_hoc}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : fallbackInfo ? (
          <View style={styles.cardsWrap}>
            <TouchableOpacity
              style={styles.lessonCard}
              activeOpacity={0.82}
              onPress={() =>
                navigation.navigate(fallbackInfo.targetRoute, navParams)
              }
            >
              <Image
                source={fallbackInfo.image}
                style={styles.imageBox}
                resizeMode="cover"
              />
              <View style={styles.cardCaptionBox}>
                <Text style={styles.cardBadgeText}>Bài mặc định</Text>
                <Text style={styles.cardTitleText} numberOfLines={2}>
                  {fallbackInfo.title}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              {tenTuan} hiện chưa có bài học nào được thêm từ trang Admin.
            </Text>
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E40AF",
    marginTop: 10,
    marginBottom: 14,
  },
  loadingBox: {
    paddingVertical: 36,
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: "#64748B",
  },
  cardsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 16,
  },
  lessonCard: {
    width: CARD_SIZE,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    overflow: "hidden",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  imageBox: {
    width: "100%",
    height: CARD_SIZE,
    backgroundColor: "#E5E7EB",
  },
  cardCaptionBox: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  cardBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#2563EB",
    marginBottom: 2,
  },
  cardTitleText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
    textAlign: "center",
  },
  emptyBox: {
    padding: 24,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
  },
});

