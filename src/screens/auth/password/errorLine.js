import React from 'react';
import { Text } from 'react-native';
import { useT } from '../../../locales/useT';
import styles from './styles';

// The one error line under a password-flow button. A refused request (4xx
// other than 401/403) shows the server's message; anything else (no
// connection, 5xx) shows `fallback`. `error` is a normalized request error.
const ErrorLine = ({ error, fallback = 'Չհաջողվեց ուղարկել' }) => {
  const t = useT();
  if (!error) return null;
  const status = error.status;
  const refused =
    typeof status === 'number' && status >= 400 && status < 500 && status !== 401 && status !== 403;
  return (
    <Text style={[styles.errorText, styles.buttonError]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {refused && error.message ? error.message : t(fallback)}
    </Text>
  );
};

export default ErrorLine;
