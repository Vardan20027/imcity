import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import AuthLayout from '../../../components/layout/AuthLayout';
import Button from '../../../components/button';
import OnboardingHeader from '../../../components/onboarding/header';
import { COLORS } from '../../../assets/rootStyles';
import { useContainer } from './hook';
import styles from './styles';
import { useT } from '../../../locales/useT';
import { emailError } from '../../../utils/validate';
import ErrorLine from './errorLine';

const ForgotPasswordScreen = ({ navigation, route }) => {
  const t = useT();
  const { handleForgotAction } = useContainer();
  const [email, setEmail] = useState(route?.params?.email || '');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);

  const submit = async () => {
    const message = emailError(email);
    setError(message);
    if (message || sending) return;
    setSending(true);
    setSendError(null);
    const result = await handleForgotAction({ email: email.trim() });
    setSending(false);
    if (!result.ok) setSendError(result.error);
  };

  return (
    <AuthLayout showLogo={false}>
      <View>
        <OnboardingHeader currentStep={1} totalSteps={3} onBack={() => navigation.goBack()} />
        <Text style={styles.title}>{t('Գաղտնաբառի վերականգնում')}</Text>
        <Text style={styles.hint}>{t('Մուտքագրեք էլ. հասցեն, և մենք կուղարկենք կոդը')}</Text>
        <View style={styles.fieldBlock}>
          <Text style={styles.label}>{t('Էլ. հասցե')}</Text>
          {error ? <Text style={styles.errorText}>{t(error)}</Text> : null}
          <TextInput
            style={[styles.input, error && styles.inputInvalid]}
            placeholder="you@email.com"
            placeholderTextColor={COLORS.textSecondary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={value => {
              setEmail(value);
              if (error) setError('');
              setSendError(null);
            }}
          />
        </View>
      </View>
      <View>
        <Button label="Շարունակել" onPress={submit} disabled={sending} />
        <ErrorLine error={sendError} />
      </View>
    </AuthLayout>
  );
};

export default ForgotPasswordScreen;
