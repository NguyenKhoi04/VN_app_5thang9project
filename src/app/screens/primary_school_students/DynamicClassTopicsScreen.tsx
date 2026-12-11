// Danh mục đọc Lớp 2 & Lớp 3 (giao diện gốc 2 cột hình vuông, đồng bộ động bảng chu_de từ Admin)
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

interface ChuDeRow {
  id: number;
  lop_id: number;
  so_chu_de: number;
  ten_chu_de: string;
  hinh_anh?: string | null;
  thu_tu?: number;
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

  const [topics, setTopics] = useState<ChuDeRow[]>([]);
  const [failedTopicImgs, setFailedTopicImgs] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang) setTenKyNang(route.params.ten_ky_nang);
  }, [route?.params]);

  const loadTopics = useCallback(async () => {
    try {
      const topicRes = await fetchWithRegion(
        `${API_ENDPOINTS.GET_CHU_DE}?lop_id=${lopId}`
      );
      if (topicRes.ok) {
        const tArr = await topicRes.json();
        if (Array.isArray(tArr)) setTopics(tArr);
      }
    } catch (err) {
      console.log(`Lỗi tải chủ đề Lớp ${lopId}:`, err);
    }
  }, [lopId]);

  useFocusEffect(
    useCallback(() => {
      loadTopics();
    }, [loadTopics])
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
        <View style={styles.imageGrid}>
          {topics.map((topic, idx) => {
            const adminTopicImg = !failedTopicImgs[topic.id]
              ? resolveAdminImageUri(topic.hinh_anh)
              : null;

            return (
              <TouchableOpacity
                key={`topic-${topic.id}`}
                style={styles.touchableImage}
                activeOpacity={0.8}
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
  touchableImage: {
    width: BOX_SIZE,
    height: BOX_SIZE,
  },
  imageBox: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
});
