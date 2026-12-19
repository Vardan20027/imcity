import { StyleSheet } from 'react-native';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { COLORS } from '../../../assets/rootStyles';

const styles = StyleSheet.create({
    container: {
      flex: 1,
      marginBottom: normalize(10),
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: normalize(16),
    },
    back: {
      position: 'absolute',
      left: 0,
    },
    title: {
      fontSize: normalize(16),
      color: COLORS.black,
      fontWeight: '600',
    },
    image: {
      width: normalize(48),
      height: normalize(48),
      borderRadius: normalize(24),
    },
    friend_container: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: normalize(24),
    },
    friend_info_container: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
    },
    imageEmpty: {
      width: normalize(48),
      height: normalize(48),
      backgroundColor: COLORS.buttonDisabled,
    },
    person_text: {
      flex: 1,
      marginLeft: normalize(10),
      marginRight: normalize(8),
    },
    handle: {
      marginTop: normalize(2),
      fontSize: normalize(12),
      color: COLORS.textSecondary,
    },
    plus_busy: {
      opacity: 0.5,
    },
    plus_container: {
      width: normalize(32),
      height: normalize(32),
      backgroundColor: COLORS.buttonDisabled,
      borderRadius: normalize(4),
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: {
      fontSize: normalize(14),
      fontWeight: '500',
    },
  });

export default styles;
