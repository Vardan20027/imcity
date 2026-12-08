import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../button';
import { COLORS } from '../../assets/rootStyles';
import { useT } from '../../locales/useT';
import styles from './styles';

// What a screen shows while a read has nothing to render: a spinner on the
// first load, the error with a retry, or emptyTitle once it answered empty
// (nothing at all without one).
const LoadState = ({ loading, error, onRetry, emptyTitle, style }) => {
  const t = useT();
  if (loading) {
    return (
      <View style={[styles.box, style]}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }
  if (!error) {
    return emptyTitle ? (
      <View style={[styles.box, style]}>
        <Text style={styles.title}>{t(emptyTitle)}</Text>
      </View>
    ) : null;
  }
  return (
    <View style={[styles.box, style]}>
      <Text style={styles.title}>{t('Չհաջողվեց բեռնել')}</Text>
      {onRetry ? (
        <Button label="Կրկին փորձել" onPress={onRetry} style={styles.retry} />
      ) : null}
    </View>
  );
};

// LoadState props from an RTK Query result, for its current argument
// (`data` would still hold the previous search's reply). Data already shown
// wins over a later failed refetch.
export const loadProps = query => ({
  loading: Boolean(query?.isFetching && query?.currentData === undefined),
  error: Boolean(query?.isError && query?.currentData === undefined),
  onRetry: query?.refetch,
});

// A whole-screen message, for states the app can't be used in (the server
// is down for maintenance, or this version is too old).
export const BlockingNotice = ({ title, text, actionLabel, onAction, busy }) => {
  const t = useT();
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.noticeTitle}>{t(title)}</Text>
      {text ? <Text style={styles.noticeText}>{t(text)}</Text> : null}
      {actionLabel ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          disabled={busy}
          style={styles.noticeAction}
        />
      ) : null}
    </SafeAreaView>
  );
};

export default LoadState;
