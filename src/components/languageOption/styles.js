import { StyleSheet } from 'react-native';
import { normalize } from '../../assets/deviceInfo/normalize';
import { COLORS, Fonts } from '../../assets/rootStyles';

const styles = StyleSheet.create({
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      height: normalize(56),
      paddingHorizontal: normalize(20),
      backgroundColor: 'transparent',
      borderColor: COLORS.border,
      borderRadius: normalize(16),
      borderWidth: normalize(1),
      marginVertical: normalize(8),
    },
    buttonSelected: {
      backgroundColor: COLORS.accentLight,
      borderColor: COLORS.accent,
    },
    label: {
      flex: 1,
      textAlign: 'center',
      fontFamily: Fonts.arm.semi_bold,
      fontSize: normalize(16),
      fontWeight: '600',
      color: COLORS.textPrimary,
    },
    labelSelected: {
      color: COLORS.textPrimary,
    },
    checkmark: {
      position: 'absolute',
      right: normalize(80),
    },
  });

export default styles;
