// Danh sách bài đọc trong Chủ đề (giao diện gốc 2 cột hình vuông, đồng bộ bảng bai_doc từ Admin)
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
import Footer from "../Footer";
import Header, { ClassInfo } from "./Header";
import {
  fetchWithRegion,
  resolveAdminImageUri,
} from "./primaryMediaUtils";

const { width } = Dimensions.get("window");
const BOX_SIZE = (width - 16 * 2 - 12) / 2;

interface BaiDocSummary {
  id: number;
  lop_id: number;
  chu_de_id?: number | null;
  tuan_so?: number | null;
  bai_so?: number | null;
  ten_bai: string;
  hinh_anh_bai?: string | null;
}

const getFallbackCardImage = (doc: BaiDocSummary, idx: number) => {
  if (Number(doc.lop_id) === 1) {
    return require("@/assets/images/bai1_chude1.png");
  }
  if (Number(doc.bai_so) === 6 || idx % 2 === 1) {
    return require("@/assets/images/lop2/bai6_lop2.png");
  }
  return require("@/assets/images/lop2/bai5_lop2.png");
};

const getLessonRouteByClass = (lopId: number) => {
  if (lopId === 1) return "ReadingPronunciationTopic1";
  if (lopId === 2) return "ReadingPronunciation_bai5_week3";
  return "ReadingPronunciationClass3Bai2Week3";
};

export default function DynamicTopicLessonsList({
  navigation,
  route,
  defaultLopId = 1,
  defaultChuDeId,
  defaultTuanSo,
  fallbackBackRoute = "HomePrimary",
}: any) {
  const lopId = Number(route?.params?.lop_id || defaultLopId);
  const chuDeId =
    route?.params?.chu_de_id !== undefined
      ? Number(route.params.chu_de_id)
      : defaultChuDeId;
  const tuanSo =
    route?.params?.tuan_so !== undefined
      ? Number(route.params.tuan_so)
      : defaultTuanSo;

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

  const [docs, setDocs] = useState<BaiDocSummary[]>([]);
  const [failedImgs, setFailedImgs] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang) setTenKyNang(route.params.ten_ky_nang);
  }, [route?.params]);

  const loadTopicDocs = useCallback(async () => {
    try {
      const qs: string[] = [`lop_id=${lopId}`];
      if (chuDeId) qs.push(`chu_de_id=${chuDeId}`);
      if (tuanSo) qs.push(`tuan_so=${tuanSo}`);
      const res = await fetchWithRegion(
        `${API_ENDPOINTS.GET_BAI_DOC}?${qs.join("&")}`
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setDocs(data);
        }
      }
    } catch (err) {
      console.log("Lỗi tải danh sách bài đọc theo chủ đề:", err);
    }
  }, [lopId, chuDeId, tuanSo]);

  useFocusEffect(
    useCallback(() => {
      loadTopicDocs();
    }, [loadTopicDocs])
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
            : navigation?.navigate?.(fallbackBackRoute, navParams)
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
          {docs.map((doc, idx) => {
            const adminImg = !failedImgs[doc.id]
              ? resolveAdminImageUri(doc.hinh_anh_bai)
              : null;

            return (
              <TouchableOpacity
                key={doc.id}
                activeOpacity={0.8}
                onPress={() =>
                  navigation.navigate(getLessonRouteByClass(lopId), {
                    ...navParams,
                    lop_id: lopId,
                    bai_doc_id: doc.id,
                    ten_bai: doc.ten_bai,
                  })
                }
              >
                {adminImg ? (
                  <Image
                    source={{ uri: adminImg }}
                    style={styles.imageBox}
                    resizeMode="cover"
                    onError={() =>
                      setFailedImgs((prev) => ({ ...prev, [doc.id]: true }))
                    }
                  />
                ) : (
                  <Image
                    source={getFallbackCardImage(doc, idx)}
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
  imageBox: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
});
