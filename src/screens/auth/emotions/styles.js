import { StyleSheet } from 'react-native';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { COLORS, Fonts } from '../../../assets/rootStyles';

const styles = StyleSheet.create({
    title: {
      marginTop: normalize(20),
      fontFamily: Fonts.arm.semi_bold,
      fontSize: normalize(16),
      color: COLORS.textPrimary,
    },
    subtitle: {
      marginTop: normalize(8),
      fontFamily: Fonts.arm.regular,
      fontSize: normalize(12),
      color: COLORS.textSecondary,
    },
    container: {
      marginTop: normalize(24),
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
    },
    text: {
      flex: 1,
      fontFamily: Fonts.arm.medium,
      fontSize: normalize(13),
      color: '#3C3C3C',
      paddingHorizontal: normalize(10),
    },
    hintRow: {
      marginTop: normalize(16),
      flexDirection: 'row',
      alignItems: 'center',
      gap: normalize(8),
    },
    hintMark: {
      fontFamily: Fonts.arm.bold,
      fontSize: normalize(14),
      color: COLORS.textPrimary,
    },
    hint: {
      fontFamily: Fonts.arm.regular,
      fontSize: normalize(12),
      color: COLORS.textSecondary,
    },
    item: {
      width: '48%',
      minHeight: normalize(50),
      flexDirection: 'row',
      alignItems: 'center',
      padding: normalize(12),
      marginBottom: normalize(24),
      borderRadius: normalize(20),
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    button: {
      marginTop: normalize(24),
    },
  });

export default styles;
