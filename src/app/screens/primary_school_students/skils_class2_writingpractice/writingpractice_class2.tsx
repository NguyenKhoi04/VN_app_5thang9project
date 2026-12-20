// Danh mục Luyện viết Lớp 2 (đồng bộ động bảng bai_luyen_viet & ảnh chủ đề từ Admin)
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

interface BaiLuyenVietRow {
  id: number;
  lop_id: number;
  tuan_so?: number | null;
  ten_bai: string;
  mo_ta?: string | null;
  thu_tu?: number;
}

const DEFAULT_LESSONS_LOP2: BaiLuyenVietRow[] = [
  {
    id: 3,
    lop_id: 2,
    tuan_so: 1,
    ten_bai: "Luyện viết chữ hoa và câu ngắn Tuần 1",
    thu_tu: 1,
  },
];

export default function WritingPracticeClass2Screen({ navigation, route }: any) {
  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || "Mai Thanh An"
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    route?.params?.selectedClass || "Lớp 2"
  );
  const [classes, setClasses] = useState<ClassInfo[]>(
    route?.params?.classes && route.params.classes.length > 0
      ? route.params.classes
      : [{ lop: 1 }, { lop: 2 }, { lop: 3 }]
  );
  const [tenKyNang, setTenKyNang] = useState<string>(
    route?.params?.ten_ky_nang || "Luyện viết lớp 2"
  );

  const [lessons, setLessons] = useState<BaiLuyenVietRow[]>(DEFAULT_LESSONS_LOP2);
  const [topicImgUri, setTopicImgUri] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang) setTenKyNang(route.params.ten_ky_nang);
  }, [route?.params]);

  const loadData = useCallback(async () => {
    try {
      const [baiRes, chuDeRes] = await Promise.all([
        fetchWithRegion(`${API_ENDPOINTS.GET_BAI_LUYEN_VIET}?lop_id=2`).catch(() => null),
        fetchWithRegion(`${API_ENDPOINTS.GET_CHU_DE}?lop_id=2`).catch(() => null),
      ]);

      if (baiRes && baiRes.ok) {
        const bData = await baiRes.json();
        if (Array.isArray(bData) && bData.length > 0) {
          setLessons(bData);
        }
      }

      if (chuDeRes && chuDeRes.ok) {
        const cData = await chuDeRes.json();
        if (Array.isArray(cData) && cData.length > 0) {
          const uri = resolveAdminImageUri(cData[0]?.hinh_anh);
          if (uri) {
            setTopicImgUri(uri);
            setImgFailed(false);
          }
        }
      }
    } catch (err) {
      console.log("Lỗi tải danh sách bài luyện viết Lớp 2:", err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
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
          {lessons.map((lesson) => (
            <TouchableOpacity
              key={lesson.id}
              style={styles.cardWrap}
              activeOpacity={0.8}
              onPress={() =>
                navigation.navigate("skils_writingpractice_class2detail", {
                  ...navParams,
                  bai_luyen_id: lesson.id,
                  ten_bai_luyen: lesson.ten_bai,
                })
              }
            >
              {topicImgUri && !imgFailed ? (
                <Image
                  source={{ uri: topicImgUri }}
                  style={styles.imageBox}
                  resizeMode="cover"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <Image
                  source={require("@/assets/images/lop2/em_lonlen.png")}
                  style={styles.imageBox}
                  resizeMode="cover"
                />
              )}
              <Text style={styles.lessonCaption} numberOfLines={2}>
                {lesson.ten_bai}
              </Text>
            </TouchableOpacity>
          ))}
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
    rowGap: 14,
  },
  cardWrap: {
    width: BOX_SIZE,
  },
  imageBox: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
  lessonCaption: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: "600",
    color: "#1E3A8A",
    textAlign: "center",
  },
});
