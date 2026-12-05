//Danh mục đọc

import { useEffect, useState } from "react";
import {
  Alert,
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

const { width } = Dimensions.get("window");

interface Feature {
  id_ky_nang: number;
  ma_ky_nang: string;
  ten_ky_nang: string;
  mo_ta: string;
  icon: string;
  lop: number;
  url_link?: string;
  ten_chuong_trinh?: string;
  bgColor?: string;
}

const BG_COLORS = ["#E0F7FA", "#FFF3E0", "#E8F5E9", "#E0F2FE", "#CCCCFF"];

export default function PracticeReadingClass1Screen({ navigation, route }: any) {
  // Lấy params từ React Navigation route (nhất quán với createNativeStackNavigator)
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

  // Ưu tiên lấy tên kỹ năng từ params, fallback "Tập đọc lớp 1"
  const [tenKyNang, setTenKyNang] = useState<string>(
    route?.params?.ten_ky_nang || "Tập đọc lớp 1",
  );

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

  const navParams = {
    ho_ten: name,
    name: name,
    selectedClass: selectedClass,
    classes: classes,
    ten_ky_nang: tenKyNang,
    user: route?.params?.user || null,
    id_nguoi_dung: route?.params?.id_nguoi_dung || 1,
  };

  const handleNavigate = (screenName?: string, customSkill?: string) => {
    if (!screenName) {
      Alert.alert(
        "Thông báo",
        `Tính năng "${customSkill || tenKyNang}" đang được phát triển!`,
      );
      return;
    }

    navigation.navigate(screenName, {
      ...navParams,
      ten_ky_nang: customSkill || tenKyNang,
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

      {/* Banner Kỹ năng - ĐÃ SỬA */}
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
        {/* Grid 4 hình */}
        <View style={styles.imageGrid}>
          <View style={styles.imageRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                navigation.navigate("ReadingWeekDetailsClass1week1", navParams)
              }
            >
              <Image
                source={require("@/assets/images/hsth_tuan1.png")}
                style={styles.imageBox}
                resizeMode="cover"
              />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                navigation.navigate("ReadingWeekDetailsClass1week3", navParams)
              }
            >
              <Image
                source={require("@/assets/images/hsth_tuan3.png")}
                style={styles.imageBox}
                resizeMode="cover"
              />
            </TouchableOpacity>
          </View>

          <View style={styles.imageRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                navigation.navigate("ReadingWeekDetailsClass1week5", navParams)
              }
            >
              <Image
                source={require("@/assets/images/hsth_tuan5.png")}
                style={styles.imageBox}
                resizeMode="cover"
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Grid 4 hình */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate("ReadingTopicDetails_Topic1Class1Screen", navParams)
          }
        >
          <Image
            source={require("@/assets/images/chude1.png")}
            style={styles.imageBox}
            resizeMode="cover"
          />
        </TouchableOpacity>
        {/* <Image
              source={require('@/assets/images/hsth_tuan3.png')}
              style={styles.imageBox}
              resizeMode="cover"
            />
          </View>

          // <View style={styles.imageRow}>
          //   <Image
          //     source={require('@/assets/images/hsth_tuan5.png')}
          //     style={styles.imageBox}
          //     resizeMode="cover"
          //   />
          //   {/* <Image
          //     source={require('@/assets/images/hsth_tuan1.png')}
          //     style={styles.imageBox}
          //     resizeMode="cover"
          //   /> 
          // </View>
        </View>*/}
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
  /* Banner Chương trình */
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

  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1E40AF",
    marginBottom: 16,
    marginTop: 12,
    paddingHorizontal: 16,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  imageGrid: {
    marginVertical: 12,
    gap: 12, // khoảng cách giữa 2 hàng
  },
  imageRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12, // khoảng cách giữa 2 ảnh trong 1 hàng
  },
  imageBox: {
    width: (width - 16 * 2 - 12) / 2, // tính đúng 2 cột
    height: (width - 16 * 2 - 12) / 2, // vuông
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
});
