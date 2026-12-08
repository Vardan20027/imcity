import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';

import AuthLayout from '../../../components/layout/AuthLayout';
import Svg, { Circle, Path } from 'react-native-svg';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { COLORS } from '../../../assets/rootStyles';
import styles from './styles';
import OnboardingHeader from '../../../components/onboarding/header';
import { useContainer } from './hook';
import { useT } from '../../../locales/useT';

const CODE_LENGTH = 6;
const RESEND_COUNTDOWN = 59;

// Figma 5056:30901 / 6755:125278: digits are shown, empty boxes show a dot,
// and a wrong code turns the boxes red with a "Սխալ կոդ" line.
const OTPInput = ({ value, isFocused, error, onPress }) => (
  <TouchableOpacity
    style={[
      styles.otpCircle,
      isFocused && styles.otpCircleFocused,
      error && styles.otpCircleError,
    ]}
    onPress={onPress}
    activeOpacity={0.7}
  >
    {value ? <Text style={styles.otpDigit}>{value}</Text> : null}
    {!value && isFocused ? <View style={styles.otpCursor} /> : null}
    {!value && !isFocused ? <Text style={styles.otpPlaceholder}>.</Text> : null}
  </TouchableOpacity>
);

const ErrorMark = () => (
  <Svg width={normalize(18)} height={normalize(18)} viewBox="0 0 18 18" fill="none">
    <Path
      d="M9 2.2L16.4 15H1.6L9 2.2Z"
      stroke={COLORS.danger}
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
    <Path d="M9 7.2V10.4" stroke={COLORS.danger} strokeWidth={1.5} strokeLinecap="round" />
    <Circle cx={9} cy={12.6} r={0.8} fill={COLORS.danger} />
  </Svg>
);

const VerificationScreen = ({ navigation, route }) => {
  const t = useT();
  const { handleVerifyAction, handleResendAction } = useContainer();
  const token = route?.params?.token;
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(RESEND_COUNTDOWN);
  const [sending, setSending] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [error, setError] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (token) {
      console.log('Received token:', token);
    }
  }, [token]);

  useEffect(() => {
    if (countdown === 0) return;
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const verify = async value => {
    if (verifying) return;
    setVerifying(true);
    const ok = await handleVerifyAction({ token, code: value });
    setVerifying(false);
    if (!ok) setError(true);
  };

  // Figma note 3520:14731: the code is checked as soon as the last digit is typed.
  const handleChangeText = text => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    setError(false);
    setFocusedIndex(Math.min(digits.length, CODE_LENGTH - 1));
    if (digits.length === CODE_LENGTH) verify(digits);
  };

  const handleResend = async () => {
    if (countdown > 0 || sending) return;
    setSending(true);
    const ok = await handleResendAction({ token });
    setSending(false);
    if (!ok) return;
    setCode('');
    setFocusedIndex(0);
    setCountdown(RESEND_COUNTDOWN);
    inputRef.current?.focus();
  };

  const canResend = countdown === 0;

  return (
    <AuthLayout showLogo={false}>
      <View>
        <OnboardingHeader
          currentStep={2}
          totalSteps={5}
          onBack={() => navigation.goBack()}
        />

        <TextInput
          ref={inputRef}
          value={code}
          onChangeText={handleChangeText}
          keyboardType="number-pad"
          maxLength={CODE_LENGTH}
          autoFocus
          style={styles.hiddenInput}
          caretHidden
        />

        <Text style={styles.title}>{t('Մուտքագրիր կոդը')}</Text>

        <View style={styles.otpRow}>
          {Array.from({ length: CODE_LENGTH }).map((_, i) => (
            <OTPInput
              key={i}
              value={code[i]}
              isFocused={focusedIndex === i && code.length < CODE_LENGTH}
              error={error}
              onPress={() => inputRef.current?.focus()}
            />
          ))}
        </View>

        {error ? (
          <View style={styles.errorRow}>
            <ErrorMark />
            <Text style={styles.errorText}>{t('Սխալ կոդ')}</Text>
          </View>
        ) : null}

        <View style={styles.resendRow}>
          <Text style={styles.resendText}>{t('Չեք ստացել կոդը։ ')}</Text>
          <TouchableOpacity onPress={handleResend} disabled={!canResend || sending}>
            <Text
              style={[styles.resendLink, (!canResend || sending) && styles.resendLinkDisabled]}
            >
              {canResend
                ? t('Կրկին ուղարկել')
                : `${t('Կրկին ուղարկել')} (00:${String(countdown).padStart(2, '0')})`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </AuthLayout>
  );
};

export default VerificationScreen;
