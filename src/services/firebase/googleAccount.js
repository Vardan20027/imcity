import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithCredential,
  signOut,
} from '@react-native-firebase/auth';
import { subscribeAuthenticated } from '../api/auth/session';
import { googleClientIds } from './config';

// Google sign-in, in one place: Google's own sheet gives a Google ID token,
// and Firebase turns it into a Firebase ID token for the same account. The
// backend's /users/firebase-sign-in takes the Firebase one (see googleSignIn.js).
//
// Firebase is the native SDK (@react-native-firebase), configured from
// GoogleService-Info.plist (iOS, read in AppDelegate) and google-services.json
// (Android, read by the google-services Gradle plugin). The app's session is
// the backend's token: Firebase only turns the Google account into an ID
// token, and signs out again with the app (see the end of this file).

let configured = false;
const configureGoogle = () => {
  if (configured) return;
  GoogleSignin.configure(googleClientIds);
  configured = true;
};

// Firebase's ID token for the Google account (what /users/firebase-sign-in
// takes), or null if Firebase can't be reached or refuses it.
const firebaseIdTokenFor = async googleIdToken => {
  try {
    const credential = GoogleAuthProvider.credential(googleIdToken);
    const { user } = await signInWithCredential(getAuth(), credential);
    return await user.getIdToken();
  } catch (error) {
    if (__DEV__) console.warn('google-sign-in: Firebase refused the Google account:', error?.code || error?.message);
    return null;
  }
};

// Opens Google's account sheet. Resolves to null when the user closes it,
// otherwise to { firebaseIdToken, email, name } (firebaseIdToken is null if
// Firebase refused the account). Throws when Google itself fails (no Play
// services, misconfigured client).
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
    firebaseIdToken: await firebaseIdTokenFor(idToken),
    email: user.email,
    name: user.name,
  };
};

// Leaves Google and Firebase, so the next Google sign-in asks for an account.
export const signOutOfGoogle = async () => {
  await Promise.all([
    GoogleSignin.signOut().catch(() => {}),
    getAuth().currentUser ? signOut(getAuth()).catch(() => {}) : null,
  ]);
};

// Signing out of the app (or the session expiring) signs out of Google too.
let signedIn = false;
subscribeAuthenticated(value => {
  if (signedIn && !value) signOutOfGoogle();
  signedIn = value;
});
