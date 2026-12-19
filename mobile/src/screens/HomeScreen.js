import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Dimensions,
  RefreshControl,
  ScrollView,
  Animated,
  Platform,
  StatusBar,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Network from 'expo-network';
import { supabase } from '../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getCachedSongs,
  getCachedCategories,
  setCachedSongs,
  setCachedCategories,
} from '../lib/catalogCache';
import { getRecentlyPlayed, clearRecentlyPlayed } from '../lib/listeningStats';
import {
  Search,
  ChevronRight,
  Heart,
  Play,
  Clock,
  Music,
  Disc3,
  Bell,
  Shuffle,
  X,
  Megaphone,
  WifiOff,
  RefreshCw,
  AlertCircle,
  Sparkles,
  MessageSquare,
  Users,
} from 'lucide-react-native';
import { useSettings } from '../context/SettingsContext';
import NativeAdCard from '../components/NativeAdCard';
import SongOfTheDayCard from '../components/SongOfTheDayCard';
import { getDailySong } from '../lib/dailySong';
import MoodPills from '../components/MoodPills';
import ActiveMoodBanner from '../components/ActiveMoodBanner';
import FamilyQuizBanner from '../components/FamilyQuizBanner';
import CommunityBanner from '../components/CommunityBanner';
import WhatsAppStatusCardModal from '../components/WhatsAppStatusCardModal';
import RatingModal, { shouldShowRatingPrompt } from '../components/RatingModal';
import { filterSongsByMood, getMoodById } from '../lib/moodCategories';
import { triggerFirstLaunchOfflineNotification } from '../lib/notificationScheduler';

const { width } = Dimensions.get('window');

// ─── Layout constants ────────────────────────────────────────────
const CARD_GAP = 8;
const GRID_PAD = 16;
const GRID_CARD_W = (width - GRID_PAD * 2 - CARD_GAP) / 2;
const SCROLL_CARD_W = 86;

// ─── Category gradient colours for fallback ──────────────────────
const CAT_GRADIENTS = [
  ['#8B5CF6', '#D946EF'],
  ['#3B82F6', '#06B6D4'],
  ['#F59E0B', '#EF4444'],
  ['#10B981', '#3B82F6'],
  ['#6366F1', '#A855F7'],
  ['#F43F5E', '#F97316'],
];

// ─── Shimmer placeholder ────────────────────────────────────────
function Shimmer({ w, h, radius = 8, style }) {
  const { isDark } = useSettings();
  const anim = useRef(new Animated.Value(0.3)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 0.7, duration: 800, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ]),
    ).start();
  }, []);
  return (
    <Animated.View
      style={[
        { width: w, height: h, borderRadius: radius, backgroundColor: isDark ? '#1F2937' : '#E2E8F0', opacity: anim },
        style,
      ]}
    />
  );
}

// ─── Image with fallback ─────────────────────────────────────────
function SongImage({ uri, style, iconSize = 20 }) {
  const { colors, isDark } = useSettings();
  const styles = makeStyles(colors, isDark);
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return (
      <View style={[style, styles.imgFallback]}>
        <Image
          source={require('../../assets/icon.png')}
          style={{ width: iconSize, height: iconSize, opacity: 0.35 }}
          resizeMode="contain"
        />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={style}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}

// ─── Pressable card wrapper (scale anim) ─────────────────────────
function PressCard({ onPress, style, children }) {
  const scale = useRef(new Animated.Value(1)).current;
  const handlePressIn = () =>
    Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 50, bounciness: 4 }).start();
  const handlePressOut = () =>
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50, bounciness: 4 }).start();

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={onPress}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </TouchableOpacity>
  );
}

// ─── Section header ──────────────────────────────────────────────
function SectionHeader({ title, onSeeAll }) {
  const { colors, isDark } = useSettings();
  const styles = makeStyles(colors, isDark);
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onSeeAll && (
        <TouchableOpacity
          style={styles.seeAllBtn}
          onPress={onSeeAll}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.seeAllText}>See all</Text>
          <ChevronRight color={colors.purpleAccent} size={16} />
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Horizontal song card ────────────────────────────────────────
function HScrollCard({ song, categoryName, badgeText, onPress }) {
  const { colors, isDark } = useSettings();
  const styles = makeStyles(colors, isDark);
  return (
    <PressCard onPress={onPress} style={styles.hCard}>
      <View style={{ position: 'relative' }}>
        <SongImage uri={song.feature_image_url} style={styles.hCardImg} iconSize={24} />
        {Boolean(badgeText) && (
          <View
            style={{
              position: 'absolute',
              top: 6,
              left: 6,
              backgroundColor: 'rgba(139, 92, 246, 0.92)',
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 4,
            }}
          >
            <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '700' }}>{badgeText}</Text>
          </View>
        )}
      </View>
      <Text style={styles.hCardTitle} numberOfLines={1}>{song.title}</Text>
      <Text style={styles.hCardSub} numberOfLines={1}>{categoryName}</Text>
    </PressCard>
  );
}

