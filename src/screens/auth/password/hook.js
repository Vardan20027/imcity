import { useNavigation } from '@react-navigation/native';
import { postUser } from '../../../state/user/operations/postUser';
import {
  forgotPasswordEndpoint,
  resetPasswordEndpoint,
  verifyResetCodeEndpoint,
} from '../../../state/user/endpoints';
import { normalizeError } from '../../../state/api/errors';

// The forgot-password flow: send a code to the email, check the code
// (POST /users/verify-forgot-password-code), then set the new password.
// Each step resolves to { ok, data } or { ok: false, error } with the
// normalized error, which the screen shows under its button. Nothing here
// is logged: these bodies carry codes, tokens and passwords.
const send = async (url, body) => {
  try {
    return { ok: true, data: await postUser(url, body) };
  } catch (error) {
    return { ok: false, error: normalizeError(error) };
  }
};

// A reply may carry a token for the next step; the name isn't documented.
export const tokenOf = data => data?.verification_token || data?.reset_token || data?.token || null;

function useContainer() {
  const navigation = useNavigation();

  const handleForgotAction = async ({ email }) => {
    const result = await send(forgotPasswordEndpoint.url, { email });
    if (result.ok) navigation.navigate('ResetPassword', { email, token: tokenOf(result.data) });
    return result;
  };

  // The server refuses any field it doesn't declare (probed signed out,
  // 2026-12-14): the check takes exactly { code, token }, and the reset
  // exactly { password, token }. The token comes from the forgot reply, or
  // from the check's reply when it sends a new one.
  const handleVerifyResetCode = ({ token, code }) =>
    send(verifyResetCodeEndpoint.url, { code, token });

  const handleResetAction = async ({ token, password }) => {
    const result = await send(resetPasswordEndpoint.url, { password, token });
    if (result.ok) navigation.navigate('Login');
    return result;
  };

  return { handleForgotAction, handleVerifyResetCode, handleResetAction };
}

export { useContainer };
