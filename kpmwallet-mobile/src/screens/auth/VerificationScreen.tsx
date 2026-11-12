import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LocalizedText as Text } from '../../components/LocalizedText';
import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet, Pressable, Keyboard, TextInput as NativeTextInput } from "react-native";
import { LocalizedTextInput as TextInput } from '../../components/LocalizedTextInput';
import { LocalizedAlert as Alert } from '../../components/LocalizedAlert';
import { SafeAreaView } from "react-native-safe-area-context";
import { AuthStackParamList } from "../../navigation/authNavigator";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "../../components";
import { spacing } from "../../theme";
import api from "../../services/api";

type Props = NativeStackScreenProps<AuthStackParamList, "Verification">;

export default function VeficationScreen({
  navigation,
  route,
}: Props) {

    const {nric, role, email} = route.params;
    const [otp, setOtp] = useState("");
    const [loading, setLoading] = useState(false);
    const otpInputRef = useRef<any>(null);
    // 1. Set masa countdown kepada 5 minit (300 saat)
  const [timeLeft, setTimeLeft] = useState(300);

  // 2. Countdown setiap saat
  useEffect(() => {
  if (timeLeft <= 0) return;

  const timer = setInterval(() => {
    setTimeLeft((previous) => Math.max(previous - 1, 0));
  }, 1000);

  return () => clearInterval(timer);
}, [timeLeft]);

  // 3. Tukar saat kepada minit dan saat
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  //logic handleVerify

const handleVerify = async () => {
  if (otp.length !== 6) {
    Alert.alert("Error", "Please enter the 6-digit OTP.");
    return;
  }

  if (timeLeft <= 0) {
    Alert.alert("OTP Expired", "Please request a new OTP.");
    return;
  }

  try {
    setLoading(true);

    const response = await api.post(
      "/auth/verify-reset-otp",
      {
        nric,
        role,
        email,
        otp,
      },
    );

    if (response.data.success) {
    Alert.alert(
        "Success",
        "OTP verified successfully!",
        [
        {
            text: "Continue",
            onPress: () => {
            navigation.navigate("ResetPassword", {
                nric,
                role,
                email,
                otp,
            });
            },
        },
        ],
    );
}
  } catch (error: any) {
    const message =
      error.response?.data?.message ??
      "Unable to verify OTP. Please try again.";

    Alert.alert(
      "Verification Failed",
      Array.isArray(message) ? message.join(", ") : message,
    );
  } finally {
    setLoading(false);
  }
};

    //handle resend code
    const handleResendCode = async () => {
  if (timeLeft > 0) return;

  try {
    const response = await api.post('/auth/forgot-password', {
      nric,
      role,
      email,
    });

    if (!response.data.success) {
      Alert.alert(
        'Error',
        response.data.message ?? 'Failed to resend OTP.',
      );
      return;
    }

    setOtp('');
    setTimeLeft(300);

    Alert.alert(
      'Success',
      'A new OTP has been sent to your email.',
    );
  } catch (error: any) {
    const message = error.response?.data?.message
      ?? 'Failed to resend OTP. Please try again.';

    Alert.alert(
      'Error',
      Array.isArray(message) ? message.join(', ') : message,
    );
  }
};

    return (
        <SafeAreaView style={styles.container}>
            <Pressable style={styles.screen} onPress={Keyboard.dismiss}>
            <View style={styles.header}>
                <Pressable
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.backButton,
                        pressed && styles.backButtonPressed,
                        ]}
                >
                    <Ionicons name="arrow-back" size={30} color="#000000" />
                </Pressable>
                <Text style={styles.titleForgot}>Verification</Text>
                <Text style={styles.paraghForgot}>We've sent OTP to your {email}. Please enter 6 digits code your receive.</Text>
            </View>

            {/* body untuk user masukkan otp  */}
            <View style={styles.containerOtp}>
                <Pressable style={styles.containOtp} onPress={() => otpInputRef.current?.focus()}>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                <View key={index} style={styles.otpInput}>
                    <Text style={styles.otpDigit}>{otp[index] ?? ""}</Text>
                </View>
                ))}
                <NativeTextInput
                    ref={otpInputRef}
                    style={styles.hiddenOtpInput}
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otp}
                    onChangeText={(value) => {
                        const digits = value.replace(/\D/g, "").slice(0, 6);
                        setOtp(digits);
                        if (digits.length === 6) Keyboard.dismiss();
                    }}
                    autoFocus
                    caretHidden
                    contextMenuHidden
                    accessibilityLabel="6-digit verification code"
                />
                </Pressable>

                <View style={styles.containBottom}>
                    <Button
                    title={loading ? "Verifying..." : "Verify"}
                    onPress={handleVerify}
                    disabled={loading || timeLeft <= 0}
                    />
                    {/* Countdown OTP */}
                        <Text style={styles.countdown}>
                            {timeLeft > 0
                                ? `OTP expires in ${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
                                : "OTP has expired"}
                        </Text>
                    <View style={styles.containReceive}>
                       <Text>Didn't you receive any code?</Text>
                        <Pressable onPress={handleResendCode} style={styles.receiveBtn} hitSlop={8}>
                            <Text style={styles.titleReceive}>Receive code</Text>
                        </Pressable>
                    </View>

                </View>

            </View>

            </Pressable>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    container: {
        flex:1,
        backgroundColor:"#ffffff"
    },
    screen: {
        flex: 1,
    },
    header:{
        justifyContent:"flex-start",
        marginHorizontal: 20,
        flexDirection:"column"
    },
    backButton: {
        width: 44,
        height: 44,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 22,
        backgroundColor: "rgba(255,255,255,0.15)",
    },
    backButtonPressed: {
        backgroundColor: "rgba(255,255,255,0.3)",
    },
    titleForgot:{
        fontSize:30,
        fontWeight:700,
        marginVertical:10
    },
    paraghForgot :{
        fontSize:17,
        fontWeight:400,
    },
    containerOtp:{
        flex: 1,
        justifyContent:"space-between",
        marginTop: spacing.xl,
        marginBottom: spacing.lg,
        marginHorizontal: 20
    },
    containOtp: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  otpInput: {
    width: 44,
    height: 52,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    fontSize: 22,
    fontWeight: 'bold',
    color: '#111827',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  otpDigit: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#111827',
  },
  hiddenOtpInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  containBottom:{
    flexDirection:"column"
  },
  containReceive:{
    flexDirection:"row",
    marginVertical:10,
    justifyContent: "center"
  },
  receiveBtn:{
    justifyContent:"center",
  },
  titleReceive:{
    fontSize:15,
    color: "#757171",
    marginLeft:5
  },
  countdown: {
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    color: "#4F46E5",
    marginTop: 16,
},
})
