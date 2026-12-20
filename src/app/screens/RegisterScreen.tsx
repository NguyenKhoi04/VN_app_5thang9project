import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Dimensions,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { API_ENDPOINTS } from '../../config/api';

const { width, height } = Dimensions.get('window');

const RegisterScreen = ({ navigation }: any) => {
  const [hoTen, setHoTen] = useState('');
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [email, setEmail] = useState('');
  const [soDienThoai, setSoDienThoai] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [captcha, setCaptcha] = useState('');
  const [userCaptcha, setUserCaptcha] = useState('');
  const [loading, setLoading] = useState(false);

  const generateCaptcha = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCaptcha(result);
    setUserCaptcha('');
  };

  useEffect(() => {
    generateCaptcha();
  }, []);

  const handleRegister = async () => {
    const trimmedHoTen = hoTen.trim();
    const trimmedTenDangNhap = tenDangNhap.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = soDienThoai.trim();
    const trimmedCaptcha = userCaptcha.trim();

    if (
      !trimmedHoTen ||
      !trimmedTenDangNhap ||
      !trimmedEmail ||
      !password ||
      !confirmPassword ||
      !trimmedCaptcha
    ) {
      Alert.alert('Thiếu thông tin', 'Vui lòng điền đầy đủ các thông tin bắt buộc!');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      Alert.alert('Lỗi', 'Định dạng Email không hợp lệ!');
      return;
    }

    if (trimmedPhone) {
      const phoneRegex = /^[0-9+\-\s()]{8,20}$/;
      if (!phoneRegex.test(trimmedPhone)) {
        Alert.alert('Lỗi', 'Số điện thoại không hợp lệ (8 - 20 ký tự số)!');
        return;
      }
    }

    if (password.length < 6) {
      Alert.alert('Lỗi', 'Mật khẩu phải có ít nhất 6 ký tự!');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Lỗi', 'Mật khẩu xác nhận không khớp!');
      return;
    }

    if (trimmedCaptcha.toUpperCase() !== captcha) {
      Alert.alert('Lỗi', 'Mã CAPTCHA không đúng!');
      generateCaptcha();
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(API_ENDPOINTS.REGISTER, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ten_dangnhap: trimmedTenDangNhap,
          mat_khau: password,
          email: trimmedEmail,
          ho_ten: trimmedHoTen,
          so_dien_thoai: trimmedPhone || null,
        }),
      });

      const textData = await response.text();
      let data: any;
      try {
        data = JSON.parse(textData);
      } catch {
        console.log('Server trả về phản hồi không phải JSON:', textData);
        Alert.alert('Lỗi Server', 'Đường dẫn API sai hoặc server đang gặp sự cố.');
        return;
      }

      if (response.ok) {
        Alert.alert('Thành công', data.message || 'Tài khoản đã được tạo thành công!', [
          {
            text: 'Đăng nhập ngay',
            onPress: () => navigation.navigate('Login'),
          },
        ]);
      } else {
        Alert.alert('Đăng ký thất bại', data.message || 'Không thể tạo tài khoản.');
        generateCaptcha();
      }
    } catch (error: any) {
      Alert.alert(
        'Lỗi kết nối',
        error?.message || 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại Backend!'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <Text style={styles.header}>Tạo Tài Khoản</Text>
            <Text style={styles.subtitle}>
              Tham gia ngay để bắt đầu luyện viết và tập đọc Tiếng Việt
            </Text>

            {/* Họ và tên */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                Họ và tên <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Nhập họ và tên"
                value={hoTen}
                onChangeText={setHoTen}
                autoCapitalize="words"
                maxLength={200}
              />
            </View>

            {/* Tên đăng nhập */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                Tên đăng nhập <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Nhập tên đăng nhập"
                value={tenDangNhap}
                onChangeText={setTenDangNhap}
                autoCapitalize="none"
                maxLength={100}
              />
            </View>

            {/* Email */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                Email <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Nhập email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                maxLength={200}
              />
            </View>

            {/* Số điện thoại (không bắt buộc) */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                Số điện thoại <Text style={styles.optionalTag}>(không bắt buộc)</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Nhập số điện thoại (nếu có)"
                value={soDienThoai}
                onChangeText={setSoDienThoai}
                keyboardType="phone-pad"
                maxLength={20}
              />
            </View>

            {/* Mật khẩu */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                Mật khẩu <Text style={styles.requiredMark}>*</Text>
              </Text>
              <View style={styles.passwordWrapper}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  maxLength={255}
                />
                <TouchableOpacity
                  style={styles.showPasswordButton}
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={22}
                    color="#64748B"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Nhập lại mật khẩu */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                Nhập lại mật khẩu <Text style={styles.requiredMark}>*</Text>
              </Text>
              <View style={styles.passwordWrapper}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Nhập lại mật khẩu"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  maxLength={255}
                />
                <TouchableOpacity
                  style={styles.showPasswordButton}
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={22}
                    color="#64748B"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* CAPTCHA */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                Mã CAPTCHA <Text style={styles.requiredMark}>*</Text>
              </Text>

              <View style={styles.captchaContainer}>
                <Text style={styles.captchaText}>{captcha}</Text>
                <TouchableOpacity onPress={generateCaptcha} style={styles.refreshButton}>
                  <Text style={styles.refreshIcon}>↻</Text>
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.input}
                placeholder="Nhập mã captcha"
                value={userCaptcha}
                onChangeText={setUserCaptcha}
                autoCapitalize="characters"
                maxLength={6}
              />
            </View>

            <TouchableOpacity
              style={[styles.registerButton, loading && styles.registerButtonDisabled]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.registerButtonText}>Đăng Ký</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.orText}>Hoặc tiếp tục với</Text>

            <View style={styles.socialButtons}>
              <TouchableOpacity style={styles.socialButton}>
                <Text style={styles.socialIcon_google}>G</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.socialButton}>
                <Text style={styles.socialIcon_facebook}>f</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => navigation.navigate('Login')}
              style={styles.loginLinkContainer}
            >
              <Text style={styles.loginLink}>
                Đã có tài khoản? <Text style={styles.loginHighlight}>Đăng nhập</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FF',
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  content: {
    flex: 1,
    paddingHorizontal: width > 400 ? 28 : 24,
    paddingTop: height > 700 ? 48 : 36,
  },
  header: {
    fontSize: width > 400 ? 34 : 30,
    fontWeight: '700',
    color: '#1E3A8A',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
    marginBottom: 28,
    lineHeight: 24,
  },
  inputContainer: {
    marginBottom: 18,
  },
  label: {
    fontSize: 16,
    color: '#334155',
    marginBottom: 8,
    fontWeight: '500',
  },
  requiredMark: {
    color: '#EF4444',
  },
  optionalTag: {
    fontSize: 14,
    color: '#94A3B8',
    fontWeight: '400',
    fontStyle: 'italic',
  },
  input: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    width: '100%',
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    width: '100%',
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
  },
  showPasswordButton: {
    paddingHorizontal: 14,
  },
  // CAPTCHA
  captchaContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderWidth: 2,
    borderColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  captchaText: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: 6,
    color: '#1E40AF',
    fontStyle: 'italic',
  },
  refreshButton: {
    backgroundColor: '#2563EB',
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshIcon: {
    fontSize: 26,
    color: 'white',
  },
  registerButton: {
    backgroundColor: '#2563EB',
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 10,
    marginBottom: 24,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerButtonDisabled: {
    opacity: 0.7,
  },
  registerButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  orText: {
    textAlign: 'center',
    color: '#64748B',
    marginBottom: 16,
  },
  socialButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginBottom: 28,
  },
  socialButton: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialIcon_google: {
    fontSize: 26,
    color: '#DB4437',
    fontWeight: 'bold',
  },
  socialIcon_facebook: {
    fontSize: 26,
    color: '#1877F2',
    fontWeight: 'bold',
  },
  loginLinkContainer: {
    marginTop: 6,
  },
  loginLink: {
    textAlign: 'center',
    fontSize: 16,
    color: '#64748B',
  },
  loginHighlight: {
    color: '#2563EB',
    fontWeight: '600',
  },
});

export default RegisterScreen;
