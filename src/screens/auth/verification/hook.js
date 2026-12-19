import { useNavigation } from '@react-navigation/native';
import dispatch from '../../../utils/dispatch/dispatch';
import { verifyCode } from '../../../state/user/operations/verifyCode';
import { resendCode } from '../../../state/user/operations/resendCode';

function useContainer() {
  const navigation = useNavigation();

  const handleVerifyAction = async ({ token, code }) => {
    try {
      await dispatch(verifyCode({ code, token })).unwrap();

      navigation.navigate('ChooseCity');
      return true;
    } catch (error) {
      if (__DEV__) console.log('verify code:', error?.status, error?.message || '');
      return false;
    }
  };

  const handleResendAction = async ({ token }) => {
    try {
      await dispatch(resendCode({ token })).unwrap();
      return true;
    } catch (error) {
      if (__DEV__) console.log('resend code:', error?.status, error?.message || '');
      return false;
    }
  };

  return { handleVerifyAction, handleResendAction };
}

export { useContainer };
