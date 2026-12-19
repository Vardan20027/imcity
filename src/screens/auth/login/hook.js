import { useNavigation } from '@react-navigation/native';
import dispatch from '../../../utils/dispatch/dispatch';
import { userSignIn } from '../../../state/user/operations/userSignIn';
import { userSignUp } from '../../../state/user/operations/userSignUp';
import { clearAuthToken, clearRefreshToken, setAuthenticated } from '../../../services/api/auth';
import { mapCurrentUser, recordOf } from '../../../state/reads/shape';
import { api } from '../../../state/api';
import { replaceProfile } from '../../app/profile/data';
import { setRegistration } from '../draft';
import { signUpPayload } from './signUpPayload';
import { signInWithGoogle } from '../../../state/user/operations/googleSignIn';
import { signInToGoogle, signOutOfGoogle } from '../../../services/firebase/googleAccount';
import {
  emailError,
  filledErrors,
  passwordConfirmError,
  passwordError,
  personNameError,
} from '../../../utils/validate';

const emailVerified = response => {
  const value =
    response?.email_verified ??
    response?.user?.email_verified ??
    response?.data?.email_verified ??
    response?.data?.user?.email_verified;
  return value === true;
};

const verificationToken = response => {
  if (!response) return undefined;
  if (typeof response === 'string') return response;
  return (
    response.verification_token ||
    response.token ||
    response.data?.verification_token ||
    response.data?.token
  );
};

const textOf = value => {
  if (!value) return '';
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(' ');
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    return Object.values(value).map(textOf).filter(Boolean).join('\n');
  }
  return '';
};

const errorBody = error => error?.data || error?.response?.data || null;

const errorStatus = error => error?.status || error?.response?.status;

const errorText = error => {
  const body = errorBody(error);
  if (typeof body === 'string' && body) return body;
  if (body && typeof body === 'object') {
    return textOf(body.message) || textOf(body.errors?.email) || textOf(body.errors?.password);
  }
  const message = textOf(error?.message);
  if (/request failed with status code/i.test(message)) return '';
  return message;
};

const isEmailNotFound = error => {
  const status = errorStatus(error);
  const blob = errorText(error).toLowerCase();
  if (status === 404) return true;
  return /not found|does not exist|doesn't exist|cannot find|can't find|no account|no user|unknown user|unregistered|is not registered|isn't registered|չի գտնվել|գոյություն չունի/.test(
    blob,
  );
};

const mentionsEmail = text => /email|էլ\.?\s*հասցե|էլփոստ/.test(text);
const mentionsPassword = text => /password|գաղտնաբառ|credential/.test(text);

const isAmbiguousLogin = error => {
  const blob = errorText(error).toLowerCase();
  return mentionsEmail(blob) && mentionsPassword(blob);
};

const isEmailTaken = error =>
  /already|taken|exists|in use|օգտագործված|արդեն գրանց|արդեն օգտագործ/.test(errorText(error).toLowerCase());

const isWrongPassword = error => {
  if (isEmailNotFound(error) || isEmailTaken(error)) return false;
  const body = errorBody(error);
  const passwordMessage = textOf(body?.errors?.password).toLowerCase();
  if (passwordMessage && !mentionsEmail(passwordMessage)) return true;
  const blob = errorText(error).toLowerCase();
  return (
    isAmbiguousLogin(error) ||
    /incorrect password|wrong password|password is incorrect|գաղտնաբառը սխալ|կամ գաղտնաբառ/.test(blob)
  );
};

const GOOGLE_FAILED = 'Չհաջողվեց մուտք գործել Google-ով';

const clearSessionTokens = () =>
  Promise.all([clearAuthToken().catch(() => {}), clearRefreshToken().catch(() => {})]);

const openApp = (response, email) => {
  const patch = mapCurrentUser(response);
  replaceProfile({ ...patch, email: patch.email || email });
  setAuthenticated(true);
};

// After a Google sign-in (its tokens already stored): whether the account
// has no city on /users/current-user, i.e. never went through onboarding.
// Only an explicit empty `city` or `city_id` counts: the reply's shape is
// unseen, and a missing field must not send every returning user through
// onboarding. If current-user can't be read, the app opens as before.
const hasField = (record, key) => Object.prototype.hasOwnProperty.call(record, key);
export const lacksCity = user => {
  if (!user || typeof user !== 'object') return false;
  const said = hasField(user, 'city') || hasField(user, 'city_id');
  if (!said && __DEV__) console.log('google-sign-in: current-user has no city field');
  return said && user.city == null && user.city_id == null;
};

const newGoogleAccount = async () => {
  const request = dispatch(api.endpoints.getCurrentUser.initiate(undefined, { forceRefetch: true }));
  try {
    return lacksCity(recordOf(await request.unwrap()));
  } catch {
    return false;
  } finally {
    request.unsubscribe();
  }
};

