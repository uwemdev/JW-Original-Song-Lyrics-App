import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Platform, LogBox, ActivityIndicator, Text, AppState, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './src/lib/supabase';

import { NavigationContainer, DarkTheme, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, LayoutGrid, Home, Heart, Settings } from 'lucide-react-native';

import HomeScreen from './src/screens/HomeScreen';
import CategoryScreen from './src/screens/CategoryScreen';
import CategoriesScreen from './src/screens/CategoriesScreen';
import SongScreen from './src/screens/SongScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import FavoritesScreen from './src/screens/FavoritesScreen';
import SearchScreen from './src/screens/SearchScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ThemeScreen from './src/screens/settings/ThemeScreen';
import FontSizeScreen from './src/screens/settings/FontSizeScreen';
import StorageScreen from './src/screens/settings/StorageScreen';
import ListeningSummaryScreen from './src/screens/settings/ListeningSummaryScreen';
import AboutScreen from './src/screens/settings/AboutScreen';
import FeedbackScreen from './src/screens/settings/FeedbackScreen';
import PrivacyScreen from './src/screens/settings/PrivacyScreen';
import LyricQuizScreen from './src/screens/LyricQuizScreen';
import CommunityScreen from './src/screens/CommunityScreen';
import AppUpdateChecker from './src/components/AppUpdateChecker';
import { initMobileAds } from './src/lib/adMob';
import { requestNotificationPermissions, scheduleDailySongReminder, scheduleSundayMeetingReminder, scheduleInactivityReminders } from './src/lib/notificationScheduler';
import * as Notifications from 'expo-notifications';
let QuickActions = null;
try {
  QuickActions = require('expo-quick-actions');
} catch (_) {}
import { SettingsProvider, useSettings } from './src/context/SettingsContext';
import { AudioProvider } from './src/context/AudioContext';
import { PlaylistProvider } from './src/context/PlaylistContext';
import PlaylistScreen from './src/screens/PlaylistScreen';
import MiniPlayer from './src/components/MiniPlayer';
import { getTabBarHeight } from './src/lib/bottomDock';

const Tab = createBottomTabNavigator();
const HomeStackNav = createNativeStackNavigator();
const CategoriesStackNav = createNativeStackNavigator();
const FavoritesStackNav = createNativeStackNavigator();
const SearchStackNav = createNativeStackNavigator();
const SettingsStackNav = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();
export const navigationRef = createNavigationContainerRef();

LogBox.ignoreLogs([
  'setLayoutAnimationEnabledExperimental',
  'Failed to activate lock screen controls',
  'Failed to start the expo-audio playback service',
  'expo-audio config plugin',
]);

// Prevent Android from aggressively splitting words mid-syllable across line wraps
if (Platform.OS === 'android') {
  if (Text.defaultProps == null) {
    Text.defaultProps = {};
  }
  Text.defaultProps.textBreakStrategy = 'simple';
  Text.defaultProps.android_hyphenationFrequency = 'none';
}

// ─── Theme is now dynamic ─────────────────────────────────────────

// ─── Stack configs ───────────────────────────────────────────────
const getStackScreenOptions = (colors) => ({
  headerStyle: { backgroundColor: colors.bg },
  headerTransparent: true,
  headerBlurEffect: 'dark',
  headerTintColor: colors.textWhite,
  headerTitleStyle: { fontWeight: '800', fontSize: 22 },
  headerShadowVisible: false,
});

function HomeStackScreen() {
  const { colors } = useSettings();
  return (
    <HomeStackNav.Navigator screenOptions={getStackScreenOptions(colors)}>
      <HomeStackNav.Screen
        name="HomeMain"
        component={HomeScreen}
        options={{ headerShown: false }}
      />
      <HomeStackNav.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ headerShown: false }}
      />
      <HomeStackNav.Screen
        name="Category"
        component={CategoryScreen}
        options={{ headerShown: false }}
      />
      <HomeStackNav.Screen
        name="Playlist"
        component={PlaylistScreen}
        options={{ headerShown: false }}
      />
      <HomeStackNav.Screen
        name="Song"
        component={SongScreen}
        options={{ headerShown: false }}
      />
      <HomeStackNav.Screen
        name="Community"
        component={CommunityScreen}
        options={{ headerShown: false }}
      />
    </HomeStackNav.Navigator>
  );
}

