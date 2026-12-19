// Firebase project imcity-33b0a. The native SDK reads its settings from
// ios/imcity/GoogleService-Info.plist and android/app/google-services.json.
//
// The project's OAuth clients, as in those two files. The web client
// (client_type 3) is the audience of the Google ID token on both platforms,
// which is what Firebase accepts; iOS opens Google's sheet with its own client
// (CLIENT_ID in the plist). Android finds its client by the package name and
// the signing key's SHA-1, registered in Firebase (debug key only).
export const googleClientIds = {
  webClientId: '760952293710-dodr6726u0gt83o7b4e261k5kdd0l1k3.apps.googleusercontent.com',
  iosClientId: '760952293710-9ies71ado14b4drf8gn0b6ff5v8dj2vn.apps.googleusercontent.com',
};