function useContainer() {
  const navigation = useNavigation();

  const registerUnknownEmail = async ({ email, password, passwordConfirm, firstName, lastName }) => {
    const errors = filledErrors({
      email: emailError(email),
      password: passwordError(password),
      passwordConfirm: passwordConfirmError(password, passwordConfirm),
      firstName: personNameError(firstName, 'first'),
      lastName: personNameError(lastName, 'last'),
    });
    if (errors) return { errors };
    const first_name = firstName.trim().replace(/\s+/g, ' ');
    const last_name = lastName.trim().replace(/\s+/g, ' ');
    setRegistration({
      email,
      password,
      name: `${first_name} ${last_name}`,
      city: null,
      emotions: [],
      username: '',
      birthday: '',
      gender: '',
    });
    // An email account: leave any Google/Firebase user behind, since Settings
    // reads it as "this session came from Google" (useGoogleSession).
    await signOutOfGoogle();
    const response = await dispatch(
      userSignUp(signUpPayload({ email, password, firstName: first_name, lastName: last_name })),
    ).unwrap();
    if (emailVerified(response)) {
      openApp(response, email);
      return { ok: true };
    }
    await clearSessionTokens();
    navigation.navigate('Verification', { token: verificationToken(response) });
    return { ok: true };
  };

  const handleLoginAction = async ({ email, password }) => {
    const trimmedEmail = email.trim();
    const errors = filledErrors({
      email: emailError(trimmedEmail),
      password: passwordError(password),
    });
    if (errors) return { errors };

    try {
      // As for sign-up: an email session must not look like a Google one.
      await signOutOfGoogle();
      const response = await dispatch(
        userSignIn({ email: trimmedEmail, password }),
      ).unwrap();
      if (emailVerified(response)) {
        openApp(response, trimmedEmail);
        return { ok: true };
      }
      setRegistration({ email: trimmedEmail, password });
      await clearSessionTokens();
      navigation.navigate('Verification', { token: verificationToken(response) });
      return { ok: true };
    } catch (error) {
      if (isEmailTaken(error)) {
        return { field: 'email', message: 'Էլ. հասցեն արդեն օգտագործված է' };
      }
      if (isEmailNotFound(error)) {
        return {
          notFound: true,
          field: 'email',
          message: 'Այս էլ. հասցեն դեռ գրանցված չէ',
        };
      }
      if (isWrongPassword(error)) {
        return { field: 'password', message: 'Սխալ էլ. հասցե կամ գաղտնաբառ' };
      }
      const message = errorText(error);
      const emailMessage = textOf(error?.response?.data?.errors?.email);
      if (emailMessage) {
        return { field: 'email', message: emailMessage };
      }
      return { field: 'password', message: message || 'Չհաջողվեց մուտք գործել' };
    }
  };

  const handleSignUp = ({ email, password, passwordConfirm, firstName, lastName }) =>
    registerUnknownEmail({
      email: email.trim(),
      password,
      passwordConfirm,
      firstName,
      lastName,
    }).catch(signUpError => {
      if (isEmailTaken(signUpError)) {
        return { field: 'email', message: 'Էլ. հասցեն արդեն օգտագործված է' };
      }
      return {
        field: 'email',
        message: errorText(signUpError) || 'Չհաջողվեց գրանցվել այս էլ. հասցեով',
      };
    });

  // Google account (via Firebase) → /users/firebase-sign-in → the app's session.
  // Resolves to { ok }, { cancelled } when the sheet was closed, or { message }.
  const handleGoogleSignIn = async () => {
    let account;
    try {
      account = await signInToGoogle();
    } catch (error) {
      if (__DEV__) console.warn('Google sign-in failed:', error?.code || error?.message);
      return { message: GOOGLE_FAILED };
    }
    if (!account) return { cancelled: true };
    try {
      const response = await signInWithGoogle(account);
      if (!response?.access_token) throw new Error('The reply has no session');
      if (await newGoogleAccount()) {
        // A new Google account: the same onboarding as an email sign-up
        // (city, emotions, personal information, Add friends), whose last
        // step opens the app.
        const patch = mapCurrentUser(response);
        const email = patch.email || account.email || '';
        setRegistration({
          email,
          password: '',
          name: patch.name || account.name || '',
          city: null,
          emotions: [],
          username: '',
          birthday: '',
          gender: '',
        });
        replaceProfile({ ...patch, email });
        navigation.navigate('ChooseCity');
        return { ok: true };
      }
      openApp(response, account.email);
      return { ok: true };
    } catch (error) {
      await signOutOfGoogle();
      // 400 or 401 means the token was refused (INVALID_FIREBASE_TOKEN):
      // nothing the user can act on, so the generic message shows.
      const message = [400, 401].includes(errorStatus(error)) ? '' : errorText(error);
      return { message: message || GOOGLE_FAILED };
    }
  };

  return { handleLoginAction, handleSignUp, handleGoogleSignIn };
}

export { useContainer };