function CategoriesStackScreen() {
  const { colors } = useSettings();
  return (
    <CategoriesStackNav.Navigator screenOptions={getStackScreenOptions(colors)}>
      <CategoriesStackNav.Screen
        name="CategoriesMain"
        component={CategoriesScreen}
        options={{ headerShown: false }}
      />
      <CategoriesStackNav.Screen
        name="Category"
        component={CategoryScreen}
        options={{ headerShown: false }}
      />
      <CategoriesStackNav.Screen
        name="Song"
        component={SongScreen}
        options={{ headerShown: false }}
      />
    </CategoriesStackNav.Navigator>
  );
}

function FavoritesStackScreen() {
  const { colors } = useSettings();
  return (
    <FavoritesStackNav.Navigator screenOptions={getStackScreenOptions(colors)}>
      <FavoritesStackNav.Screen
        name="FavoritesMain"
        component={FavoritesScreen}
        options={{ headerShown: false }}
      />
      <FavoritesStackNav.Screen
        name="Category"
        component={CategoryScreen}
        options={{ headerShown: false }}
      />
      <FavoritesStackNav.Screen
        name="Playlist"
        component={PlaylistScreen}
        options={{ headerShown: false }}
      />
      <FavoritesStackNav.Screen
        name="Song"
        component={SongScreen}
        options={{ headerShown: false }}
      />
    </FavoritesStackNav.Navigator>
  );
}

function SearchStackScreen() {
  const { colors } = useSettings();
  return (
    <SearchStackNav.Navigator screenOptions={getStackScreenOptions(colors)}>
      <SearchStackNav.Screen
        name="SearchMain"
        component={SearchScreen}
        options={{ headerShown: false }}
      />
      <SearchStackNav.Screen
        name="Category"
        component={CategoryScreen}
        options={{ headerShown: false }}
      />
      <SearchStackNav.Screen
        name="Song"
        component={SongScreen}
        options={{ headerShown: false }}
      />
    </SearchStackNav.Navigator>
  );
}

function SettingsStackScreen() {
  const { colors } = useSettings();
  return (
    <SettingsStackNav.Navigator screenOptions={getStackScreenOptions(colors)}>
      <SettingsStackNav.Screen
        name="SettingsMain"
        component={SettingsScreen}
        options={{ headerShown: false }}
      />
      <SettingsStackNav.Screen
        name="ThemeSettings"
        component={ThemeScreen}
        options={{ headerShown: false }}
      />
      <SettingsStackNav.Screen
        name="FontSizeSettings"
        component={FontSizeScreen}
        options={{ headerShown: false }}
      />
      <SettingsStackNav.Screen
        name="StorageSettings"
        component={StorageScreen}
        options={{ headerShown: false }}
      />
      <SettingsStackNav.Screen
        name="ListeningSummary"
        component={ListeningSummaryScreen}
        options={{ headerShown: false }}
      />
      <SettingsStackNav.Screen
        name="AboutApp"
        component={AboutScreen}
        options={{ headerShown: false }}
      />
      <SettingsStackNav.Screen
        name="PrivacyScreen"
        component={PrivacyScreen}
        options={{ headerShown: false }}
      />
      <SettingsStackNav.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ headerShown: false }}
      />
      <SettingsStackNav.Screen
        name="Community"
        component={CommunityScreen}
        options={{ headerShown: false }}
      />
    </SettingsStackNav.Navigator>
  );
}

