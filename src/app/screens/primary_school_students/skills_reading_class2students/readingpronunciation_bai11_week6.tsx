import { createAudioPlayer } from "expo-audio";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Dimensions,
  ImageBackground,
  Pressable,

  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Footer from "../../Footer";
import Header, { ClassInfo } from "../Header";

const { width } = Dimensions.get("window");

export default function ReadingPronunciation_bai11_week6Screen({ navigation, route }: any) {
  const params = useLocalSearchParams<{
    ho_ten?: string;
    ten_ky_nang?: string;
  }>();
  const [name, setName] = useState<string>(
    route?.params?.ho_ten || route?.params?.name || params?.ho_ten || "Mai Thanh An"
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
    route?.params?.ten_ky_nang || params?.ten_ky_nang || "Tập đọc lớp 2"
  );
  const [tenBaiHoc] = useState("Cái trống trường em");
  const [showAnswer1, setShowAnswer1] = useState(false);
  const [showAnswer2, setShowAnswer2] = useState(false);
  const [showAnswer3, setShowAnswer3] = useState(false);
  const [mode, setMode] = useState<1 | 2 | 3>(1); // 1: Mẫu, 2: Từng khổ, 3: Tìm hiểu bài học

  useEffect(() => {
    const incomingName = route?.params?.ho_ten || route?.params?.name || params?.ho_ten;
    if (incomingName) setName(incomingName);
    if (route?.params?.selectedClass) setSelectedClass(route.params.selectedClass);
    if (route?.params?.classes && route.params.classes.length > 0) setClasses(route.params.classes);
    if (route?.params?.ten_ky_nang || params?.ten_ky_nang) {
      setTenKyNang(route?.params?.ten_ky_nang || params?.ten_ky_nang);
    }
  }, [route?.params, (params as any)?.ho_ten, (params as any)?.ten_ky_nang]);

  const AUDIO_MAP: Record<string, any> = {
    doc_mau: require("../../../../../text-to-speech/speech_docmau_bai11_week6.wav"),
    // doan1: require("../../../../../text-to-speech/speech_doan1_bai11_week6.wav"),
    // doan2: require("../../../../../text-to-speech/speech_doan2_bai11_week6.wav"),
    // doan3: require("../../../../../text-to-speech/speech_doan3_bai11_week6.wav"),
    // doan4: require("../../../../../text-to-speech/speech_doan4_bai11_week6.wav"),
    // cau_hoi_1: require("../../../../../text-to-speech/speech_cauhoi1_bai11_week6.wav"),
    // dap_an_1: require("../../../../../text-to-speech/speech_dapan1_bai11_week6.wav"),
    // cau_hoi_2: require("../../../../../text-to-speech/speech_cauhoi2_bai11_week6.wav"),
    // dap_an_2: require("../../../../../text-to-speech/speech_dapan2_bai11_week6.wav"),
    // cau_hoi_3: require("../../../../../text-to-speech/speech_cauhoi3_bai11_week6.wav"),
    // dap_an_3: require("../../../../../text-to-speech/speech_dapan3_bai11_week6.wav"),
  };

  const playSound = (key: string) => {
    const source = AUDIO_MAP[key];
    if (!source) return;
    try {
      const player = createAudioPlayer(source);
      player.play();
    } catch (e) {
      console.error(e);
    }
  };

  // ===== MODE 1: Đọc theo mẫu =====
  const renderMode1 = () => (
    <View style={styles.storyBox}>
      <View style={styles.tabHeader}>
        <Pressable onPress={() => playSound("doc_mau")}>
          <Text style={styles.speaker}>🔊</Text>
        </Pressable>
      </View>

      <Text style={styles.title}>Cái trống trường em</Text>

      <Text style={styles.poemStanza}>
        Cái trống trường em{"\n"}
        Mùa hè cũng nghỉ{"\n"}
        Suốt ba tháng liền{"\n"}
        Trống nằm ngẫm nghĩ.
      </Text>

      <Text style={styles.poemStanza}>
        Buồn không hả trống{"\n"}
        Trong những ngày hè{"\n"}
        Bọn mình đi vắng{"\n"}
        Chỉ còn tiếng ve?
      </Text>

      <Text style={styles.poemStanza}>
        Cái trống lặng im{"\n"}
        Nghiêng đầu trên giá{"\n"}
        Chắc thấy chúng em{"\n"}
        Nó mừng vui quá!
      </Text>

      <Text style={styles.poemStanza}>
        Kìa trống đang gọi:{"\n"}
        Tùng! Tùng! Tùng! Tùng!{"\n"}
        Vào năm học mới{"\n"}
        Giọng vang tưng bừng.
      </Text>

      <Text style={styles.author}>(Thanh Hào)</Text>
    </View>
  );

  // ===== MODE 2: Đọc từng khổ =====
  const renderMode2 = () => (
    <View style={styles.storyBox}>
      <View style={styles.tabHeader}>
        <Text style={styles.tabTitle}>Đọc từng khổ thơ</Text>
      </View>

      <Text style={styles.title}>Cái trống trường em</Text>

      {/* Khổ 1 */}
      <Pressable
        style={({ pressed }) => [
          styles.sentenceLine,
          pressed && styles.pressed,
        ]}
        onPress={() => playSound("doan1")}
      >
        <Text style={styles.speaker_2}>🔊</Text>
        <Text style={styles.poemStanzaLine}>
          Cái trống trường em{"\n"}
          Mùa hè cũng nghỉ{"\n"}
          Suốt ba tháng liền{"\n"}
          Trống nằm ngẫm nghĩ.
        </Text>
      </Pressable>

      {/* Khổ 2 */}
      <Pressable
        style={({ pressed }) => [
          styles.sentenceLine,
          pressed && styles.pressed,
        ]}
        onPress={() => playSound("doan2")}
      >
        <Text style={styles.speaker_2}>🔊</Text>
        <Text style={styles.poemStanzaLine}>
          Buồn không hả trống{"\n"}
          Trong những ngày hè{"\n"}
          Bọn mình đi vắng{"\n"}
          Chỉ còn tiếng ve?
        </Text>
      </Pressable>

      {/* Khổ 3 */}
      <Pressable
        style={({ pressed }) => [
          styles.sentenceLine,
          pressed && styles.pressed,
        ]}
        onPress={() => playSound("doan3")}
      >
        <Text style={styles.speaker_2}>🔊</Text>
        <Text style={styles.poemStanzaLine}>
          Cái trống lặng im{"\n"}
          Nghiêng đầu trên giá{"\n"}
          Chắc thấy chúng em{"\n"}
          Nó mừng vui quá!
        </Text>
      </Pressable>

      {/* Khổ 4 */}
      <Pressable
        style={({ pressed }) => [
          styles.sentenceLine,
          pressed && styles.pressed,
        ]}
        onPress={() => playSound("doan4")}
      >
        <Text style={styles.speaker_2}>🔊</Text>
        <Text style={styles.poemStanzaLine}>
          Kìa trống đang gọi:{"\n"}
          Tùng! Tùng! Tùng! Tùng!{"\n"}
          Vào năm học mới{"\n"}
          Giọng vang tưng bừng.
        </Text>
      </Pressable>

      <Text style={styles.author}>(Thanh Hào)</Text>
    </View>
  );

  // ===== MODE 3: Tìm hiểu bài học =====
  const renderMode3 = () => (
    <View>
      <View style={styles.storyBox}>
        <View style={styles.tabHeader}>
          <Text style={styles.tabTitle}>Tìm hiểu bài học rút ra đại ý</Text>
        </View>

        <Text style={styles.title}>Cái trống trường em</Text>

        <Text style={styles.poemStanza}>
          Cái trống trường em{"\n"}
          Mùa hè cũng nghỉ{"\n"}
          Suốt ba tháng liền{"\n"}
          Trống nằm ngẫm nghĩ...
        </Text>
        <Text style={styles.poemStanza}>
          Kìa trống đang gọi:{"\n"}
          Tùng! Tùng! Tùng! Tùng!{"\n"}
          Vào năm học mới{"\n"}
          Giọng vang tưng bừng.
        </Text>

        <Text style={styles.author}>(Thanh Hào)</Text>
      </View>

      {/* Câu hỏi */}
      <View style={styles.questionSection}>
        {/* Câu 1 */}
        <View style={styles.questionBlock}>
          <View style={styles.questionHeader}>
            <Text style={styles.questionLabel}>Câu 1</Text>
            <Pressable onPress={() => playSound("cau_hoi_1")}>
              <Text style={styles.speaker}>🔊</Text>
            </Pressable>
          </View>

          <View style={styles.questionBox}>
            <Text style={styles.questionText}>
              Trong những ngày hè, cái trống trường như thế nào?
            </Text>
          </View>

          <View style={styles.answerToggleRow}>
            <Pressable
              style={styles.answerButton}
              onPress={() => setShowAnswer1(!showAnswer1)}
            >
              <Text style={styles.answerButtonText}>Trả lời</Text>
              <Text style={styles.speaker}>🔊</Text>
              <Text style={styles.arrow}>{showAnswer1 ? "▲" : "▼"}</Text>
            </Pressable>
          </View>

          {showAnswer1 && (
            <View style={styles.answerBox}>
              <Text style={styles.answerContent}>
                Suốt ba tháng hè, cái trống cũng được nghỉ, nằm im lìm trên giá
                ngẫm nghĩ vì vắng bóng các bạn học sinh.
              </Text>
              <Pressable onPress={() => playSound("dap_an_1")}>
                <Text style={styles.speaker}>🔊</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Câu 2 */}
        <View style={styles.questionBlock}>
          <View style={styles.questionHeader}>
            <Text style={styles.questionLabel}>Câu 2</Text>
            <Pressable onPress={() => playSound("cau_hoi_2")}>
              <Text style={styles.speaker}>🔊</Text>
            </Pressable>
          </View>

          <View style={styles.questionBox}>
            <Text style={styles.questionText}>
              Khi bước vào năm học mới, tâm trạng của cái trống ra sao?
            </Text>
          </View>

          <View style={styles.answerToggleRow}>
            <Pressable
              style={styles.answerButton}
              onPress={() => setShowAnswer2(!showAnswer2)}
            >
              <Text style={styles.answerButtonText}>Trả lời</Text>
              <Text style={styles.speaker}>🔊</Text>
              <Text style={styles.arrow}>{showAnswer2 ? "▲" : "▼"}</Text>
            </Pressable>
          </View>

          {showAnswer2 && (
            <View style={styles.answerBox}>
              <Text style={styles.answerContent}>
                Thấy các bạn học sinh quay trở lại, trống rất mừng vui và cất
                giọng "Tùng! Tùng! Tùng! Tùng!" rộn rã tưng bừng.
              </Text>
              <Pressable onPress={() => playSound("dap_an_2")}>
                <Text style={styles.speaker}>🔊</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Câu 3 */}
        <View style={styles.questionBlock}>
          <View style={styles.questionHeader}>
            <Text style={styles.questionLabel}>Câu 3</Text>
            <Pressable onPress={() => playSound("cau_hoi_3")}>
              <Text style={styles.speaker}>🔊</Text>
            </Pressable>
          </View>

          <View style={styles.questionBox}>
            <Text style={styles.questionText}>
              Bài thơ thể hiện tình cảm của bạn nhỏ với cái trống trường như thế
              nào?
            </Text>
          </View>

          <View style={styles.answerToggleRow}>
            <Pressable
              style={styles.answerButton}
              onPress={() => setShowAnswer3(!showAnswer3)}
            >
              <Text style={styles.answerButtonText}>Trả lời</Text>
              <Text style={styles.speaker}>🔊</Text>
              <Text style={styles.arrow}>{showAnswer3 ? "▲" : "▼"}</Text>
            </Pressable>
          </View>

          {showAnswer3 && (
            <View style={styles.answerBox}>
              <Text style={styles.answerContent}>
                Bạn nhỏ coi cái trống như một người bạn thân thiết, luôn thấu
                hiểu, gắn bó và cùng sẻ chia niềm vui đến trường.
              </Text>
              <Pressable onPress={() => playSound("dap_an_3")}>
                <Text style={styles.speaker}>🔊</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </View>
  );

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
            : navigation?.navigate?.("ReadingWeekDetailsClass2Topic2week6Bai11")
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

      {/* Nút chuyển chế độ (3 chế độ) */}
      <View style={styles.modeButtons}>
        <Pressable
          style={[styles.modeBtn, mode === 1 && styles.modeBtnActive]}
          onPress={() => setMode(1)}
        >
          <Text style={[styles.modeText, mode === 1 && styles.modeTextActive]}>
            1. Mẫu
          </Text>
        </Pressable>

        <Pressable
          style={[styles.modeBtn, mode === 2 && styles.modeBtnActive]}
          onPress={() => setMode(2)}
        >
          <Text style={[styles.modeText, mode === 2 && styles.modeTextActive]}>
            2. Từng khổ
          </Text>
        </Pressable>

        <Pressable
          style={[styles.modeBtn, mode === 3 && styles.modeBtnActive]}
          onPress={() => setMode(3)}
        >
          <Text style={[styles.modeText, mode === 3 && styles.modeTextActive]}>
            3. Tìm hiểu bài
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {mode === 1 && renderMode1()}
        {mode === 2 && renderMode2()}
        {mode === 3 && renderMode3()}
      </ScrollView>

      <Footer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },

  // Banner
  bannerContainer: {
    alignItems: "center",
    marginHorizontal: 5,
    marginTop: 8,
    marginBottom: 5,
  },
  bannerBackground: {
    width: "100%",
    height: 95,
    justifyContent: "center",
    alignItems: "center",
  },
  bannerTextContainer: {
    alignItems: "center",
    marginTop: -25,
    width: "90%",
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#E53E3E",
  },
  bannerSubtitle: {
    fontSize: 13,
    color: "#2B6CB0",
    marginTop: 2,
    textTransform: "uppercase",
  },

  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },

  // Nút chuyển chế độ
  modeButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 12,
    marginTop: 8,
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
  },
  modeBtnActive: {
    backgroundColor: "#2563EB",
  },
  modeText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  modeTextActive: {
    color: "#FFFFFF",
  },

  // Khung bài thơ
  storyBox: {
    borderWidth: 2,
    borderColor: "#2B6CB0",
    borderRadius: 20,
    padding: 18,
    backgroundColor: "#FFFFFF",
  },
  tabHeader: {
    position: "absolute",
    top: -14,
    left: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#2B6CB0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tabTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E3A8A",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 16,
    marginBottom: 20,
    color: "#1E3A8A",
  },
  poemStanza: {
    fontSize: 16,
    lineHeight: 28,
    color: "#1E293B",
    marginBottom: 16,
    textAlign: "center",
  },
  poemStanzaLine: {
    fontSize: 16,
    lineHeight: 28,
    color: "#1E293B",
    marginLeft: 10,
  },
  author: {
    textAlign: "right",
    fontStyle: "italic",
    color: "#64748B",
    marginTop: 10,
  },

  // Chế độ từng khổ
  sentenceLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
  },
  speaker: {
    fontSize: 16,
    marginLeft: 5,
  },
  speaker_2: {
    fontSize: 16,
    marginTop: 4,
  },
  pressed: {
    opacity: 0.7,
  },

  // Phần câu hỏi
  questionSection: {
    marginTop: 24,
  },
  questionBlock: {
    marginBottom: 24,
  },
  questionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  questionLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E3A8A",
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  questionBox: {
    width: "100%",
    minHeight: 70,
    borderWidth: 1.5,
    borderColor: "#94A3B8",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
  },
  questionText: {
    fontSize: 16,
    color: "#1E293B",
    lineHeight: 24,
  },
  answerToggleRow: {
    marginTop: 10,
    alignItems: "flex-start",
  },
  answerButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 8,
  },
  answerButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 15,
  },
  arrow: {
    color: "#FFFFFF",
    fontSize: 14,
  },
  answerBox: {
    width: "100%",
    minHeight: 80,
    marginTop: 10,
    borderWidth: 1.5,
    borderColor: "#22C55E",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#F0FDF4",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  answerContent: {
    flex: 1,
    fontSize: 16,
    color: "#166534",
    lineHeight: 24,
    marginRight: 10,
  },
});
