import { firebaseSignInEndpoint } from '../endpoints';
import { postUser } from './postUser';

// POST /users/firebase-sign-in { idToken }: the Firebase ID token of the
// Google account. The server checks it with Firebase and answers with the
// app's usual session. Probed signed out: no idToken gets 400
// MISSING_ID_TOKEN, a bad one 401 INVALID_FIREBASE_TOKEN, and any other
// field is refused.
//
// Resolves to the reply (postUser has stored its tokens); rejects with
// { status, data, message } like the other sign-in calls.
export const signInWithGoogle = async ({ firebaseIdToken }) => {
  if (!firebaseIdToken) {
    throw { status: undefined, data: null, message: 'Firebase gave no ID token' };
  }
  try {
    // Silent: the login screen shows its own message under the button.
    return await postUser(firebaseSignInEndpoint.url, { idToken: firebaseIdToken }, { silent: true });
  } catch (error) {
    const reply = error?.response;
    if (__DEV__) console.info('firebase-sign-in:', reply?.status, reply?.data?.code ?? error?.message);
    throw { status: reply?.status, data: reply?.data, message: reply?.data?.message || error?.message };
  }
};
