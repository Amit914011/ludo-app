import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useReducedMotion } from './HomeAnimations';
import { Crown } from './LudoArt';

export type LevelUpOverlayProps = {
  visible: boolean;
  newLevel: number;
  xpGained: number;
  onClose: () => void;
};

export default function LevelUpOverlay({
  visible,
  newLevel,
  xpGained,
  onClose,
}: LevelUpOverlayProps) {
  const reducedMotion = useReducedMotion();
  const scaleAnim = useRef(new Animated.Value(0.6)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      scaleAnim.setValue(1);
      opacityAnim.setValue(1);
      return;
    }
    scaleAnim.setValue(0.65);
    opacityAnim.setValue(0);
    const anim = Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [opacityAnim, reducedMotion, scaleAnim, visible]);

  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="none">
      <View style={styles.backdrop}>
        <Animated.View
          testID="level-up-overlay-card"
          style={[
            styles.card,
            {
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <Crown width={52} height={44} />
          <Text style={styles.heading}>LEVEL UP!</Text>
          <Text style={styles.levelText}>LEVEL {newLevel}</Text>
          <Text style={styles.subText}>+{xpGained} XP Earned</Text>
          <Text style={styles.rewardHint}>
            Milestone reward unlocked in your Profile!
          </Text>
          <TouchableOpacity
            testID="level-up-close-btn"
            accessibilityLabel="Continue after level up"
            style={styles.btn}
            onPress={onClose}
          >
            <Text style={styles.btnText}>AWESOME</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 28, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0B3F8F',
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: '#FFC21A',
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  heading: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 24,
    letterSpacing: 1.5,
  },
  levelText: {
    color: '#FFC21A',
    fontWeight: '900',
    fontSize: 32,
  },
  subText: {
    color: '#93C5FD',
    fontWeight: '800',
    fontSize: 14,
  },
  rewardHint: {
    color: '#E0F2FE',
    fontWeight: '600',
    fontSize: 12,
    textAlign: 'center',
  },
  btn: {
    marginTop: 8,
    backgroundColor: '#FFC21A',
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  btnText: {
    color: '#071E54',
    fontWeight: '900',
    fontSize: 14,
  },
});
