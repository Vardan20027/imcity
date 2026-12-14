import { StyleSheet } from 'react-native';
import { normalize } from '../../assets/deviceInfo/normalize';
import { COLORS, Fonts } from '../../assets/rootStyles';

// The badge matches the profile's unread-chats badge (profile/styles.js).
const styles = StyleSheet.create({
  bell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: normalize(-6),
    right: normalize(-6),
    minWidth: normalize(16),
    height: normalize(16),
    borderRadius: normalize(8),
    backgroundColor: '#F4466E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(3),
  },
  badgeText: {
    color: COLORS.white,
    fontFamily: Fonts.arm.bold,
    fontSize: normalize(9),
    lineHeight: normalize(12),
  },
});

export default styles;
