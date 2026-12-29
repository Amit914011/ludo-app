import React from 'react';
import {
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {
  Defs,
  Ellipse,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { FONTS } from '../../theme/typography';
import { GOLD } from './homeLayout';

const NAV_INVENTORY = require('../../assets/home/nav-inventory.png');
const NAV_EVENTS = require('../../assets/home/nav-events.png');
const NAV_PLAY = require('../../assets/home/nav-play.png');
const NAV_SOCIAL = require('../../assets/home/nav-social.png');

export type HomeNavTab = 'inventory' | 'events' | 'play' | 'social';

export type HomeBottomNavigationProps = {
  activeTab: HomeNavTab;
  safeBottom: number;
  onSelectTab: (tab: HomeNavTab) => void;
};

type NavItemConfig = {
  key: HomeNavTab;
  label: string;
  icon: ImageSourcePropType;
};

const NAV_ITEMS: NavItemConfig[] = [
  { key: 'inventory', label: 'Inventory', icon: NAV_INVENTORY },
  { key: 'events', label: 'Events', icon: NAV_EVENTS },
  { key: 'play', label: 'Play', icon: NAV_PLAY },
  { key: 'social', label: 'Social', icon: NAV_SOCIAL },
];

export default function HomeBottomNavigation({
  activeTab,
  safeBottom,
  onSelectTab,
}: HomeBottomNavigationProps) {
  const { width } = useWindowDimensions();
  const scale = Math.min(1.15, Math.max(0.85, width / 380));
  const iconSize = Math.round(40 * scale);
  const labelSize = Math.round(16 * scale);

  return (
    <View
      testID="home-bottom-navigation"
      style={[
        styles.container,
        {
          paddingBottom: Math.max(safeBottom, 6),
        },
      ]}
    >
      <View style={styles.row}>
        {NAV_ITEMS.map(item => {
          const isActive = activeTab === item.key;
          const glowId = `navGlow_${item.key}`;
          return (
            <TouchableOpacity
              key={item.key}
              testID={`home-nav-${item.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              activeOpacity={0.8}
              onPress={() => onSelectTab(item.key)}
              style={styles.tabButton}
            >
              {isActive && (
                <View pointerEvents="none" style={styles.glowWrap}>
                  <Svg width={96 * scale} height={74 * scale} viewBox="0 0 96 74">
                    <Defs>
                      <RadialGradient id={glowId} cx="50%" cy="46%" r="50%">
                        <Stop offset="0%" stopColor={GOLD} stopOpacity="0.62" />
                        <Stop offset="50%" stopColor={GOLD} stopOpacity="0.24" />
                        <Stop offset="100%" stopColor={GOLD} stopOpacity="0" />
                      </RadialGradient>
                    </Defs>
                    <Ellipse cx="48" cy="34" rx="46" ry="32" fill={`url(#${glowId})`} />
                  </Svg>
                </View>
              )}
              <View
                style={[
                  styles.iconStage,
                  { width: iconSize, height: iconSize },
                  isActive && styles.iconActive,
                ]}
              >
                <Image
                  source={item.icon}
                  resizeMode="contain"
                  style={styles.icon}
                />
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.label,
                  { fontSize: labelSize },
                  isActive && styles.labelActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    paddingTop: 2,
    paddingHorizontal: 8,
    zIndex: 30,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tabButton: {
    flex: 1,
    minHeight: 62,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    paddingHorizontal: 2,
    backgroundColor: 'transparent',
  },
  glowWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: '100%',
    height: '100%',
  },
  iconActive: {
    transform: [{ scale: 1.07 }],
  },
  label: {
    marginTop: -16,
    textAlign: 'center',
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    includeFontPadding: false,
    textShadowColor: 'rgba(0, 0, 0, 0.92)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  labelActive: {
    color: GOLD,
    fontFamily: FONTS.display,
    textShadowColor: 'rgba(0, 0, 0, 0.96)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
});
