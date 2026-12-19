import { StyleSheet } from 'react-native';
import { normalize } from '../../assets/deviceInfo/normalize';
import { COLORS } from '../../assets/rootStyles';

export default StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  back: {
    width: normalize(44),
    height: normalize(44),
    marginLeft: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    paddingBottom: normalize(24),
  },
  page: {
    alignItems: 'center',
  },
  photo: {
    flex: 1,
    borderRadius: normalize(16),
    backgroundColor: COLORS.mediaPlaceholder,
  },
  dots: {
    position: 'absolute',
    bottom: normalize(64),
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: normalize(6),
  },
  dot: {
    width: normalize(6),
    height: normalize(6),
    borderRadius: normalize(3),
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  dotOn: {
    backgroundColor: '#FFFFFF',
  },
  count: {
    marginTop: normalize(12),
    textAlign: 'center',
    fontSize: normalize(13),
    color: COLORS.textSecondary,
  },
});
