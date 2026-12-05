// Danh mục đọc - Lớp 2

import { useEffect, useState } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Footer from '../../Footer';
import Header, { ClassInfo } from '../Header';

const { width } = Dimensions.get('window');

export default function PracticeReadingClass2Screen({ navigation, route }: any) {
  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || 'Mai Thanh An'
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    route?.params?.selectedClass || 'Lớp 2'
  );
  const [classes, setClasses] = useState<ClassInfo[]>(
    route?.params?.classes && route.params.classes.length > 0
      ? route.params.classes
      : [{ lop: 1 }, { lop: 2 }, { lop: 3 }]
  );
  const [tenKyNang, setTenKyNang] = useState<string>(
    route?.params?.ten_ky_nang || 'Tập đọc lớp 2'
  );

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang) setTenKyNang(route.params.ten_ky_nang);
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

  const handleNavigate = (screenName?: string) => {
    if (!screenName) {
      Alert.alert('Thông báo', `Tính năng đang được phát triển!`);
      return;
    }
    navigation.navigate(screenName, navParams);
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
            : navigation?.navigate?.("HomePrimary")
        }
      />

      {/* Banner Kỹ năng */}
      <View style={styles.bannerContainer}>
        <ImageBackground
          source={require('@/assets/images/banner-chuong-trinh.png')}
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
          {/* Hàng 1 */}
          <View style={styles.imageRow}>
            <TouchableOpacity
              style={styles.touchableImage}
              activeOpacity={0.8}
              onPress={() => handleNavigate('ReadingWeekDetailsClass2Topic1week3')}
            >
              <Image
                source={require('@/assets/images/lop2/em_lonlen.png')}
                style={styles.imageBox}
                resizeMode="cover"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.touchableImage}
              activeOpacity={0.8}
              onPress={() => handleNavigate('ReadingWeekDetailsClass2Topic2week5')}
            >
              <Image
                source={require('@/assets/images/lop2/hoc_vui.png')}
                style={styles.imageBox}
                resizeMode="cover"
              />
            </TouchableOpacity>
          </View>

          {/* Hàng 2 */}
          <View style={styles.imageRow}>
            <TouchableOpacity
              style={styles.touchableImage}
              activeOpacity={0.8}
              onPress={() => handleNavigate('ReadingWeekDetailsClass2Topic2week6')}
            >
              <Image
                source={require('@/assets/images/lop2/tuoi_tho.png')}
                style={styles.imageBox}
                resizeMode="cover"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.touchableImage}
              activeOpacity={0.8}
              onPress={() => handleNavigate('ReadingWeekDetailsClass2Topic2week6')}
            >
              <Image
                source={require('@/assets/images/lop2/gia_dinh.png')}
                style={styles.imageBox}
                resizeMode="cover"
              />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <Footer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  bannerContainer: {
    alignItems: 'center',
    marginHorizontal: 5,
    marginTop: 8,
    marginBottom: 5,
  },
  bannerBackground: {
    width: '100%',
    height: 85,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerTextContainer: {
    alignItems: 'center',
    marginTop: -25,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#E53E3E',
    letterSpacing: 0.5,
  },
  bannerSubtitle: {
    fontSize: 14,
    color: '#2B6CB0',
    marginTop: 2,
    textTransform: 'uppercase',
  },
  mainContent: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  imageGrid: {
    marginVertical: 12,
    gap: 12,
  },
  imageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  touchableImage: {
    width: (width - 16 * 2 - 12) / 2,
    height: (width - 16 * 2 - 12) / 2,
  },
  imageBox: {
    width: (width - 16 * 2 - 12) / 2,
    height: (width - 16 * 2 - 12) / 2,
    borderRadius: 12,
    backgroundColor: '#E5E7EB',
  },
});