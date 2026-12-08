import { StyleSheet } from 'react-native';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { COLORS, Fonts } from '../../../assets/rootStyles';

const styles = StyleSheet.create({
    hiddenInput: {
      position: 'absolute',
      width: 0,
      height: 0,
      opacity: 0,
    },
    title: {
      marginTop: normalize(20),
      fontFamily: Fonts.arm.semi_bold,
      fontSize: normalize(16),
      color: COLORS.textPrimary,
      marginBottom: normalize(24),
    },

    otpRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: normalize(10),
      marginBottom: normalize(16),
    },
    otpCircle: {
      width: normalize(44),
      height: normalize(58),
      borderRadius: normalize(12),
      borderWidth: 1,
      borderColor: COLORS.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: COLORS.background,
    },
    otpCircleFocused: {
      borderColor: COLORS.primary,
    },
    otpCircleError: {
      borderColor: COLORS.danger,
    },
    otpDigit: {
      fontFamily: Fonts.arm.regular,
      fontSize: normalize(16),
      color: COLORS.textPrimary,
    },
    otpPlaceholder: {
      fontSize: normalize(16),
      color: COLORS.textPrimary,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: normalize(6),
      marginBottom: normalize(12),
    },
    errorText: {
      fontFamily: Fonts.arm.regular,
      fontSize: normalize(14),
      color: COLORS.danger,
    },
    otpCursor: {
      width: 2,
      height: normalize(20),
      backgroundColor: COLORS.primary,
      borderRadius: 1,
    },

    resendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      // iOS drops the trailing space in the first Text, so keep the gap here.
      columnGap: normalize(4),
      marginBottom: normalize(32),
    },
    resendText: {
      fontFamily: Fonts.arm.regular,
      fontSize: normalize(14),
      color: COLORS.textPrimary,
    },
    resendLink: {
      fontFamily: Fonts.arm.regular,
      fontSize: normalize(14),
      color: COLORS.primary,
    },
    resendLinkDisabled: {
      color: COLORS.primary,
    },
  });

export default styles;
