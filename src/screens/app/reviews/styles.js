import { StyleSheet } from 'react-native';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { COLORS, Fonts } from '../../../assets/rootStyles';

export default StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  titleBlock: {
    alignItems: 'center',
  },
  title: {
    fontFamily: Fonts.arm.semi_bold,
    fontSize: normalize(16),
    color: COLORS.black[50],
  },
  subtitle: {
    marginTop: normalize(2),
    fontFamily: Fonts.arm.regular,
    fontSize: normalize(12),
    color: '#8E8C8C',
  },
  search: {
    marginHorizontal: normalize(16),
    marginTop: normalize(12),
  },
  list: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    paddingVertical: normalize(6),
  },
  avatar: {
    backgroundColor: '#E6E6E6',
  },
  rowText: {
    flex: 1,
    gap: normalize(4),
  },
  rowName: {
    fontFamily: Fonts.arm.medium,
    fontSize: normalize(14),
    color: COLORS.black[50],
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
  },
  postLogo: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
    backgroundColor: '#E6E6E6',
  },
  postBody: {
    paddingBottom: normalize(24),
  },
  photo: {
    aspectRatio: 360 / 456,
    backgroundColor: '#E6E6E6',
  },
  dots: {
    position: 'absolute',
    bottom: normalize(10),
    alignSelf: 'center',
    flexDirection: 'row',
    gap: normalize(6),
  },
  dot: {
    width: normalize(6),
    height: normalize(6),
    borderRadius: normalize(3),
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  dotOn: {
    backgroundColor: COLORS.white,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(12),
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(16),
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(16),
  },
  authorName: {
    fontFamily: Fonts.arm.medium,
    fontSize: normalize(14),
    color: COLORS.black[50],
  },
  textBlock: {
    paddingHorizontal: normalize(16),
    paddingTop: normalize(8),
  },
  text: {
    fontFamily: Fonts.arm.regular,
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: '#5C5A5A',
  },
  more: {
    marginTop: normalize(2),
    fontFamily: Fonts.arm.regular,
    fontSize: normalize(12),
    color: '#8E8C8C',
  },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(14),
  },
  locationText: {
    fontFamily: Fonts.arm.regular,
    fontSize: normalize(14),
    color: '#5C5A5A',
  },
});
