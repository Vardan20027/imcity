// The bell in the home, services and profile headers, with the unread count
// from /notifications/unread-count. The badge isn't in the Figma file: it
// copies the profile's unread-chats badge (a pink circle with the count).
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import MIcon from '../svgs';
import { ICON_NAMES } from '../svgs/icon_names';
import { normalize } from '../../assets/deviceInfo/normalize';
import { useUnreadCount } from '../../state/api/useSocial';
import { useT } from '../../locales/useT';
import styles from './styles';

const NotificationBell = ({ size = 24, onPress, style }) => {
  const t = useT();
  const count = useUnreadCount();
  return (
    <TouchableOpacity
      style={[styles.bell, style]}
      onPress={onPress}
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel={count ? `${t('Ծանուցումներ')}: ${count}` : t('Ծանուցումներ')}
    >
      <MIcon name={ICON_NAMES.NOTIFICATION} width={normalize(size)} height={normalize(size)} />
      {count ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

export default NotificationBell;
