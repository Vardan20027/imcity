import { StyleSheet } from 'react-native';
import { COLORS, Fonts } from '../../assets/rootStyles';
import { normalize } from '../../assets/deviceInfo/normalize';

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(48),
    paddingHorizontal: normalize(36),
  },
  title: {
    fontFamily: Fonts.arm.semi_bold,
    fontSize: normalize(16),
    lineHeight: normalize(22),
    color: COLORS.black[50],
    textAlign: 'center',
  },
  retry: {
    marginTop: normalize(16),
    alignSelf: 'stretch',
  },
  screen: {
    flex: 1,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    paddingHorizontal: normalize(24),
  },
  noticeTitle: {
    fontFamily: Fonts.arm.semi_bold,
    fontSize: normalize(20),
    lineHeight: normalize(28),
    color: COLORS.black[50],
    textAlign: 'center',
  },
  noticeText: {
    marginTop: normalize(8),
    fontFamily: Fonts.arm.regular,
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: COLORS.black[200],
    textAlign: 'center',
  },
  noticeAction: {
    marginTop: normalize(24),
  },
});

export default styles;