// ─── Main Tabs ───────────────────────────────────────────────────
function MainTabs() {
  const { colors, isDark, hasUnreadFeedback } = useSettings();
  const insets = useSafeAreaInsets();
  const ACTIVE_COLOR = isDark ? colors.purpleAccent : colors.purple;
  const INACTIVE_COLOR = colors.textMuted;
  const tabBg = isDark ? 'rgba(12, 10, 24, 0.97)' : 'rgba(255, 255, 255, 0.97)';

  const tabHeight = getTabBarHeight(Platform.OS, insets.bottom);
  const paddingBottom = (Platform.OS === 'ios' ? 28 : 12) + insets.bottom;

  return (
    <View style={{ flex: 1 }}>
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: tabBg,
          borderTopWidth: 1,
          borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
          elevation: 0,
          position: 'absolute',
          height: tabHeight,
          paddingBottom: paddingBottom,
          paddingTop: 8,
        },
        tabBarActiveTintColor: ACTIVE_COLOR,
        tabBarInactiveTintColor: INACTIVE_COLOR,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarItemStyle: {
          paddingHorizontal: 2,
        },
        tabBarIcon: ({ color, focused }) => {
          let IconComponent;
          if (route.name === 'Search') IconComponent = Search;
          else if (route.name === 'Categories') IconComponent = LayoutGrid;
          else if (route.name === 'Home') IconComponent = Home;
          else if (route.name === 'Favorites') IconComponent = Heart;
          else if (route.name === 'Settings') IconComponent = Settings;

          return (
            <View
              style={[
                styles.tabIconPill,
                focused && { backgroundColor: isDark ? 'rgba(167,139,250,0.18)' : 'rgba(109,40,217,0.12)' },
              ]}
            >
              <IconComponent color={color} size={21} strokeWidth={focused ? 2.5 : 2} />
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="Search" component={SearchStackScreen} options={{ tabBarShowLabel: true, tabBarLabel: 'Search' }} />
      <Tab.Screen name="Categories" component={CategoriesStackScreen} options={{ tabBarShowLabel: true, tabBarLabel: 'Categories' }} />
      <Tab.Screen name="Home" component={HomeStackScreen} options={{ tabBarLabel: 'Home' }} />
      <Tab.Screen name="Favorites" component={FavoritesStackScreen} options={{ tabBarShowLabel: true, tabBarLabel: 'Favorites' }} />
      <Tab.Screen 
        name="Settings" 
        component={SettingsStackScreen} 
        options={{ 
          tabBarShowLabel: true, 
          tabBarLabel: 'Settings',
          tabBarBadge: hasUnreadFeedback ? '!' : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.danger, color: '#FFF', fontSize: 10, minWidth: 14, height: 14, lineHeight: 14 }
        }} 
      />
    </Tab.Navigator>
    <MiniPlayer />
    </View>
  );
}

