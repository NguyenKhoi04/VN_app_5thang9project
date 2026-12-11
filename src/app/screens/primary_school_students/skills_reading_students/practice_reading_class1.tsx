// Danh mục đọc Lớp 1 (giao diện gốc tối giản, dữ liệu & hình ảnh đồng bộ động từ Admin)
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

interface TuanHocRow {
  id?: number;
  so_tuan: number; // Khóa chính của bảng tuan_hoc_lop1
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

  const [tuanList, setTuanList] = useState<TuanHocRow[]>(DEFAULT_TUAN_LOP1);
  const [chuDeList, setChuDeList] = useState<ChuDeRow[]>(DEFAULT_CHU_DE_LOP1);
  const [failedWeekImgs, setFailedWeekImgs] = useState<Record<number, boolean>>({});
  const [failedTopicImgs, setFailedTopicImgs] = useState<Record<number, boolean>>({});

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
    try {
      const [tuanRes, chuDeRes] = await Promise.all([
        fetchWithRegion(API_ENDPOINTS.GET_TUAN_HOC_LOP1).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_CHU_DE}?lop_id=1`).catch(() => null),
      ]);

      if (tuanRes && tuanRes.ok) {
        const tData = await tuanRes.json();
        if (Array.isArray(tData) && tData.length > 0) {
          setTuanList(tData);
        }
      }

      if (chuDeRes && chuDeRes.ok) {
        const cData = await chuDeRes.json();
        if (Array.isArray(cData) && cData.length > 0) {
          setChuDeList(cData);
        }
      }
    } catch (err) {
      console.log("Dùng dữ liệu mặc định Tập đọc lớp 1:", err);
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

  const handleOpenWeek = (tuan: TuanHocRow) => {
    let targetScreen = "ReadingWeekDetailsClass1week1";
    if (Number(tuan.so_tuan) === 3) targetScreen = "ReadingWeekDetailsClass1week3";
    else if (Number(tuan.so_tuan) === 5) targetScreen = "ReadingWeekDetailsClass1week5";

    navigation.navigate(targetScreen, {
      ...navParams,
      tuan_id: tuan.so_tuan, // tuan_id tham chiếu trực tiếp tới khóa chính so_tuan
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
        {/* Grid hình các tuần (tuan_hoc_lop1) */}
        <View style={styles.imageGrid}>
          {tuanList.map((tuan) => {
            const weekPk = Number(tuan.so_tuan);
            const adminImg = !failedWeekImgs[weekPk]
              ? resolveAdminImageUri(tuan.hinh_anh)
              : null;
            return (
              <TouchableOpacity
                key={`tuan-${weekPk}`}
                activeOpacity={0.8}
                onPress={() => handleOpenWeek(tuan)}
              >
                {adminImg ? (
                  <Image
                    source={{ uri: adminImg }}
                    style={styles.imageBox}
                    resizeMode="cover"
                    onError={() =>
                      setFailedWeekImgs((prev) => ({ ...prev, [weekPk]: true }))
                    }
                  />
                ) : (
                  <Image
                    source={getLocalWeekFallbackImage(weekPk)}
                    style={styles.imageBox}
                    resizeMode="cover"
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Grid hình các chủ đề (chu_de) */}
        <View style={styles.topicGrid}>
          {chuDeList.map((topic) => {
            const adminTopicImg = !failedTopicImgs[topic.id]
              ? resolveAdminImageUri(topic.hinh_anh)
              : null;
            return (
              <TouchableOpacity
                key={`chude-${topic.id}`}
                activeOpacity={0.8}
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
              </TouchableOpacity>
            );
          })}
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
  topicGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  imageBox: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
});
