/* global atob */ // Hermes has had atob since React Native 0.74.
import { googleSignInEndpoint } from '../endpoints';
import { postUser } from './postUser';

// POST /users/google-sign-in takes { token }, and the spec doesn't say which
// token it checks. The app tries the Firebase ID token, then the Google ID
// token, then Google's OAuth access token, moving on only when the server
// refuses one (400). A network error or a 5xx is not retried with the next.
//
// Resolves to the reply (postUser has stored its tokens); rejects with
// { status, data, message } like the other sign-in calls.
export const signInWithGoogle = async ({ firebaseIdToken, googleIdToken, googleAccessToken }) => {
  const tokens = [
    ['Firebase ID', firebaseIdToken],
    ['Google ID', googleIdToken],
    ['Google access', googleAccessToken],
  ].filter(([, token]) => token);
  let failure = new Error('No token to sign in with');
  for (const [kind, token] of tokens) {
    if (__DEV__) console.info(`google-sign-in: sending the ${kind} token`, claimsOf(token));
    try {
      // Silent: a refused token isn't an error worth a toast, and the login
      // screen shows its own message if every token is refused.
      const data = await postUser(googleSignInEndpoint.url, { token }, { silent: true });
      if (__DEV__) console.info(`google-sign-in: the server accepted the ${kind} token`);
      return data;
    } catch (error) {
      failure = error;
      if (__DEV__) {
        const reply = error?.response;
        console.info(`google-sign-in: the ${kind} token got`, reply?.status, reply?.data?.message ?? error?.message);
      }
      if (error?.response?.status !== 400) break;
    }
  }
  const data = failure?.response?.data;
  throw { status: failure?.response?.status, data, message: data?.message || failure?.message };
};

// Who issued a JWT and for whom, to tell from the dev log why a server
// refuses it. Never the token itself, nor who it belongs to.
const claimsOf = token => {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = part.padEnd(Math.ceil(part.length / 4) * 4, '=');
    const { iss, aud, azp } = JSON.parse(atob(padded));
    return { iss, aud, azp };
  } catch {
    return 'not a JWT';
  }
};