// ─── Root ────────────────────────────────────────────────────────
function MainNavigation() {
  const { isDark, colors, loaded } = useSettings();
  const [initialRoute, setInitialRoute] = React.useState(null);

  // Register and handle app-icon Quick Actions (long-press app icon)
  React.useEffect(() => {
    if (!QuickActions || typeof QuickActions.setItems !== 'function') return;

    try {
      QuickActions.setItems([
        {
          id: 'search',
          title: 'Search Songs',
          subtitle: 'Find lyrics & audio',
          icon: Platform.OS === 'ios' ? 'symbol:magnifyingglass' : 'search',
        },
        {
          id: 'favorites',
          title: 'Favorites',
          subtitle: 'Your saved songs',
          icon: Platform.OS === 'ios' ? 'symbol:heart.fill' : 'favorite',
        },
        {
          id: 'quiz',
          title: 'Family Quiz',
          subtitle: 'Finish the Lyric',
          icon: Platform.OS === 'ios' ? 'symbol:play.circle.fill' : 'play',
        },
        {
          id: 'summary',
          title: 'Listening Stats',
          subtitle: 'Streaks & top songs',
          icon: Platform.OS === 'ios' ? 'symbol:chart.bar.fill' : 'time',
        },
      ]);
    } catch (_) {}

    const handleAction = (action) => {
      if (!action?.id || !navigationRef.current) return;
      try {
        if (action.id === 'search') {
          navigationRef.current.navigate('MainApp', { screen: 'Search' });
        } else if (action.id === 'favorites') {
          navigationRef.current.navigate('MainApp', { screen: 'Favorites' });
        } else if (action.id === 'quiz') {
          navigationRef.current.navigate('LyricQuiz', { mode: 'all' });
        } else if (action.id === 'summary') {
          navigationRef.current.navigate('MainApp', {
            screen: 'Settings',
            params: { screen: 'ListeningSummary' },
          });
        }
      } catch (_) {}
    };

    if (QuickActions.initial) {
      setTimeout(() => handleAction(QuickActions.initial), 600);
    }

    const sub = QuickActions.addListener ? QuickActions.addListener(handleAction) : null;
    return () => {
      try {
        sub?.remove?.();
      } catch (_) {}
    };
  }, []);

  // On mount: determine if onboarding was already completed
  React.useEffect(() => {
    if (!loaded) return;
    AsyncStorage.getItem('@onboarding_complete')
      .then((val) => {
        setInitialRoute(val === 'true' ? 'MainApp' : 'Onboarding');
      })
      .catch(() => {
        setInitialRoute('Onboarding');
      });
    initMobileAds();

    // Ensure notifications are enabled by default on initial launch
    requestNotificationPermissions()
      .then((granted) => {
        if (granted) {
          scheduleDailySongReminder(true);
          scheduleSundayMeetingReminder(true);
          scheduleInactivityReminders(true);
        }
      })
      .catch(() => {});

    // Refresh inactivity timer whenever app is brought to foreground
    const appStateSub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        scheduleInactivityReminders(true);
      }
    });

    const handleNotificationNavigation = async (response) => {
      if (!navigationRef.isReady()) return;
      const data = response?.notification?.request?.content?.data;

      // Direct navigation to Support / Feedback Chat screen
      if (data?.screen === 'FeedbackScreen' || data?.type === 'support_reply') {
        navigationRef.navigate('FeedbackScreen');
        return;
      }

      // Direct navigation to Community Hub
      if (data?.screen === 'Community' || data?.type === 'community_message') {
        navigationRef.navigate('Home', { screen: 'Community', params: { initialTab: data?.initialTab || 'lounge' } });
        return;
      }

      if (data?.song_id) {
        try {
          const { data: songData } = await supabase
            .from('songs')
            .select('*, categories(name)')
            .eq('id', data.song_id)
            .single();

          if (songData) {
            navigationRef.navigate('Song', { song: songData });
            return;
          }
        } catch (err) {
          console.warn('[DeepLink] Failed to load song for notification:', err);
        }
      }

      if (data?.link_url) {
        Linking.openURL(data.link_url).catch(() => {});
        return;
      }

      navigationRef.navigate('Notifications');
    };

    const notifResponseSub = Notifications.addNotificationResponseReceivedListener(handleNotificationNavigation);

    // Handle cold-start launch from push notification tap
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        handleNotificationNavigation(response);
      }
    }).catch(() => {});

    return () => {
      appStateSub.remove();
      notifResponseSub.remove();
    };
  }, [loaded]);

  const MyTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.bg,
      card: colors.bg,
      text: colors.textWhite,
      border: 'transparent',
      primary: colors.purpleAccent,
    },
  };

  // Don't render the navigation tree until both settings and initialRoute are ready
  if (!loaded || !initialRoute) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.purpleAccent} />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} theme={MyTheme}>
      <RootStack.Navigator screenOptions={{ headerShown: false }} initialRouteName={initialRoute}>
        <RootStack.Screen name="Onboarding" component={OnboardingScreen} />
        <RootStack.Screen name="MainApp" component={MainTabs} />
        <RootStack.Screen name="Song" component={SongScreen} options={{ animation: 'slide_from_bottom' }} />
        <RootStack.Screen name="Playlist" component={PlaylistScreen} options={{ headerShown: false }} />
        <RootStack.Screen name="FeedbackScreen" component={FeedbackScreen} />
        <RootStack.Screen name="LyricQuiz" component={LyricQuizScreen} />
        <RootStack.Screen name="Notifications" component={NotificationsScreen} options={{ headerShown: false }} />
      </RootStack.Navigator>
      <AppUpdateChecker />
    </NavigationContainer>
  );
}

class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // You can also log the error to an error reporting service here
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, backgroundColor: 'red', justifyContent: 'center', padding: 20 }}>
          <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold' }}>FATAL ERROR</Text>
          <Text style={{ color: 'white', marginTop: 10 }}>{this.state.error?.message}</Text>
          <Text style={{ color: 'white', marginTop: 10, fontSize: 10 }}>{this.state.error?.stack}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <GlobalErrorBoundary>
      <SafeAreaProvider>
        <SettingsProvider>
          <PlaylistProvider>
          <AudioProvider>
            <MainNavigation />
          </AudioProvider>
        </PlaylistProvider>
        </SettingsProvider>
      </SafeAreaProvider>
    </GlobalErrorBoundary>
  );
}

// ─── Styles ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  tabIconPill: {
    width: 48,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
