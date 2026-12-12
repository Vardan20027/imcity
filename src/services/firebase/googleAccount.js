import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  inMemoryPersistence,
  initializeAuth,
  signInWithCredential,
  signOut,
} from 'firebase/auth';
import { subscribeAuthenticated } from '../api/auth/session';
import { firebaseConfig, googleClientIds } from './config';

// Google sign-in, in one place: Google's own sheet gives a Google ID token,
// and Firebase turns it into a Firebase ID token for the same account. The
// backend's /users/google-sign-in gets one of them (see googleSignIn.js).

let auth;
const firebaseAuth = () => {
  if (!auth) {
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    // The app's session is the backend's token. Firebase only turns the Google
    // account into an ID token, so nothing of it is kept between launches.
    auth = initializeAuth(app, { persistence: inMemoryPersistence });
  }
  return auth;
};

let configured = false;
const configureGoogle = () => {
  if (configured) return;
  GoogleSignin.configure(googleClientIds);
  configured = true;
};

// Firebase's ID token for the Google account, or null if Firebase can't be
// reached or refuses it: the Google token is still worth sending then.
const firebaseIdTokenFor = async googleIdToken => {
  try {
    const credential = GoogleAuthProvider.credential(googleIdToken);
    const { user } = await signInWithCredential(firebaseAuth(), credential);
    return await user.getIdToken();
  } catch (error) {
    if (__DEV__) console.warn('google-sign-in: Firebase refused the Google account:', error?.code || error?.message);
    return null;
  }
};

// Google's OAuth access token for the account, or null if Google won't give one.
const googleAccessTokenNow = async () => {
  try {
    const { accessToken } = await GoogleSignin.getTokens();
    return accessToken || null;
  } catch (error) {
    if (__DEV__) console.warn('google-sign-in: no Google access token:', error?.code || error?.message);
    return null;
  }
};

// Opens Google's account sheet. Resolves to null when the user closes it,
// otherwise to { googleIdToken, googleAccessToken, firebaseIdToken, email, name }. Throws when
// Google itself fails (no Play services, misconfigured client).
export const signInToGoogle = async () => {
  configureGoogle();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  let response;
  try {
    response = await GoogleSignin.signIn();
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw error;
  }
  if (!isSuccessResponse(response)) return null;
  const { idToken, user } = response.data;
  if (!idToken) throw new Error('Google returned no ID token');
  return {
    googleIdToken: idToken,
    googleAccessToken: await googleAccessTokenNow(),
    firebaseIdToken: await firebaseIdTokenFor(idToken),
    email: user.email,
    name: user.name,
  };
};

// Leaves Google and Firebase, so the next Google sign-in asks for an account.
export const signOutOfGoogle = async () => {
  await Promise.all([
    GoogleSignin.signOut().catch(() => {}),
    auth ? signOut(auth).catch(() => {}) : null,
  ]);
};

// Signing out of the app (or the session expiring) signs out of Google too.
let signedIn = false;
subscribeAuthenticated(value => {
  if (signedIn && !value) signOutOfGoogle();
  signedIn = value;
});
