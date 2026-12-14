import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import AuthLayout from '../../../components/layout/AuthLayout';
import Button from '../../../components/button';
import OnboardingHeader from '../../../components/onboarding/header';
import { COLORS } from '../../../assets/rootStyles';
import { tokenOf, useContainer } from './hook';
import ErrorLine from './errorLine';
import styles from './styles';
import { useT } from '../../../locales/useT';

const CODE_LENGTH = 6;

// Two steps on one screen: the emailed code is checked with the server
// first (verify-forgot-password-code), then the new password is asked for.
// A wrong code is found before the password is typed.
const ResetPasswordScreen = ({ navigation, route }) => {
  const t = useT();
  const { handleVerifyResetCode, handleResetAction } = useContainer();
  const [token, setToken] = useState(route?.params?.token || null);
  const [step, setStep] = useState('code');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const codeReady = code.length === CODE_LENGTH;
  const passwordReady = password.length >= 8 && password === repeat;

  const run = async request => {
    if (busy) return null;
    setBusy(true);
    setError(null);
    const result = await request();
    setBusy(false);
    if (!result.ok) setError(result.error);
    return result;
  };

  const checkCode = async () => {
    const result = await run(() => handleVerifyResetCode({ token, code }));
    if (!result?.ok) return;
    // The check may hand back the token the reset needs.
    setToken(tokenOf(result.data) || token);
    setStep('password');
  };

  const save = () =>
    run(() => handleResetAction({ token, password }));

  const back = () => {
    setError(null);
    if (step === 'password') setStep('code');
    else navigation.goBack();
  };

  const edit = setter => value => {
    setter(value);
    setError(null);
  };

  return (
    <AuthLayout showLogo={false}>
      <View>
        <OnboardingHeader currentStep={step === 'code' ? 2 : 3} totalSteps={3} onBack={back} />
        {step === 'code' ? (
          <>
            <Text style={styles.title}>{t('Գաղտնաբառի վերականգնում')}</Text>
            <Text style={styles.hint}>{t('Մուտքագրեք էլ. հասցեին ուղարկված կոդը')}</Text>
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>{t('Կոդ')}</Text>
              <TextInput
                style={[styles.input, error && styles.inputInvalid]}
                placeholder="000000"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                maxLength={CODE_LENGTH}
                value={code}
                onChangeText={edit(value => setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH)))}
                testID="reset-code"
              />
            </View>
          </>
        ) : (
          <>
            <Text style={styles.title}>{t('Նոր գաղտնաբառ')}</Text>
            <Text style={styles.hint}>{t('Առնվազն 8 նիշ')}</Text>
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>{t('Նոր գաղտնաբառ')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('Գաղտնաբառ')}
                placeholderTextColor={COLORS.textSecondary}
                secureTextEntry
                value={password}
                onChangeText={edit(setPassword)}
                testID="reset-password"
              />
            </View>
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>{t('Կրկնել գաղտնաբառը')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('Գաղտնաբառ')}
                placeholderTextColor={COLORS.textSecondary}
                secureTextEntry
                value={repeat}
                onChangeText={edit(setRepeat)}
                testID="reset-repeat"
              />
            </View>
          </>
        )}
      </View>
      <View>
        {step === 'code' ? (
          <Button label="Շարունակել" onPress={checkCode} disabled={!codeReady || busy} />
        ) : (
          <Button label="Պահպանել" onPress={save} disabled={!passwordReady || busy} />
        )}
        <ErrorLine error={error} fallback={step === 'code' ? 'Չհաջողվեց ստուգել կոդը' : 'Չհաջողվեց պահպանել'} />
      </View>
    </AuthLayout>
  );
};

export default ResetPasswordScreen;
