import React, { useEffect, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import AuthNavigator from './AuthNavigator';
import AppNavigator from './AppNavigator';
import { getAuthToken, setAuthenticated, subscribeAuthenticated } from '../services/api/auth';
import { loadLanguage } from '../services/language';
import { loadSavedProfile } from '../screens/app/profile/data';
import { GateScreen, SessionSync, useMobileGate } from './SessionGate';

const Stack = createNativeStackNavigator();

const RootNavigator = () => {
  const [ready, setReady] = useState(false);
  const [authenticated, setIsAuthenticated] = useState(false);
  const mobile = useMobileGate();

  useEffect(() => {
    let active = true;

    // With a stored token, the saved profile is loaded before the app opens,
    // so current-user's reply always lands on top of it, never under it.
    const savedSession = getAuthToken().then(async token => {
      if (token) await loadSavedProfile();
      return token;
    });

    Promise.all([savedSession, loadLanguage()])
      .then(([token]) => {
        if (active && token) setAuthenticated(true);
      })
      .finally(() => {
        if (active) setReady(true);
      });

    const unsubscribe = subscribeAuthenticated(value => {
      if (active) setIsAuthenticated(value);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (!ready) return null;

  // The gate is a screen of this stack, not a replacement for it, so the
  // container still reports ready and the splash screen hides.
  let screen;
  if (mobile.gate) {
    screen = <Stack.Screen name="Gate">{() => <GateScreen {...mobile} />}</Stack.Screen>;
  } else if (authenticated) {
    screen = <Stack.Screen name="App" component={AppNavigator} />;
  } else {
    screen = <Stack.Screen name="Auth" component={AuthNavigator} />;
  }

  return (
    <>
      {authenticated ? <SessionSync /> : null}
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          animationDuration: 220,
          statusBarStyle: 'dark',
          statusBarBackgroundColor: '#FFFFFF',
          navigationBarColor: '#FFFFFF',
        }}
      >
        {screen}
      </Stack.Navigator>
    </>
  );
};

export default RootNavigator;