// ═══════════════════════════════════════════════════════════════════
// HOME SCREEN
// ═══════════════════════════════════════════════════════════════════
export default function HomeScreen({ navigation }) {
  const { colors, isDark, installDate, dismissedNotifs, dismissNotification } = useSettings();
  const styles = makeStyles(colors, isDark);

  const [categories, setCategories] = useState([]);
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [lastPlayed, setLastPlayed] = useState(null);
  const [recentlyPlayed, setRecentlyPlayed] = useState([]);
  const [hasUnreadNotifs, setHasUnreadNotifs] = useState(false);
  const [activeBanner, setActiveBanner] = useState(null);
  const [curatedDailySong, setCuratedDailySong] = useState(null);
  const [curatedFeaturedSongs, setCuratedFeaturedSongs] = useState([]);
  const [selectedMood, setSelectedMood] = useState(null);
  const [statusModalSong, setStatusModalSong] = useState(null);
  const [showRatingModal, setShowRatingModal] = useState(false);

  // ── 7-Day Rating Prompt ──
  useEffect(() => {
    let timer;
    if (installDate) {
      shouldShowRatingPrompt(installDate).then((shouldShow) => {
        if (shouldShow) {
          timer = setTimeout(() => {
            setShowRatingModal(true);
          }, 2500);
        }
      });
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [installDate]);

  const [isFirstLaunchOffline, setIsFirstLaunchOffline] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState(null);
  const [isOnline, setIsOnline] = useState(true);

  // Monitor active internet connection so online-only features like Community Lounge hide when offline
  useEffect(() => {
    let mounted = true;
    const checkNetwork = async () => {
      try {
        const net = await Network.getNetworkStateAsync();
        if (mounted) {
          setIsOnline(Boolean(net.isConnected && net.isInternetReachable !== false));
        }
      } catch (_) {
        if (mounted) setIsOnline(false);
      }
    };

    checkNetwork();
    const interval = setInterval(checkNetwork, 8000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  // ── Load cached catalog instantly for offline startup ──
  const loadCachedCatalog = useCallback(async () => {
    try {
      const [parsedSongs, parsedCats] = await Promise.all([
        getCachedSongs(),
        getCachedCategories(),
      ]);
      let hasCached = false;
      if (Array.isArray(parsedSongs) && parsedSongs.length > 0) {
        setSongs(parsedSongs);
        hasCached = true;
      }
      if (Array.isArray(parsedCats) && parsedCats.length > 0) {
        setCategories(parsedCats);
      }
      return hasCached;
    } catch (_) {
      return false;
    }
  }, []);

  // ── Data fetch with timeout race to protect offline startup ──
  const fetchData = useCallback(async () => {
    try {
      const fetchPromise = Promise.all([
        supabase.from('categories').select('*').order('sort_order'),
        supabase
          .from('songs')
          .select('*, categories(name)')
          .eq('is_published', true)
          .order('created_at', { ascending: false }),
      ]);

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Network timeout')), 6500)
      );

      const [catRes, songRes] = await Promise.race([fetchPromise, timeoutPromise]);

      if (catRes.data && catRes.data.length > 0) {
        setCategories(catRes.data);
        setCachedCategories(catRes.data);
      }
      if (songRes.data && songRes.data.length > 0) {
        setSongs(songRes.data);
        setIsFirstLaunchOffline(false);
        setRetryError(null);
        setCachedSongs(songRes.data);
        return true;
      }

      // If remote returned nothing, check if we have cached catalog
      const cached = await getCachedSongs();
      if (!cached || cached.length === 0) {
        setIsFirstLaunchOffline(true);
        triggerFirstLaunchOfflineNotification().catch(() => {});
      }
      return false;
    } catch (err) {
      console.warn('Fetch error:', err?.message || err);
      const cached = await getCachedSongs();
      if (!cached || cached.length === 0) {
        setIsFirstLaunchOffline(true);
        triggerFirstLaunchOfflineNotification().catch(() => {});
      }
      return false;
    }
  }, []);

  const handleRetryConnection = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      const net = await Network.getNetworkStateAsync().catch(() => ({ isConnected: false }));
      if (!net.isConnected || net.isInternetReachable === false) {
        setRetryError('No active internet connection found. Please turn on Wi-Fi or Mobile Data and try again.');
        setRetrying(false);
        return;
      }
      const success = await fetchData();
      if (!success) {
        setRetryError('Connection reached, but could not load songs. Please check your signal and tap Retry again.');
      } else {
        setIsFirstLaunchOffline(false);
        setRetryError(null);
      }
    } catch (err) {
      setRetryError('Unable to connect right now. Please verify your connection.');
    } finally {
      setRetrying(false);
    }
  };

  const checkUnreadNotifs = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('created_at')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error && error.code !== '42P01') {
        return;
      }

      if (data) {
        const latestTime = new Date(data.created_at).getTime();
        const lastReadTimeStr = await AsyncStorage.getItem('@last_read_notification_time');
        const lastReadTime = lastReadTimeStr ? new Date(lastReadTimeStr).getTime() : 0;
        
        // Add a small 1000ms buffer in case of parsing discrepancies
        setHasUnreadNotifs(latestTime > lastReadTime + 1000);
      } else {
        setHasUnreadNotifs(false);
      }
      
      // Fetch active banner
      if (installDate) {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        const { data: bannerData } = await supabase
          .from('app_notifications')
          .select('*')
          .gte('created_at', installDate)
          .gte('created_at', thirtyDaysAgo.toISOString())
          .order('created_at', { ascending: false });

        if (bannerData) {
          // find first notification not in dismissedNotifs
          const active = bannerData.find(b => !dismissedNotifs.includes(b.id));
          setActiveBanner(active || null);
        } else {
          setActiveBanner(null);
        }
      }

      // Fetch active in-app announcements (takes priority if active)
      try {
        const nowIso = new Date().toISOString();
        const { data: annData } = await supabase
          .from('app_announcements')
          .select('*')
          .eq('is_active', true)
          .lte('starts_at', nowIso)
          .order('created_at', { ascending: false })
          .limit(5);

        if (annData && annData.length > 0) {
          const activeAnn = annData.find((a) => {
            if (dismissedNotifs.includes(a.id)) return false;
            if (a.expires_at && new Date(a.expires_at) < new Date()) return false;
            return true;
          });
          if (activeAnn) {
            setActiveBanner({ ...activeAnn, is_announcement: true });
          }
        }
      } catch (_) {}

      // Fetch curated Song of the Day for today
      try {
        const todayStr = new Date().toISOString().slice(0, 10);
        const { data: dailyRow } = await supabase
          .from('app_daily_songs')
          .select('*, songs(*, categories(name))')
          .eq('date', todayStr)
          .maybeSingle();

        if (dailyRow?.songs) {
          setCuratedDailySong(dailyRow.songs);
        }
      } catch (_) {}

      // Fetch curated Featured Spotlight songs
      try {
        const { data: featData } = await supabase
          .from('app_featured_songs')
          .select('*, songs(*, categories(name))')
          .eq('is_active', true)
          .order('sort_order', { ascending: true });

        if (featData && featData.length > 0) {
          setCuratedFeaturedSongs(featData.filter((f) => f.songs));
        }
      } catch (_) {}
    } catch (err) {
      // ignore
    }
  }, [installDate, dismissedNotifs]);

  const loadLastPlayed = useCallback(async () => {
    try {
      const [raw, recentList] = await Promise.all([
        AsyncStorage.getItem('@last_played_song'),
        getRecentlyPlayed(),
      ]);
      if (raw) setLastPlayed(JSON.parse(raw));
      setRecentlyPlayed(Array.isArray(recentList) ? recentList : []);
    } catch (_) {}
  }, []);

  useEffect(() => {
    (async () => {
      const hadCache = await loadCachedCatalog();
      if (hadCache) {
        setLoading(false);
      }
      await Promise.all([fetchData(), loadLastPlayed(), checkUnreadNotifs()]);
      setLoading(false);
    })();
  }, [loadCachedCatalog, fetchData, loadLastPlayed, checkUnreadNotifs]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchData();
      loadLastPlayed();
      checkUnreadNotifs();
    });
    return unsubscribe;
  }, [navigation, fetchData, loadLastPlayed]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchData(), checkUnreadNotifs()]);
    setRefreshing(false);
  }, [fetchData, checkUnreadNotifs]);

  // ── Derived data ──
  const categoryMap = {};
  categories.forEach((c) => { categoryMap[c.id] = c; });

  const dailySong = useMemo(() => {
    if (curatedDailySong) return curatedDailySong;
    return getDailySong(songs);
  }, [songs, curatedDailySong]);

  const getCatName = (song) =>
    song.categories?.name || categoryMap[song.category_id]?.name || 'Song';

  const recentSongs = activeFilter === 'all'
    ? songs.slice(0, 15)
    : songs.filter((s) => s.category_id === activeFilter).slice(0, 15);

  // Group songs by category (only cats with ≥1 song)
  // We useMemo and shuffle them here so the 'Popular in...' sections
  // are randomized on load, but stable while scrolling/filtering.
  const songsByCategory = useMemo(() => {
    const grouped = {};
    songs.forEach((s) => {
      if (!grouped[s.category_id]) grouped[s.category_id] = [];
      grouped[s.category_id].push(s);
    });

    // Shuffle the songs in each category
    Object.keys(grouped).forEach((catId) => {
      const list = grouped[catId];
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    });

    return grouped;
  }, [songs]);

  const populatedCategories = categories.filter(
    (c) => songsByCategory[c.id] && songsByCategory[c.id].length > 0,
  );

  const filteredPopularCategories =
    activeFilter === 'all'
      ? populatedCategories
      : populatedCategories.filter((c) => c.id === activeFilter);

  // First 3 categories for the quick-access grid
  const gridCategories = categories.slice(0, 3);

  const navigateToSong = (song) => {
    AsyncStorage.setItem('@last_viewed_daily_song_date', new Date().toDateString()).catch(() => {});
    const categoryQueue = songs.filter(
      (s) => String(s.category_id) === String(song.category_id) && s.is_published !== false && s.mp3_url
    );
    navigation.navigate('Song', {
      song,
      queue: categoryQueue.length > 0 ? categoryQueue : recentSongs,
    });
  };

  const navigateToCategory = (cat) =>
    navigation.navigate('Category', { categoryId: cat.id, categoryName: cat.name });

  // ── Skeleton loading ──
  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.bg} />
        <View style={{ paddingTop: Platform.OS === 'ios' ? 60 : 44, paddingHorizontal: GRID_PAD }}>
          {/* Header shimmer */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
            <Shimmer w={36} h={36} radius={18} />
            <Shimmer w={180} h={20} style={{ marginLeft: 12 }} />
          </View>
          {/* Pills shimmer */}
          <View style={{ flexDirection: 'row', marginBottom: 20 }}>
            {[60, 100, 110, 90].map((w, i) => (
              <Shimmer key={i} w={w} h={32} radius={16} style={{ marginRight: 8 }} />
            ))}
          </View>
          {/* Grid shimmer */}
          {[0, 1, 2].map((row) => (
            <View key={row} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: CARD_GAP }}>
              <Shimmer w={GRID_CARD_W} h={64} radius={12} />
              <Shimmer w={GRID_CARD_W} h={64} radius={12} />
            </View>
          ))}
          {/* Section shimmer */}
          <Shimmer w={140} h={20} style={{ marginTop: 20, marginBottom: 12 }} />
          <View style={{ flexDirection: 'row' }}>
            {[0, 1, 2].map((i) => (
              <Shimmer key={i} w={SCROLL_CARD_W} h={SCROLL_CARD_W} radius={10} style={{ marginRight: 12 }} />
            ))}
          </View>
        </View>
      </View>
    );
  }

  // ── First-Time Setup / Offline State (Zero songs loaded) ──
  if (songs.length === 0 && !loading) {
    return (
      <View style={[styles.container, { justifyContent: 'space-between' }]}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.bg} />
        
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.headerLogo}>
              <Image
                source={require('../../assets/logo-circle.png')}
                style={styles.headerLogoImg}
                resizeMode="cover"
              />
            </View>
          </View>
        </View>

        {/* Central Setup Card */}
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 20 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.offlineCard}>
            {/* Header Badge */}
            <View style={styles.offlineBadge}>
              <Sparkles size={13} color={colors.purpleAccent} strokeWidth={2.5} />
              <Text style={styles.offlineBadgeText}>FIRST-TIME SETUP</Text>
            </View>

            {/* Icon */}
            <View style={styles.offlineIconWrap}>
              <WifiOff size={32} color={colors.purpleAccent} strokeWidth={2.2} />
            </View>

            {/* Title & Description */}
            <Text style={styles.offlineTitle}>Internet Required for First Setup</Text>
            <Text style={styles.offlineDesc}>
              Welcome! To prepare all song lyrics for offline reading and playback, please connect to Wi-Fi or mobile data once.
            </Text>

            {/* Step-by-step guidance */}
            <View style={styles.offlineStepsBox}>
              <View style={styles.offlineStepRow}>
                <View style={styles.offlineStepNum}>
                  <Text style={styles.offlineStepNumText}>1</Text>
                </View>
                <Text style={styles.offlineStepText}>Turn on your Wi-Fi or Mobile Data</Text>
              </View>

              <View style={styles.offlineStepRow}>
                <View style={styles.offlineStepNum}>
                  <Text style={styles.offlineStepNumText}>2</Text>
                </View>
                <Text style={styles.offlineStepText}>Tap the "Connect & Download" button below</Text>
              </View>

              <View style={styles.offlineStepRow}>
                <View style={styles.offlineStepNum}>
                  <Text style={styles.offlineStepNumText}>3</Text>
                </View>
                <Text style={styles.offlineStepText}>Enjoy full offline access to all songs anytime</Text>
              </View>
            </View>

            {/* Retry Button */}
            <TouchableOpacity
              style={[styles.offlineRetryBtn, retrying && { opacity: 0.75 }]}
              onPress={handleRetryConnection}
              disabled={retrying}
              activeOpacity={0.85}
            >
              {retrying ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.offlineRetryBtnText}>Downloading Songs...</Text>
                </>
              ) : (
                <>
                  <RefreshCw size={17} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.offlineRetryBtnText}>Connect & Download Songs</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Error Feedback */}
            {retryError && (
              <View style={styles.offlineErrorBox}>
                <AlertCircle size={16} color="#EF4444" strokeWidth={2.2} />
                <Text style={styles.offlineErrorText}>{retryError}</Text>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Footer spacing */}
        <View style={{ height: 20 }} />
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════
  const sections = [];

  // 1️⃣ Header
  sections.push({ key: 'header' });
  
  // 1.5️⃣ Banner
  if (activeBanner) {
    sections.push({ key: 'banner', banner: activeBanner });
  }

  // 1.8️⃣ Song of the Day
  if (dailySong && activeFilter === 'all') {
    sections.push({ key: 'song-of-the-day', song: dailySong });
  }

  // 1.9️⃣ "How are you feeling today?" Mood Filter
  sections.push({ key: 'mood-pills' });

  if (selectedMood) {
    const currentMood = getMoodById(selectedMood);
    const moodSongs = filterSongsByMood(songs, selectedMood);

    sections.push({
      key: 'active-mood-banner',
      mood: currentMood,
      count: moodSongs.length,
    });

    if (selectedMood === 'kids') {
      sections.push({ key: 'family-quiz-banner-kids' });
    }

    if (moodSongs.length === 0) {
      sections.push({ key: 'mood-empty' });
    } else {
      moodSongs.forEach((song, idx) => {
        if (idx === 4) {
          sections.push({ key: 'native-ad-mood' });
        }
        sections.push({
          key: `mood-song-${song.id}`,
          type: 'mood-song-item',
          song,
          index: idx,
          mood: currentMood,
        });
      });
    }
  } else {
    // 2️⃣ Filter pills
    sections.push({ key: 'pills' });

    // 3️⃣ Quick-access grid
    sections.push({ key: 'grid' });

    // Native Ad in Home feed
    sections.push({ key: 'native-ad' });

    // Curated Featured Spotlight
    if (curatedFeaturedSongs && curatedFeaturedSongs.length > 0) {
      sections.push({ key: 'curated-featured', items: curatedFeaturedSongs });
    }

    // Recently Played History
    if (recentlyPlayed.length > 0) {
      sections.push({ key: 'recently-played' });
    }

    // Recently Added
    if (recentSongs.length > 0) {
      sections.push({ key: 'recent' });
    }

    // 5️⃣ Popular in [Category]
    filteredPopularCategories.forEach((cat) => {
      sections.push({ key: `popular-${cat.id}`, category: cat });
    });

    // Side-by-side Family Worship Quiz & Community Lounge at the bottom
    sections.push({ key: 'bottom-activities' });
  }

  const renderSection = ({ item }) => {
    switch (item.key) {
      case 'header':
        return (
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerLogo}>
                <Image
                  source={require('../../assets/logo-circle.png')}
                  style={styles.headerLogoImg}
                  resizeMode="cover"
                />
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                style={[styles.headerCommunityBtn, { marginRight: 12 }]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => navigation.navigate('Community')}
                accessibilityLabel="Community"
              >
                <Users color={isDark ? '#DDD6FE' : '#6D28D9'} size={21} strokeWidth={2.4} />
                <View style={{
                  position: 'absolute',
                  top: -2,
                  right: -2,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: '#10B981',
                  borderWidth: 2,
                  borderColor: colors.bg,
                }} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.headerSearchBtn, { marginRight: 12 }]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => navigation.navigate('Notifications')}
              >
                <Bell color={colors.textWhite} size={22} />
                {hasUnreadNotifs && (
                  <View style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: '#EF4444',
                    borderWidth: 2,
                    borderColor: colors.bg,
                  }} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerSearchBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => navigation.navigate('Search')}
              >
                <Search color={colors.textWhite} size={22} />
              </TouchableOpacity>
            </View>
          </View>
        );

      case 'banner':
        const isAnn = Boolean(item.banner?.is_announcement);
        let bannerGrad = ['#8B5CF6', '#6D28D9'];
        if (item.banner?.banner_type === 'success') bannerGrad = ['#059669', '#047857'];
        else if (item.banner?.banner_type === 'warning') bannerGrad = ['#D97706', '#B45309'];
        else if (item.banner?.banner_type === 'alert') bannerGrad = ['#DC2626', '#B91C1C'];

        const handleBannerPress = () => {
          if (item.banner?.is_dismissible) {
            dismissNotification(item.banner.id);
          }
          if (isAnn) {
            if (item.banner.action_type === 'song' && item.banner.action_id) {
              const target = songs.find((s) => s.id === item.banner.action_id);
              if (target) {
                navigateToSong(target);
              } else {
                supabase
                  .from('songs')
                  .select('*, categories(name)')
                  .eq('id', item.banner.action_id)
                  .maybeSingle()
                  .then(({ data }) => {
                    if (data) navigateToSong(data);
                  });
              }
            } else if (item.banner.action_type === 'category' && item.banner.action_id) {
              navigation.navigate('Search', { categoryId: item.banner.action_id });
            } else if (item.banner.action_type === 'url' && item.banner.action_id) {
              Linking.openURL(item.banner.action_id).catch(() => {});
            }
          } else {
            navigation.navigate('Notifications');
          }
        };

        return (
          <TouchableOpacity 
            style={styles.bannerContainer}
            activeOpacity={0.9}
            onPress={handleBannerPress}
          >
            <LinearGradient
              colors={bannerGrad}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.bannerGradient}
            >
              <View style={styles.bannerIconWrap}>
                <Megaphone size={20} color="#FFF" />
              </View>
              <View style={styles.bannerContent}>
                <Text style={styles.bannerTitle} numberOfLines={1}>{item.banner.title}</Text>
                <Text style={styles.bannerMessage} numberOfLines={2}>{item.banner.message}</Text>
              </View>
              {isAnn && item.banner.action_label ? (
                <View
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.25)',
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 6,
                    marginRight: 6,
                  }}
                >
                  <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>
                    {item.banner.action_label}
                  </Text>
                </View>
              ) : null}
              {(!isAnn || item.banner.is_dismissible) && (
                <TouchableOpacity 
                  style={styles.bannerCloseBtn}
                  onPress={() => dismissNotification(item.banner.id)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <X size={18} color="rgba(255,255,255,0.7)" />
                </TouchableOpacity>
              )}
            </LinearGradient>
          </TouchableOpacity>
        );

      case 'curated-featured':
        return (
          <View style={{ marginBottom: 16 }}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Featured Spotlight</Text>
            </View>
            <FlatList
              horizontal
              data={item.items}
              keyExtractor={(f) => f.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: GRID_PAD }}
              renderItem={({ item: f }) => (
                <HScrollCard
                  song={f.songs}
                  categoryName={getCatName(f.songs)}
                  badgeText={f.badge_text}
                  onPress={() => navigateToSong(f.songs)}
                />
              )}
            />
          </View>
        );

      case 'song-of-the-day':
        return (
          <SongOfTheDayCard
            song={item.song}
            categoryName={getCatName(item.song)}
            onPress={navigateToSong}
            onShareStatus={(s) => setStatusModalSong(s)}
          />
        );

      case 'mood-pills':
        return (
          <MoodPills
            selectedMood={selectedMood}
            onSelectMood={(moodId) => {
              setSelectedMood(moodId);
              if (moodId) setActiveFilter('all');
            }}
          />
        );

      case 'active-mood-banner':
        return (
          <ActiveMoodBanner
            mood={item.mood}
            songCount={item.count}
            onClear={() => setSelectedMood(null)}
          />
        );

      case 'bottom-activities':
        return (
          <View
            style={{
              flexDirection: 'row',
              paddingHorizontal: GRID_PAD,
              gap: 10,
              marginTop: 8,
              marginBottom: 16,
            }}
          >
            <FamilyQuizBanner
              compact
              onPress={() => navigation.navigate('LyricQuiz', { mode: 'all' })}
            />
            {isOnline && (
              <CommunityBanner
                compact
                onPress={() => navigation.navigate('Community')}
              />
            )}
          </View>
        );

      case 'family-quiz-banner':
        return (
          <FamilyQuizBanner
            onPress={() => navigation.navigate('LyricQuiz', { mode: 'all' })}
          />
        );

      case 'community-banner':
        return (
          <CommunityBanner
            onPress={() => navigation.navigate('Community')}
          />
        );

      case 'family-quiz-banner-kids':
        return (
          <FamilyQuizBanner
            onPress={() => navigation.navigate('LyricQuiz', { mode: 'kids' })}
          />
        );

      case 'mood-empty':
        return (
          <View style={styles.moodEmptyWrap}>
            <Text style={styles.moodEmptyText}>No songs found for this mood yet.</Text>
          </View>
        );

      case 'native-ad-mood':
        return <NativeAdCard />;

      case 'pills':
        return (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            <TouchableOpacity
              style={[styles.pill, activeFilter === 'all' && styles.pillActive]}
              onPress={() => {
                setSelectedMood(null);
                setActiveFilter('all');
              }}
            >
              <Text style={[styles.pillText, activeFilter === 'all' && styles.pillTextActive]}>
                All
              </Text>
            </TouchableOpacity>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.pill, activeFilter === cat.id && styles.pillActive]}
                onPress={() => {
                  setSelectedMood(null);
                  setActiveFilter(cat.id);
                }}
              >
                <Text
                  style={[styles.pillText, activeFilter === cat.id && styles.pillTextActive]}
                  numberOfLines={1}
                >
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        );

      case 'grid':
        return renderQuickGrid();

      case 'native-ad':
        return <NativeAdCard />;

      case 'recently-played':
        return (
          <View style={styles.sectionWrap}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: GRID_PAD }}>
              <SectionHeader title="Recently Played" />
              <TouchableOpacity
                onPress={async () => {
                  await clearRecentlyPlayed();
                  setRecentlyPlayed([]);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{ paddingVertical: 4, paddingHorizontal: 8 }}
              >
                <Text style={{ color: colors.purpleAccent, fontSize: 12, fontWeight: '600' }}>Clear</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              horizontal
              data={recentlyPlayed}
              keyExtractor={(s) => `rp-${s.id}`}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: GRID_PAD }}
              renderItem={({ item: song }) => (
                <HScrollCard
                  song={song}
                  categoryName={getCatName(song)}
                  onPress={() =>
                    navigation.navigate('Song', {
                      song,
                      queue: recentlyPlayed,
                    })
                  }
                />
              )}
            />
          </View>
        );

      case 'recent':
        return (
          <View style={styles.sectionWrap}>
            <SectionHeader title="Recently Added" />
            <FlatList
              horizontal
              data={recentSongs}
              keyExtractor={(s) => s.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: GRID_PAD }}
              renderItem={({ item: song }) => (
                <HScrollCard
                  song={song}
                  categoryName={getCatName(song)}
                  onPress={() => navigateToSong(song)}
                />
              )}
            />
          </View>
        );

      default:
        if (item.type === 'mood-song-item') {
          const song = item.song;
          return (
            <PressCard
              key={item.key}
              onPress={() => navigateToSong(song)}
              style={styles.moodSongRow}
            >
              <SongImage uri={song.feature_image_url} style={styles.moodSongThumb} iconSize={18} />
              <View style={styles.moodSongInfo}>
                <Text style={styles.moodSongTitle} numberOfLines={1}>
                  {song.title}
                </Text>
                <Text style={styles.moodSongCat} numberOfLines={1}>
                  {getCatName(song)}
                </Text>
              </View>
              <View
                style={[
                  styles.moodPlayIconWrap,
                  { backgroundColor: item.mood?.badgeBg || 'rgba(139, 92, 246, 0.15)' },
                ]}
              >
                <Play
                  size={14}
                  color={item.mood?.accentColor || colors.purpleAccent}
                  fill={item.mood?.accentColor || colors.purpleAccent}
                />
              </View>
            </PressCard>
          );
        }

        // Popular in [Category]
        if (item.key.startsWith('popular-') && item.category) {
          const cat = item.category;
          const allCatSongs = songsByCategory[cat.id] || [];
          const catSongs = allCatSongs.slice(0, 15);
          const handleShuffleCategory = () => {
            const playable = allCatSongs.filter((s) => s.is_published !== false && s.mp3_url);
            const pool = playable.length > 0 ? [...playable] : [...allCatSongs];
            if (pool.length === 0) return;
            for (let i = pool.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [pool[i], pool[j]] = [pool[j], pool[i]];
            }
            navigation.navigate('Song', { song: pool[0], queue: pool });
          };
          return (
            <View style={styles.sectionWrap}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: GRID_PAD }}>
                <SectionHeader
                  title={`Popular in ${cat.name}`}
                />
                {allCatSongs.length > 1 && (
                  <TouchableOpacity
                    onPress={handleShuffleCategory}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    activeOpacity={0.75}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      paddingVertical: 5,
                      paddingHorizontal: 10,
                      borderRadius: 999,
                      backgroundColor: isDark ? 'rgba(139, 92, 246, 0.16)' : 'rgba(109, 40, 217, 0.1)',
                    }}
                  >
                    <Shuffle color={colors.purpleAccent} size={13} />
                    <Text style={{ color: colors.purpleAccent, fontSize: 12, fontWeight: '600' }}>
                      Shuffle
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              <FlatList
                horizontal
                data={catSongs}
                keyExtractor={(s) => s.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: GRID_PAD }}
                renderItem={({ item: song }) => (
                  <HScrollCard
                    song={song}
                    categoryName={cat.name}
                    onPress={() => navigateToSong(song)}
                  />
                )}
              />
            </View>
          );
        }
        return null;
    }
  };

  // ── Quick-access grid ──
  function renderQuickGrid() {
    // Build 6 grid items
    const gridItems = [];

    // 1. Continue Listening
    gridItems.push({
      id: 'continue',
      title: lastPlayed ? lastPlayed.title : 'Continue Listening',
      subtitle: lastPlayed ? getCatName(lastPlayed) : 'Pick up where you left off',
      icon: <Play color={colors.purpleAccent} size={18} fill={colors.purpleAccent} />,
      image: lastPlayed?.feature_image_url,
      onPress: () => {
        if (lastPlayed) {
          navigateToSong(lastPlayed);
        } else if (recentSongs.length > 0) {
          navigateToSong(recentSongs[0]);
        }
      },
    });

    // 2. Favorites
    gridItems.push({
      id: 'favorites',
      title: 'Favorites',
      subtitle: 'Your saved songs...',
      icon: <Heart color={colors.purpleAccent} size={18} fill={colors.purpleAccent} />,
      iconBg: isDark ? 'rgba(109, 40, 217, 0.2)' : 'rgba(109, 40, 217, 0.12)',
      onPress: () => navigation.navigate('Favorites'),
    });

    // 3. Random Song
    gridItems.push({
      id: 'random-song',
      title: 'Random Song',
      subtitle: 'Discover new lyrics',
      icon: <Shuffle color={colors.purpleAccent} size={18} />,
      onPress: () => {
        if (songs && songs.length > 0) {
          const randomSong = songs[Math.floor(Math.random() * songs.length)];
          navigateToSong(randomSong);
        }
      },
    });

    // 4–6. First 3 categories
    gridCategories.forEach((cat, idx) => {
      const firstSong = songsByCategory[cat.id]?.[0];
      gridItems.push({
        id: `cat-${cat.id}`,
        title: cat.name,
        subtitle: `${(songsByCategory[cat.id] || []).length} songs`,
        image: cat.image_url || firstSong?.feature_image_url,
        gradientIdx: idx,
        onPress: () => navigateToCategory(cat),
      });
    });

    return (
      <View style={styles.gridContainer}>
        {[0, 1, 2].map((row) => (
          <View key={row} style={styles.gridRow}>
            {[0, 1].map((col) => {
              const item = gridItems[row * 2 + col];
              if (!item) return <View key={col} style={[styles.gridCard, { opacity: 0 }]} />;
              return (
                <PressCard key={item.id} onPress={item.onPress} style={styles.gridCard}>
                  <View style={styles.gridCardInner}>
                    <View style={styles.gridThumbWrap}>
                      {item.image ? (
                        <SongImage uri={item.image} style={styles.gridThumb} iconSize={16} />
                      ) : (
                        <View style={[styles.gridThumb, styles.gridThumbFallback, item.iconBg && { backgroundColor: item.iconBg }]}>
                          {item.icon || <Music color="rgba(255,255,255,0.3)" size={16} />}
                        </View>
                      )}
                      {item.id === 'continue' && lastPlayed && (
                        <View style={styles.playOverlay}>
                          <Play color="#FFF" size={12} fill="#FFF" />
                        </View>
                      )}
                    </View>
                    <View style={styles.gridTextWrap}>
                      <Text style={styles.gridTitle} numberOfLines={1}>{item.title}</Text>
                      <Text style={styles.gridSub} numberOfLines={1}>{item.subtitle}</Text>
                    </View>
                    <ChevronRight color="rgba(255,255,255,0.3)" size={16} />
                  </View>
                </PressCard>
              );
            })}
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.bg} />
      <FlatList
        data={sections}
        keyExtractor={(item) => item.key}
        renderItem={renderSection}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
        onRefresh={onRefresh}
        refreshing={refreshing}
      />
      <WhatsAppStatusCardModal
        visible={!!statusModalSong}
        onClose={() => setStatusModalSong(null)}
        song={statusModalSong}
      />
      <RatingModal
        visible={showRatingModal}
        onClose={() => setShowRatingModal(false)}
        navigation={navigation}
      />
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────
const makeStyles = (colors, isDark) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  // ── Mood filtered song items ──
  moodSongRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginHorizontal: GRID_PAD,
    marginBottom: 8,
    borderRadius: 14,
    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#FFFFFF',
    borderWidth: 1,
    borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.05)',
  },
  moodSongThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  moodSongInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  moodSongTitle: {
    color: colors.textWhite,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  moodSongCat: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  moodPlayIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moodEmptyWrap: {
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodEmptyText: {
    color: colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },

  // ── First-Time Setup / Offline Card ──
  offlineCard: {
    marginHorizontal: 20,
    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(167, 139, 250, 0.2)' : 'rgba(109, 40, 217, 0.12)',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 4,
  },
  offlineIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: isDark ? 'rgba(109, 40, 217, 0.18)' : 'rgba(109, 40, 217, 0.1)',
    borderWidth: 1.5,
    borderColor: isDark ? 'rgba(167, 139, 250, 0.35)' : 'rgba(109, 40, 217, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: isDark ? 'rgba(167, 139, 250, 0.12)' : 'rgba(109, 40, 217, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(167, 139, 250, 0.25)' : 'rgba(109, 40, 217, 0.2)',
    marginBottom: 14,
  },
  offlineBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.purpleAccent,
    letterSpacing: 0.5,
  },
  offlineTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textWhite,
    textAlign: 'center',
    marginBottom: 8,
  },
  offlineDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 18,
  },
  offlineStepsBox: {
    width: '100%',
    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)',
    marginBottom: 20,
    gap: 10,
  },
  offlineStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  offlineStepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.purple,
    justifyContent: 'center',
    alignItems: 'center',
  },
  offlineStepNumText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  offlineStepText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textWhite,
  },
  offlineRetryBtn: {
    width: '100%',
    backgroundColor: colors.purple,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  offlineRetryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  offlineErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  offlineErrorText: {
    flex: 1,
    color: '#EF4444',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },

  // ── Empty ──
  emptyCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    color: colors.textWhite,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8,
  },
  emptySub: {
    color: colors.textMuted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },

  // ── Header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 58 : 44,
    paddingHorizontal: GRID_PAD,
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerLogo: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(139, 92, 246, 0.4)',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#6D28D9',
  },
  headerLogoImg: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  headerTitle: {
    color: colors.textWhite,
    fontSize: 18,
    fontWeight: '800',
  },
  headerSearchBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCommunityBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: isDark ? 'rgba(139, 92, 246, 0.25)' : 'rgba(139, 92, 246, 0.14)',
    borderWidth: 1.5,
    borderColor: isDark ? 'rgba(167, 139, 250, 0.55)' : 'rgba(139, 92, 246, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Banner ──
  bannerContainer: {
    paddingHorizontal: GRID_PAD,
    marginTop: 8,
    marginBottom: 8,
  },
  bannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 16,
    elevation: 4,
    shadowColor: '#6D28D9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  bannerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  bannerContent: {
    flex: 1,
    justifyContent: 'center',
  },
  bannerTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  bannerMessage: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    lineHeight: 18,
  },
  bannerCloseBtn: {
    padding: 4,
    marginLeft: 8,
    alignSelf: 'flex-start',
  },

  // ── Pills ──
  pillRow: {
    paddingHorizontal: GRID_PAD,
    paddingBottom: 14,
    gap: 8,
  },
  pill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
    backgroundColor: 'transparent',
  },
  pillActive: {
    backgroundColor: colors.purple,
    borderColor: colors.purple,
  },
  pillText: {
    color: colors.purpleAccent,
    fontSize: 13,
    fontWeight: '600',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },

  // ── Quick-access grid ──
  gridContainer: {
    paddingHorizontal: GRID_PAD,
    marginBottom: 8,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: CARD_GAP,
  },
  gridCard: {
    width: GRID_CARD_W,
    height: 64,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.cardBg,
  },
  gridCardInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  gridThumbWrap: {
    position: 'relative',
  },
  gridThumb: {
    width: 42,
    height: 42,
    borderRadius: 8,
  },
  gridThumbFallback: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playOverlay: {
    position: 'absolute',
    top: 9,
    left: 9,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(109,40,217,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridTextWrap: {
    flex: 1,
    marginLeft: 10,
    marginRight: 4,
  },
  gridTitle: {
    color: colors.textWhite,
    fontSize: 13,
    fontWeight: '700',
  },
  gridSub: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },

  // ── Section ──
  sectionWrap: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: GRID_PAD,
    marginBottom: 12,
    marginTop: 8,
  },
  sectionTitle: {
    color: colors.textWhite,
    fontSize: 18,
    fontWeight: '800',
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  seeAllText: {
    color: colors.purpleAccent,
    fontSize: 13,
    fontWeight: '600',
    marginRight: 2,
  },

  // ── Horizontal scroll cards ──
  hCard: {
    width: SCROLL_CARD_W,
    marginRight: 10,
  },
  hCardImg: {
    width: SCROLL_CARD_W,
    height: SCROLL_CARD_W,
    borderRadius: 10,
    marginBottom: 6,
  },
  hCardTitle: {
    color: colors.textWhite,
    fontSize: 12,
    fontWeight: '700',
  },
  hCardSub: {
    color: colors.textMuted,
    fontSize: 10.5,
    marginTop: 2,
  },

  // ── Image fallback ──
  imgFallback: {
    backgroundColor: colors.cardBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
