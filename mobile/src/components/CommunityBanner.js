import React, { useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MessageSquare, Users, ChevronRight } from 'lucide-react-native';

export default function CommunityBanner({ onPress, compact = false }) {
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
            colors={['#1E1B4B', '#312E81', '#4338CA']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.gradient, compact && styles.gradientCompact]}
          >
            {/* Top Tag Row */}
            <View style={styles.topRow}>
              <View style={styles.tag}>
                <View style={styles.liveDot} />
                <Text style={styles.tagText}>{compact ? 'LIVE CHAT' : 'LIVE COMMUNITY'}</Text>
              </View>
              {!compact && (
                <View style={styles.usersWrap}>
                  <Users size={15} color="rgba(255, 255, 255, 0.75)" />
                </View>
              )}
            </View>

            {/* Title & Subtitle */}
            <View style={compact ? { flex: 1, justifyContent: 'center' } : undefined}>
              <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={2}>
                {compact ? 'Community Lounge' : 'Join the Community Lounge'}
              </Text>
              <Text style={[styles.subtitle, compact && styles.subtitleCompact]} numberOfLines={2}>
                {compact
                  ? 'Live group chat & direct messages'
                  : 'Anonymous real-time live chat and 1-on-1 direct messaging with friends worldwide.'}
              </Text>
            </View>

            {/* Bottom Row */}
            <View style={[styles.bottomRow, compact && styles.bottomRowCompact]}>
              <View style={[styles.actionBtn, compact && styles.actionBtnCompact]}>
                <MessageSquare size={compact ? 12 : 14} color="#FFF" style={{ marginRight: 5 }} />
                <Text style={[styles.actionBtnText, compact && styles.actionBtnTextCompact]}>
                  {compact ? 'Enter' : 'Enter Lounge'}
                </Text>
                <ChevronRight size={compact ? 12 : 14} color="#FFF" style={{ marginLeft: 2 }} />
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
    marginHorizontal: 16,
    marginVertical: 10,
  },
  containerCompact: {
    flex: 1,
  },
  card: {
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#4338CA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  cardCompact: {
    flex: 1,
  },
  gradient: {
    padding: 16,
    borderRadius: 16,
  },
  gradientCompact: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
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
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 10,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  tagText: {
    color: '#A5B4FC',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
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
    color: 'rgba(255,255,255,0.78)',
  },
  bottomRowCompact: {
    marginTop: 10,
  },
  actionBtnCompact: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  actionBtnTextCompact: {
    fontSize: 11.5,
  },
  usersWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 18,
    marginBottom: 14,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  safetyHint: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.55)',
    fontWeight: '500',
  },
});
