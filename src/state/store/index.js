import { configureStore } from '@reduxjs/toolkit';
import {
  FLUSH,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
  REHYDRATE,
} from 'redux-persist/es/constants';
import HttpClient from '../../services/HttpClient';
import i18n from '../../locales/i18n';
import { subscribeAuthenticated } from '../../services/api/auth/session';
import { api } from '../api';
import data from '../data';
import sheet from '../sheet';
import loader from '../loader';

const store = configureStore({
  reducer: {
    data,
    sheet,
    loader,
    [api.reducerPath]: api.reducer,
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      thunk: {
        extraArgument: HttpClient,
      },
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }).concat(api.middleware),
});

// The cache can't see the language or the account: both travel in headers the
// HttpClient interceptor adds. Mounted screens refetch on their own; replies
// nobody shows are dropped.
const resetApi = () => store.dispatch(api.util.resetApiState());

// A new language: everything with translated names. Not the user, whose refetch
// would overwrite the profile fields only kept on the device.
const LOCALIZED = ['City', 'Emotion', 'Category', 'Place', 'Gallery', 'Event', 'EmotionCount'];
i18n.on('languageChanged', () => store.dispatch(api.util.invalidateTags(LOCALIZED)));

// The app starts signed out until RootNavigator finds a stored token.
let signedIn = false;
subscribeAuthenticated(value => {
  if (signedIn !== value) resetApi();
  signedIn = value;
});

export { store };
