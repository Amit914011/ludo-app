
import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type ExitConfirmationModalProps = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  subtitle?: string;
  cancelText?: string;
  confirmText?: string;
};

export default function ExitConfirmationModal({
  visible,
  onCancel,
  onConfirm,
  title = 'Exit Ludo King?',
  message = 'Are you sure you want to leave the game?',
  subtitle = 'Your next victory is just one game away!',
  cancelText = 'Stay',
  confirmText = 'Exit Game',
}: ExitConfirmationModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
          accessibilityLabel="Close exit confirmation"
        />

        <View
          style={styles.modalCard}
          accessibilityRole="none"
        >
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>🎮</Text>
          </View>

          <Text style={styles.title}>{title}</Text>

          <Text style={styles.message}>{message}</Text>

          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          <View style={styles.buttonRow}>
            <Pressable
              style={({ pressed }) => [
                styles.stayButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel={cancelText}
            >
              <Text style={styles.stayButtonText}>{cancelText}</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.exitButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={onConfirm}
              accessibilityRole="button"
              accessibilityLabel={confirmText}
            >
              <Text style={styles.exitButtonText}>{confirmText}</Text>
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
    backgroundColor: 'rgba(5, 3, 15, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 26,
  },

  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1C1731',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#59436F',
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 22,
    alignItems: 'center',

    elevation: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
  },

  iconContainer: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: '#302544',
    borderWidth: 1,
    borderColor: '#66503E',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },

  icon: {
    fontSize: 34,
  },

  title: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.3,
  },

  message: {
    color: '#E2DCEC',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 12,
  },

  subtitle: {
    color: '#B6A9CC',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 25,
  },

  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },

  stayButton: {
    flex: 1,
    minHeight: 50,
    borderRadius: 15,
    backgroundColor: '#302844',
    borderWidth: 1,
    borderColor: '#57496D',
    alignItems: 'center',
    justifyContent: 'center',
  },

  stayButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  exitButton: {
    flex: 1,
    minHeight: 50,
    borderRadius: 15,
    backgroundColor: '#F5C66B',
    alignItems: 'center',
    justifyContent: 'center',
  },

  exitButtonText: {
    color: '#21162A',
    fontSize: 14,
    fontWeight: '900',
  },

  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
});
