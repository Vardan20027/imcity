import { StyleSheet } from 'react-native';
import { COLORS, Fonts } from '../../assets/rootStyles';
import { normalize } from '../../assets/deviceInfo/normalize';

const styles = StyleSheet.create({
    button: {
      backgroundColor: COLORS.primary,
      height: normalize(48),
      borderRadius: normalize(16),
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonDisabled: {
      backgroundColor: COLORS.buttonDisabled,
    },
    label: {
      fontFamily: Fonts.arm.semi_bold,
      fontSize: normalize(16),
      color: COLORS.white,
    },
    labelDisabled: {
      color: COLORS.buttonDisabledText,
    },
  });

export default styles;
