import { Platform } from 'react-native';

// Firebase project imcity-33b0a, copied from GoogleService-Info.plist (iOS) and
// google-services.json (Android). These identify the app to Firebase; they are
// not secrets, and the files themselves aren't added to the native projects.
const project = {
  projectId: 'imcity-33b0a',
  authDomain: 'imcity-33b0a.firebaseapp.com',
  storageBucket: 'imcity-33b0a.firebasestorage.app',
  messagingSenderId: '760952293710',
};

export const firebaseConfig = Platform.select({
  ios: {
    ...project,
    apiKey: 'AIzaSyAlJ8HVqbUcSFWfTcyyw4aDqYmFqiyvPGY',
    appId: '1:760952293710:ios:d51c1eb1c71a543d19b61f',
  },
  default: {
    ...project,
    apiKey: 'AIzaSyD28ZL3FVkQm52alkDuzVPLyQG1Vie8HlQ',
    appId: '1:760952293710:android:57a1ea68c8eb9cd619b61f',
  },
});

// The project's OAuth clients. The web client (client_type 3) is the audience
// of the Google ID token on both platforms, which is what Firebase accepts; iOS
// opens Google's sheet with its own client. Android finds its client by the
// package name and the signing key's SHA-1, registered in Firebase (debug key only).
export const googleClientIds = {
  webClientId: '760952293710-dodr6726u0gt83o7b4e261k5kdd0l1k3.apps.googleusercontent.com',
  iosClientId: '760952293710-9ies71ado14b4drf8gn0b6ff5v8dj2vn.apps.googleusercontent.com',
};
