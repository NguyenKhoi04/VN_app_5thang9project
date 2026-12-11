// Danh sách bài học trong tuần Lớp 1 Phần 1 (giao diện gốc 2 cột hình vuông, đồng bộ bai_hoc_lop1_phan1)
import { API_ENDPOINTS } from "@/config/api";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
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
  fetchWithRegion,
  resolveAdminImageUri,
} from "../primaryMediaUtils";

const { width } = Dimensions.get("window");
const BOX_SIZE = (width - 16 * 2 - 12) / 2;

interface BaiHocLop1Row {
  id: number;
  tuan_id: number;
  ten_bai_hoc: string;
  hinh_anh_bai?: string | null;
  thu_tu?: number;
}

const DEFAULT_WEEK_FALLBACK: Record<
  number,
  { image: any; targetRoute: string }
> = {
  1: {
    image: require("@/assets/images/hsth_abc.png"),
    targetRoute: "ReadingPronunciationWeek1",
  },
  3: {
    image: require("@/assets/images/hsth_Ik.png"),
    targetRoute: "ReadingPronunciationWeek3",
  },
  5: {
    image: require("@/assets/images/hsth_RS.png"),
    targetRoute: "ReadingPronunciationWeek5",
  },
};

export default function DynamicWeekLessonsList({
  navigation,
  route,
  defaultSoTuan = 1,
}: any) {
  // bai_hoc_lop1_phan1.tuan_id là khóa phụ tham chiếu trực tiếp tới tuan_hoc_lop1.so_tuan
  const soTuan = Number(
    route?.params?.so_tuan ?? route?.params?.tuan_id ?? defaultSoTuan
  );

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
    try {
      const res = await fetchWithRegion(
        `${API_ENDPOINTS.GET_BAIHOC_LOP1}?tuan_id=${soTuan}`
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setLessons(data);
        }
      }
    } catch (err) {
      console.log("Lỗi tải danh sách bài học Lớp 1 Phần 1:", err);
    }
  }, [soTuan]);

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
        <View style={styles.imageGrid}>
          {lessons.length > 0
            ? lessons.map((lesson) => {
                const adminImg = !failedImages[lesson.id]
                  ? resolveAdminImageUri(lesson.hinh_anh_bai)
                  : null;
                const fallbackLocalImg =
                  fallbackInfo?.image || require("@/assets/images/hsth_abc.png");

                const targetPronunciationRoute =
                  Number(lesson.tuan_id) === 3 &&
                  (lesson.ten_bai_hoc || "").includes("ki")
                    ? "ReadingPronunciationWeek3"
                    : Number(lesson.tuan_id) === 5 &&
                      (lesson.ten_bai_hoc || "").includes("rạ")
                    ? "ReadingPronunciationWeek5"
                    : "ReadingPronunciationWeek1";

                return (
                  <TouchableOpacity
                    key={lesson.id}
                    activeOpacity={0.8}
                    onPress={() =>
                      navigation.navigate(targetPronunciationRoute, {
                        ...navParams,
                        bai_hoc_id: lesson.id,
                        ten_bai_hoc: lesson.ten_bai_hoc,
                        hinh_anh_bai: lesson.hinh_anh_bai,
                        tuan_id: lesson.tuan_id,
                        so_tuan: lesson.tuan_id || soTuan,
                      })
                    }
                  >
                    {adminImg ? (
                      <Image
                        source={{ uri: adminImg }}
                        style={styles.imageBox}
                        resizeMode="cover"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [lesson.id]: true,
                          }))
                        }
                      />
                    ) : (
                      <Image
                        source={fallbackLocalImg}
                        style={styles.imageBox}
                        resizeMode="cover"
                      />
                    )}
                  </TouchableOpacity>
                );
              })
            : fallbackInfo && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() =>
                    navigation.navigate(fallbackInfo.targetRoute, navParams)
                  }
                >
                  <Image
                    source={fallbackInfo.image}
                    style={styles.imageBox}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              )}
        </View>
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
    paddingBottom: 20,
  },
  imageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginVertical: 12,
    rowGap: 12,
  },
  imageBox: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
});
