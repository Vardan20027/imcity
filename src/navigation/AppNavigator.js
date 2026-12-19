import React, { useMemo } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeScreen from '../screens/app/home';
import ProfileNavigator from '../screens/app/profile';
import { HIDE_TAB_ROUTES } from '../screens/app/profile/routes';
import NotificationsScreen from '../screens/app/notifications';
import BusinessScreen from '../screens/app/business';
import EventDetailsScreen from '../screens/app/business/event';
import RegisterNavigator from '../screens/app/business/register';
import InfoNavigator from '../screens/app/business/info';
import ShareEmotionsScreen from '../screens/app/business/share';
import MapScreen from '../screens/app/map';
import ServicesNavigator from '../screens/app/services';
import FavoritesScreen from '../screens/app/favorites';
import TabHomeIcon from '../components/svgs/tabbar/home';
import TabServicesIcon from '../components/svgs/tabbar/services';
import TabCenterIcon from '../components/svgs/tabbar/center';
import TabHeartIcon from '../components/svgs/tabbar/heart';
import TabProfileIcon from '../components/svgs/tabbar/profile';
import { COLORS } from '../assets/rootStyles';
import { normalize } from '../assets/deviceInfo/normalize';
import { ROUT_NAMES } from '../constants/rout';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ACTIVE = '#000000';
const TAB_INACTIVE = '#8E8C8C';

const Placeholder = () => (
  <View style={{ flex: 1, backgroundColor: COLORS.white }} />
);

const TabBarButton = ({
  children,
  style,
  onPress,
  onLongPress,
  href,
  ...rest
}) => (
  <Pressable
    {...rest}
    onPress={onPress}
    onLongPress={onLongPress}
    android_ripple={{ color: 'transparent' }}
    style={({ pressed }) => [
      style,
      styles.tabButton,
      pressed && styles.tabButtonPressed,
    ]}
  >
    {children}
  </Pressable>
);

const tabIcon = (Icon, focused, size = 24, height) => (
  <View style={styles.tabIconSlot}>
    <Icon
      width={normalize(size)}
      height={normalize(height ?? size)}
      color={focused ? TAB_ACTIVE : TAB_INACTIVE}
    />
  </View>
);

const tabBarBase = bottomPad => ({
  height: normalize(56) + bottomPad,
  paddingTop: normalize(12),
  paddingBottom: bottomPad,
  paddingHorizontal: normalize(16),
  borderTopWidth: 1,
  borderTopColor: '#DFDDDD',
  backgroundColor: COLORS.white,
  elevation: 0,
  shadowOpacity: 0,
  shadowRadius: 0,
  overflow: 'visible',
});

const HIDDEN_TAB_BAR = { display: 'none' };

const Tabs = () => {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, normalize(12));
  const barStyle = useMemo(() => tabBarBase(bottomPad), [bottomPad]);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
        tabBarButton: TabBarButton,
        tabBarActiveBackgroundColor: 'transparent',
        tabBarInactiveBackgroundColor: 'transparent',
        animation: 'none',
        // A tab icon always opens that tab's own page. Without this, a tab
        // with its own stack (Services, Profile) reopened the last screen
        // left open there (Messages, a category list...).
        popToTopOnBlur: true,
        tabBarStyle: barStyle,
        tabBarItemStyle: {
          height: normalize(44),
          padding: 0,
          margin: 0,
          backgroundColor: 'transparent',
        },
        tabBarIconStyle: {
          width: normalize(44),
          height: normalize(44),
          marginTop: 0,
          marginBottom: 0,
        },
      }}
    >
      <Tab.Screen
        name={ROUT_NAMES.HOME}
        component={HomeScreen}
        options={{
          tabBarIcon: ({ focused }) => tabIcon(TabHomeIcon, focused, 24),
        }}
      />
      <Tab.Screen
        name="Services"
        component={ServicesNavigator}
        options={{
          tabBarIcon: ({ focused }) => tabIcon(TabServicesIcon, focused, 24),
        }}
      />
      <Tab.Screen
        name="Map"
        component={Placeholder}
        listeners={({ navigation }) => ({
          tabPress: event => {
            event.preventDefault();
            navigation.navigate(ROUT_NAMES.MAP);
          },
        })}
        options={{
          tabBarIcon: ({ focused }) => tabIcon(TabCenterIcon, focused, 44),
        }}
      />
      <Tab.Screen
        name={ROUT_NAMES.FAVORITES}
        component={FavoritesScreen}
        options={{
          tabBarIcon: ({ focused }) => tabIcon(TabHeartIcon, focused, 25, 21.875),
        }}
      />
      <Tab.Screen
        name={ROUT_NAMES.PROFILE}
        component={ProfileNavigator}
        options={({ route }) => {
          const focused = getFocusedRouteNameFromRoute(route) ?? 'ProfileHome';
          return {
            tabBarIcon: ({ focused: active }) => tabIcon(TabProfileIcon, active, 24),
            tabBarStyle: HIDE_TAB_ROUTES.has(focused) ? HIDDEN_TAB_BAR : barStyle,
          };
        }}
      />
    </Tab.Navigator>
  );
};

const AppNavigator = () => (
  <Stack.Navigator
    screenOptions={{
      headerShown: false,
      animation: 'slide_from_right',
      animationDuration: 280,
      gestureEnabled: true,
      fullScreenGestureEnabled: true,
      contentStyle: { backgroundColor: COLORS.white },
      statusBarStyle: 'dark',
      statusBarBackgroundColor: COLORS.white,
      navigationBarColor: COLORS.white,
    }}
  >
    <Stack.Screen name={ROUT_NAMES.TAB} component={Tabs} />
    <Stack.Screen
      name={ROUT_NAMES.NOTIFICATIONS}
      component={NotificationsScreen}
    />
    <Stack.Screen name={ROUT_NAMES.BUSINESS} component={BusinessScreen} />
    <Stack.Screen name={ROUT_NAMES.EVENT} component={EventDetailsScreen} />
    <Stack.Screen name={ROUT_NAMES.BUSINESS_REGISTER} component={RegisterNavigator} />
    <Stack.Screen name={ROUT_NAMES.BUSINESS_INFO} component={InfoNavigator} />
    <Stack.Screen name={ROUT_NAMES.SHARE_EMOTIONS} component={ShareEmotionsScreen} />
    <Stack.Screen name={ROUT_NAMES.MAP} component={MapScreen} />
    <Stack.Screen
      name={ROUT_NAMES.REACTORS}
      getComponent={() => require('../screens/app/reviews').ReactorsScreen}
    />
    <Stack.Screen
      name={ROUT_NAMES.PERSON}
      getComponent={() => require('../screens/app/profile/friend').default}
    />
    <Stack.Screen
      name={ROUT_NAMES.MEMORY_POST}
      getComponent={() => require('../screens/app/reviews').MemoryPostScreen}
    />
  </Stack.Navigator>
);

const styles = StyleSheet.create({
  tabButton: {
    overflow: 'visible',
    backgroundColor: 'transparent',
  },
  tabButtonPressed: {
    opacity: 0.55,
    backgroundColor: 'transparent',
  },
  tabIconSlot: {
    width: normalize(44),
    height: normalize(44),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
});

export default AppNavigator;
