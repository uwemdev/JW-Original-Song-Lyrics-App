import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  StatusBar,
  Share,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  Award,
  Clock,
  Music,
  Play,
  Share2,
  Check,
  Trophy,
  FolderOpen,
} from 'lucide-react-native';
import { useSettings } from '../../context/SettingsContext';
import { getListeningSummary } from '../../lib/listeningStats';
import { PLAY_STORE_WEB_URL } from '../../lib/versionCheck';

export default function ListeningSummaryScreen({ navigation }) {
  const { colors, isDark } = useSettings();
  const styles = makeStyles(colors, isDark);
  const [summary, setSummary] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getListeningSummary()
        .then((data) => {
          if (active) setSummary(data);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [])
  );

  const handleShare = async () => {
    if (!summary) return;
    const topSongLine =
      summary.topSongs.length > 0
        ? `Top Song: ${summary.topSongs[0].title} (${summary.topSongs[0].count} plays)`
        : 'Building my JW Original Songs playlist!';
    const quizLine = summary.quizHighScore
      ? `Family Quiz Best: ${summary.quizHighScore.score}/${summary.quizHighScore.total}`
      : '';

    const lines = [
      'My JW Original Songs Listening Summary',
      `Current Streak: ${summary.currentStreak} ${summary.currentStreak === 1 ? 'day' : 'days'} (Best: ${summary.bestStreak})`,
      `Total Time Listened: ${summary.formattedTime} (${summary.totalPlays} plays)`,
      `Favorite Category: ${summary.topCategory}`,
      topSongLine,
      quizLine,
      '',
      `Get JW Original Song Lyrics on Google Play:\n${PLAY_STORE_WEB_URL}`,
    ].filter((line) => line !== null && line !== undefined && line !== false);

    try {
      await Share.share({ message: lines.join('\n') });
    } catch (_) {}
  };

  const handlePlayTopSong = (songItem) => {
    if (!songItem) return;
    navigation.navigate('Song', { song: songItem });
  };

  const streak = summary?.currentStreak || 0;
  const best = summary?.bestStreak || 0;
  const weekDays = summary?.weekDays || [
    { label: 'M', done: false, isToday: false },
    { label: 'T', done: false, isToday: false },
    { label: 'W', done: false, isToday: false },
    { label: 'T', done: false, isToday: false },
    { label: 'F', done: false, isToday: false },
    { label: 'S', done: false, isToday: false },
    { label: 'S', done: false, isToday: false },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft color={colors.textWhite} size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Listening Summary</Text>
        <TouchableOpacity
          onPress={handleShare}
          style={styles.shareHeaderBtn}
          accessibilityRole="button"
          accessibilityLabel="Share listening summary"
        >
          <Share2 color={colors.purpleAccent} size={20} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 150 }}
      >
        {/* Streak Hero Card */}
        <LinearGradient
          colors={isDark ? ['#5B21B6', '#3B0764'] : ['#7C3AED', '#5B21B6']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroEyebrow}>CURRENT LISTENING STREAK</Text>
              <View style={styles.heroStreakRow}>
                <Text style={styles.heroStreakNum}>{streak}</Text>
                <Text style={styles.heroStreakUnit}>
                  {streak === 1 ? 'Day' : 'Days'}
                </Text>
              </View>
            </View>
            <View style={styles.bestBadge}>
              <Award color="#FDE68A" size={16} />
              <Text style={styles.bestBadgeText}>Best: {best}d</Text>
            </View>
          </View>

          {/* 7-Day Tracker */}
          <View style={styles.weekRow}>
            {weekDays.map((day, idx) => (
              <View key={`${day.label}-${idx}`} style={styles.weekDayCol}>
                <View
                  style={[
                    styles.weekCircle,
                    day.done && styles.weekCircleDone,
                    day.isToday && !day.done && styles.weekCircleToday,
                  ]}
                >
                  {day.done ? (
                    <Check color="#5B21B6" size={14} strokeWidth={3} />
                  ) : null}
                </View>
                <Text style={[styles.weekLabel, day.isToday && styles.weekLabelToday]}>
                  {day.label}
                </Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* 2x2 Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <View style={[styles.statIconWrap, { backgroundColor: 'rgba(139,92,246,0.14)' }]}>
                <Clock color="#8B5CF6" size={18} />
              </View>
              <Text style={styles.statValue}>{summary?.formattedTime || '0s'}</Text>
              <Text style={styles.statLabel}>Total Listening Time</Text>
            </View>

            <View style={styles.statBox}>
              <View style={[styles.statIconWrap, { backgroundColor: 'rgba(16,185,129,0.14)' }]}>
                <Play color="#10B981" size={18} />
              </View>
              <Text style={styles.statValue}>{summary?.totalPlays || 0}</Text>
              <Text style={styles.statLabel}>Songs Played</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <View style={[styles.statIconWrap, { backgroundColor: 'rgba(59,130,246,0.14)' }]}>
                <FolderOpen color="#3B82F6" size={18} />
              </View>
              <Text style={styles.statValueSmall} numberOfLines={1}>
                {summary?.topCategory || 'None yet'}
              </Text>
              <Text style={styles.statLabel}>Favorite Category</Text>
            </View>

            <View style={styles.statBox}>
              <View style={[styles.statIconWrap, { backgroundColor: 'rgba(245,158,11,0.14)' }]}>
                <Trophy color="#F59E0B" size={18} />
              </View>
              <Text style={styles.statValue}>
                {summary?.quizHighScore
                  ? `${summary.quizHighScore.score}/${summary.quizHighScore.total}`
                  : '--'}
              </Text>
              <Text style={styles.statLabel}>Quiz Best Score</Text>
            </View>
          </View>
        </View>

        {/* Top Played Songs */}
        <Text style={styles.sectionTitle}>Most-Played Songs</Text>
        <View style={styles.card}>
          {!summary || summary.topSongs.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Music color={colors.textMuted} size={28} />
              <Text style={styles.emptyTitle}>No plays recorded yet</Text>
              <Text style={styles.emptySub}>
                Listen to any song and your personal favorites and streaks will appear here.
              </Text>
            </View>
          ) : (
            summary.topSongs.map((item, index) => (
              <React.Fragment key={item.id}>
                {index > 0 && <View style={styles.divider} />}
                <TouchableOpacity
                  style={styles.songRow}
                  onPress={() => handlePlayTopSong(item)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.rankText}>#{index + 1}</Text>
                  {item.feature_image_url ? (
                    <Image source={{ uri: item.feature_image_url }} style={styles.songArt} />
                  ) : (
                    <View style={styles.songArtFallback}>
                      <Music color={colors.purpleAccent} size={18} />
                    </View>
                  )}
                  <View style={styles.songInfo}>
                    <Text style={styles.songTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.songCat} numberOfLines={1}>
                      {item.category_name}
                    </Text>
                  </View>
                  <View style={styles.playCountBadge}>
                    <Text style={styles.playCountText}>
                      {item.count} {item.count === 1 ? 'play' : 'plays'}
                    </Text>
                  </View>
                </TouchableOpacity>
              </React.Fragment>
            ))
          )}
        </View>

        {/* Share Button */}
        <TouchableOpacity
          style={styles.shareBtn}
          onPress={handleShare}
          activeOpacity={0.85}
        >
          <Share2 color="#FFFFFF" size={18} />
          <Text style={styles.shareBtnText}>Share My Year-in-Review</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors, isDark) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    header: {
      paddingTop: Platform.OS === 'ios' ? 56 : 42,
      paddingHorizontal: 16,
      paddingBottom: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    shareHeaderBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: isDark ? 'rgba(139,92,246,0.16)' : 'rgba(139,92,246,0.10)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      color: colors.textWhite,
      fontSize: 18,
      fontWeight: '700',
    },
    heroCard: {
      borderRadius: 20,
      padding: 20,
      marginTop: 6,
      marginBottom: 16,
    },
    heroTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 20,
    },
    heroEyebrow: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1,
    },
    heroStreakRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 6,
      marginTop: 4,
    },
    heroStreakNum: {
      color: '#FFFFFF',
      fontSize: 38,
      fontWeight: '800',
    },
    heroStreakUnit: {
      color: 'rgba(255,255,255,0.85)',
      fontSize: 16,
      fontWeight: '600',
    },
    bestBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(255,255,255,0.16)',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 16,
    },
    bestBadgeText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    weekRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: 'rgba(0,0,0,0.18)',
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 12,
    },
    weekDayCol: {
      alignItems: 'center',
      gap: 6,
    },
    weekCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: 'rgba(255,255,255,0.28)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekCircleDone: {
      backgroundColor: '#FFFFFF',
      borderColor: '#FFFFFF',
    },
    weekCircleToday: {
      borderColor: '#FDE68A',
      borderWidth: 2,
    },
    weekLabel: {
      color: 'rgba(255,255,255,0.72)',
      fontSize: 11,
      fontWeight: '700',
    },
    weekLabelToday: {
      color: '#FDE68A',
    },
    statsGrid: {
      gap: 10,
      marginBottom: 20,
    },
    statsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    statBox: {
      flex: 1,
      backgroundColor: colors.cardBg,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: 'rgba(139,92,246,0.08)',
    },
    statIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    statValue: {
      color: colors.textWhite,
      fontSize: 22,
      fontWeight: '800',
    },
    statValueSmall: {
      color: colors.textWhite,
      fontSize: 15,
      fontWeight: '800',
      marginTop: 4,
      marginBottom: 4,
    },
    statLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '600',
      marginTop: 2,
    },
    sectionTitle: {
      color: colors.purpleAccent,
      fontSize: 13,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 1,
      marginBottom: 10,
      paddingHorizontal: 4,
    },
    card: {
      backgroundColor: colors.cardBg,
      borderRadius: 16,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: 'rgba(139,92,246,0.08)',
      marginBottom: 18,
    },
    emptyWrap: {
      padding: 28,
      alignItems: 'center',
    },
    emptyTitle: {
      color: colors.textWhite,
      fontSize: 15,
      fontWeight: '700',
      marginTop: 10,
    },
    emptySub: {
      color: colors.textMuted,
      fontSize: 13,
      textAlign: 'center',
      marginTop: 4,
      lineHeight: 19,
    },
    songRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 12,
      gap: 10,
    },
    rankText: {
      color: colors.purpleAccent,
      fontSize: 14,
      fontWeight: '800',
      width: 24,
    },
    songArt: {
      width: 42,
      height: 42,
      borderRadius: 10,
    },
    songArtFallback: {
      width: 42,
      height: 42,
      borderRadius: 10,
      backgroundColor: 'rgba(139,92,246,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    songInfo: {
      flex: 1,
    },
    songTitle: {
      color: colors.textWhite,
      fontSize: 14,
      fontWeight: '700',
    },
    songCat: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    playCountBadge: {
      backgroundColor: isDark ? 'rgba(139,92,246,0.16)' : 'rgba(139,92,246,0.10)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
    },
    playCountText: {
      color: colors.purpleAccent,
      fontSize: 12,
      fontWeight: '700',
    },
    divider: {
      height: 1,
      backgroundColor: 'rgba(150,150,150,0.12)',
      marginLeft: 46,
    },
    shareBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.purpleAccent,
      paddingVertical: 15,
      borderRadius: 16,
    },
    shareBtnText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
  });
