import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { GOLD } from '../game/ludoTheme';
import { FONTS } from '../theme/typography';

type ConnectionLostModalProps = {
  visible: boolean;
  reconnecting: boolean;
  errorMessage?: string | null;
  onReconnect: () => void;
};

const WifiLostIcon = () => (
  <Svg width={36} height={36} viewBox="0 0 24 24" fill="none">
    <Path
      d="M2.5 9.5C7.9 4.7 16.1 4.7 21.5 9.5"
      stroke="#93C5FD"
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Path
      d="M5.8 13C9.3 9.9 14.7 9.9 18.2 13"
      stroke="#BFDBFE"
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Path
      d="M9.3 16.4C10.8 15.1 13.2 15.1 14.7 16.4"
      stroke="#FFFFFF"
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Circle cx="12" cy="19.5" r="1.4" fill={GOLD} />
    <Line
      x1="4"
      y1="4.5"
      x2="20"
      y2="20.5"
      stroke="#FCA5A5"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  </Svg>
);

export default function ConnectionLostModal({
  visible,
  reconnecting,
  errorMessage = null,
  onReconnect,
}: ConnectionLostModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View
        testID="online-connection-lost-modal"
        style={styles.overlay}
        accessibilityViewIsModal
      >
        <View style={styles.modalCard}>
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <LinearGradient id="connLostBg" x1="0.5" y1="0" x2="0.5" y2="1">
                <Stop offset="0" stopColor="#0D2F7A" />
                <Stop offset="0.55" stopColor="#071C4E" />
                <Stop offset="1" stopColor="#041030" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#connLostBg)" />
          </Svg>

          <View style={styles.topAccentBar} />

          <View style={styles.iconCircle}>
            <WifiLostIcon />
          </View>

          <Text style={styles.title}>Connection Lost!</Text>

          <Text style={styles.message}>
            {"Connection interrupted. Let's get you back into the game!"}
          </Text>

          {errorMessage ? (
            <Text testID="online-connection-error" style={styles.errorText}>
              {errorMessage}
            </Text>
          ) : null}

          <Pressable
            testID="online-connection-reconnect-btn"
            disabled={reconnecting}
            onPress={onReconnect}
            accessibilityRole="button"
            accessibilityLabel={reconnecting ? 'Reconnecting' : 'Reconnect'}
            style={({ pressed }) => [
              styles.reconnectBtn,
              pressed && !reconnecting && styles.btnPressed,
              reconnecting && styles.btnBusy,
            ]}
          >
            {reconnecting ? (
              <View style={styles.btnInnerRow}>
                <ActivityIndicator size="small" color="#061638" />
                <Text style={styles.reconnectBtnText}>Reconnecting…</Text>
              </View>
            ) : (
              <Text style={styles.reconnectBtnText}>Reconnect</Text>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 10, 28, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  modalCard: {
    width: '100%',
    maxWidth: 300,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: GOLD,
    overflow: 'hidden',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
    elevation: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
  },
  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: GOLD,
  },
  iconCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(30, 58, 138, 0.65)',
    borderWidth: 1.5,
    borderColor: 'rgba(147, 197, 253, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    color: '#FFFFFF',
    fontFamily: FONTS.display,
    fontSize: 20,
    textAlign: 'center',
    marginBottom: 6,
  },
  message: {
    color: '#DBEAFE',
    fontFamily: FONTS.medium,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 14,
  },
  errorText: {
    color: '#FCA5A5',
    fontFamily: FONTS.medium,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    marginBottom: 12,
  },
  reconnectBtn: {
    width: '100%',
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  btnInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reconnectBtnText: {
    color: '#061638',
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  btnBusy: {
    opacity: 0.82,
  },
});
