import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { FONTS } from '../theme/typography';

const LUDO_LOGO = require('../assets/ludoLogo.png');

type ExitConfirmationModalProps = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  subtitle?: string;
  cancelText?: string;
  confirmText?: string;
  busy?: boolean;
};

export default function ExitConfirmationModal({
  visible,
  onCancel,
  onConfirm,
  title = 'Exit Ludo Dice?',
  message = 'Are you sure you want to leave the game?',
  subtitle = 'Your next victory is just one game away!',
  cancelText = 'Stay',
  confirmText = 'Exit Game',
  busy = false,
}: ExitConfirmationModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={busy ? undefined : onCancel}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          disabled={busy}
          onPress={onCancel}
          accessibilityLabel="Close exit confirmation"
        />

        <View
          style={styles.modalCard}
          accessibilityRole="none"
        >
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <LinearGradient id="arenaModalBg" x1="0.5" y1="0" x2="0.5" y2="1">
                <Stop offset="0" stopColor="#0D2F7A" />
                <Stop offset="0.52" stopColor="#071C4E" />
                <Stop offset="1" stopColor="#041030" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#arenaModalBg)" />
          </Svg>

          <View style={styles.topAccentBar} />

          <View style={styles.iconContainer}>
            <Image
              source={LUDO_LOGO}
              resizeMode="contain"
              style={styles.logoImage}
            />
          </View>

          <Text style={styles.title}>{title}</Text>

          <Text style={styles.message}>{message}</Text>

          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          <View style={styles.divider} />

          <View style={styles.buttonRow}>
            <Pressable
              disabled={busy}
              style={({ pressed }) => [
                styles.stayButton,
                pressed && !busy && styles.buttonPressed,
                busy && { opacity: 0.55 },
              ]}
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel={cancelText}
            >
              <Text style={styles.stayButtonText}>{cancelText}</Text>
            </Pressable>

            <Pressable
              disabled={busy}
              style={({ pressed }) => [
                styles.exitButton,
                pressed && !busy && styles.buttonPressed,
                busy && { opacity: 0.55 },
              ]}
              onPress={onConfirm}
              accessibilityRole="button"
              accessibilityLabel={confirmText}
            >
              <Text style={styles.exitButtonText}>
                {busy ? 'Exiting…' : confirmText}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 10, 28, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },

  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#071C4E',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFC21A',
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 22,
    alignItems: 'center',
    overflow: 'hidden',

    elevation: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 22,
  },

  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 3,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: '#FFE26A',
    opacity: 0.85,
  },

  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(6, 22, 56, 0.9)',
    borderWidth: 1.5,
    borderColor: '#FFC21A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    padding: 6,
  },

  logoImage: {
    width: '100%',
    height: '100%',
  },

  title: {
    color: '#FFE26A',
    fontSize: 22,
    fontFamily: FONTS.heading,
    textAlign: 'center',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },

  message: {
    color: '#E8F0FF',
    fontSize: 14,
    fontFamily: FONTS.semibold,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
  },

  subtitle: {
    color: '#93C5FD',
    fontSize: 12,
    fontFamily: FONTS.medium,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
  },

  divider: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(255, 194, 26, 0.28)',
    marginTop: 18,
    marginBottom: 18,
  },

  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },

  stayButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#0B2B72',
    borderWidth: 1.5,
    borderColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },

  stayButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.button,
    letterSpacing: 0.2,
  },

  exitButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#FFC21A',
    borderWidth: 1.5,
    borderColor: '#FFE26A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },

  exitButtonText: {
    color: '#061638',
    fontSize: 14,
    fontFamily: FONTS.button,
    letterSpacing: 0.2,
  },

  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
