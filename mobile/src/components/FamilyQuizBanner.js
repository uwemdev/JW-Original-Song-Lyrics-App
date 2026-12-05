import React, { useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, Trophy, ChevronRight, Users } from 'lucide-react-native';

export default function FamilyQuizBanner({ onPress, compact = false }) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.98,
      useNativeDriver: true,
      speed: 40,
      bounciness: 3,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 40,
      bounciness: 3,
    }).start();
  };

  return (
    <View style={compact ? styles.containerCompact : styles.container}>
      <TouchableOpacity
        activeOpacity={1}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
        style={compact ? { flex: 1 } : undefined}
      >
        <Animated.View style={[styles.card, compact && styles.cardCompact, { transform: [{ scale }] }]}>
          <LinearGradient
            colors={['#7C3AED', '#5B21B6', '#312E81']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.gradient, compact && styles.gradientCompact]}
          >
            {/* Top Tag */}
            <View style={styles.topRow}>
              <View style={[styles.tag, compact && styles.tagCompact]}>
                <Users size={11} color="#FDE047" style={{ marginRight: 4 }} />
                <Text style={[styles.tagText, compact && styles.tagTextCompact]} numberOfLines={1}>
                  {compact ? 'Family Quiz' : 'Family Worship Activity'}
                </Text>
              </View>
              {!compact && (
                <View style={styles.sparkleWrap}>
                  <Sparkles size={16} color="rgba(255, 255, 255, 0.7)" />
                </View>
              )}
            </View>

            {/* Title & Description */}
            <View style={compact ? { flex: 1, justifyContent: 'center' } : undefined}>
              <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={2}>
                {compact ? 'Finish the Lyric' : '“Finish the Lyric” Quiz'}
              </Text>
              <Text style={[styles.subtitle, compact && styles.subtitleCompact]} numberOfLines={2}>
                {compact ? '5 fun questions for family worship' : 'Test your family’s song memory with 5 fun questions together!'}
              </Text>
            </View>

            {/* Bottom Play Button */}
            <View style={[styles.bottomRow, compact && styles.bottomRowCompact]}>
              {!compact && (
                <View style={styles.badge}>
                  <Trophy size={13} color="#F59E0B" style={{ marginRight: 5 }} />
                  <Text style={styles.badgeText}>5 Quick Questions</Text>
                </View>
              )}

              <View style={[styles.playBtn, compact && styles.playBtnCompact]}>
                <Text style={[styles.playBtnText, compact && styles.playBtnTextCompact]}>Play Now</Text>
                <ChevronRight size={compact ? 12 : 14} color="#FFF" />
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginVertical: 10,
  },
  containerCompact: {
    flex: 1,
  },
  card: {
    borderRadius: 20,
    elevation: 4,
    shadowColor: '#5B21B6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  cardCompact: {
    flex: 1,
    borderRadius: 16,
  },
  gradient: {
    borderRadius: 20,
    padding: 18,
  },
  gradientCompact: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    minHeight: 158,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(253, 224, 71, 0.18)',
  },
  tagText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  tagCompact: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagTextCompact: {
    fontSize: 10,
  },
  titleCompact: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 4,
  },
  subtitleCompact: {
    fontSize: 11.5,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.8)',
  },
  bottomRowCompact: {
    marginTop: 10,
    justifyContent: 'flex-start',
  },
  playBtnCompact: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  playBtnTextCompact: {
    fontSize: 11.5,
  },
  sparkleWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    marginBottom: 14,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 4,
  },
  playBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});

