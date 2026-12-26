import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Pawn } from './LudoArt';
import { useReducedMotion } from './HomeAnimations';
import LiquidLightBorder from './LiquidLightBorder';
import { FONTS } from '../theme/typography';
import type { RoomColor } from '../services/realtimeClient';

const GOLD = '#FFC21A';

export const TOKEN_COLORS: {
  key: RoomColor;
  label: string;
  accent: string;
  bg: string;
}[] = [
  { key: 'red', label: 'Red', accent: '#EF4444', bg: 'rgba(185, 28, 28, 0.34)' },
  { key: 'green', label: 'Green', accent: '#22C55E', bg: 'rgba(21, 128, 61, 0.34)' },
  { key: 'yellow', label: 'Yellow', accent: '#FACC15', bg: 'rgba(161, 98, 7, 0.36)' },
  { key: 'blue', label: 'Blue', accent: '#38BDF8', bg: 'rgba(29, 78, 216, 0.34)' },
];

type Props = {
  visible: boolean;
  selectedColor: RoomColor | null;
  unavailableColors?: RoomColor[];
  busy?: boolean;
  confirmLabel?: string;
  onSelect: (color: RoomColor) => void;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function TokenColorModal({
  visible,
  selectedColor,
  unavailableColors = [],
  busy = false,
  confirmLabel = 'Confirm',
  onSelect,
  onConfirm,
  onCancel,
}: Props) {
  const reduced = useReducedMotion();
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible || !selectedColor || reduced) {
      pop.setValue(1);
      return;
    }
    pop.setValue(0.92);
    Animated.spring(pop, {
      toValue: 1,
      friction: 5,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [pop, reduced, selectedColor, visible]);

  const unavailableSet = new Set(unavailableColors);
  const selectedMeta = TOKEN_COLORS.find(c => c.key === selectedColor) || null;
  const canConfirm =
    Boolean(selectedColor) &&
    !unavailableSet.has(selectedColor as RoomColor) &&
    !busy;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheetWrap}>
          <LiquidLightBorder
            borderRadius={24}
            borderWidth={2}
            durationMs={4200}
            gradientId="tokenColorModal"
            innerBackgroundColor="#081A45"
          >
            <ScrollView
              contentContainerStyle={styles.body}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.title}>Choose Your Token Color</Text>
              <Text style={styles.subtitle}>
                Select the color of your gotis
              </Text>

              <View style={styles.grid}>
                {TOKEN_COLORS.map(c => {
                  const isTaken = unavailableSet.has(c.key);
                  const isSelected = selectedColor === c.key && !isTaken;
                  return (
                    <TouchableOpacity
                      key={c.key}
                      testID={`token-color-option-${c.key}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${c.label} token color`}
                      accessibilityState={{ selected: isSelected, disabled: isTaken || busy }}
                      activeOpacity={0.85}
                      disabled={isTaken || busy}
                      onPress={() => onSelect(c.key)}
                      style={[
                        styles.colorCard,
                        { backgroundColor: c.bg },
                        isSelected && {
                          borderColor: GOLD,
                          shadowColor: c.accent,
                          shadowOpacity: 0.75,
                          shadowRadius: 10,
                          elevation: 10,
                        },
                        isTaken && styles.takenCard,
                      ]}
                    >
                      <Animated.View
                        style={
                          isSelected ? { transform: [{ scale: pop }] } : undefined
                        }
                      >
                        <Pawn color={c.key} width={40} height={48} />
                      </Animated.View>
                      <Text
                        style={[
                          styles.colorLabel,
                          isSelected && styles.goldText,
                        ]}
                      >
                        {c.label}
                      </Text>
                      {isTaken ? (
                        <Text style={styles.takenBadge}>Taken</Text>
                      ) : isSelected ? (
                        <View style={styles.checkBadge}>
                          <Text style={styles.checkText}>✓</Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.selectedBar}>
                <Text testID="selected-color-label" style={styles.selectedText}>
                  {selectedMeta
                    ? `Selected Color: ${selectedMeta.label}`
                    : 'Tap a color above to continue'}
                </Text>
              </View>

              <View style={styles.actions}>
                <TouchableOpacity
                  testID="cancel-color-btn"
                  accessibilityRole="button"
                  accessibilityLabel="Cancel color selection"
                  disabled={busy}
                  onPress={onCancel}
                  style={[styles.cancelBtn, busy && styles.dim]}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  testID="confirm-color-btn"
                  accessibilityRole="button"
                  accessibilityLabel={confirmLabel}
                  disabled={!canConfirm}
                  onPress={onConfirm}
                  style={[styles.confirmBtn, !canConfirm && styles.dim]}
                >
                  <Text style={styles.confirmText}>
                    {busy ? 'Please wait…' : confirmLabel}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </LiquidLightBorder>
        </View>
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
    padding: 16,
  },
  sheetWrap: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
  },
  body: {
    padding: 18,
    gap: 12,
  },
  title: {
    color: '#FFFFFF',
    fontFamily: FONTS.display,
    fontSize: 19,
    textAlign: 'center',
  },
  subtitle: {
    color: '#C7DCFF',
    fontFamily: FONTS.medium,
    fontSize: 13,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  colorCard: {
    width: '48%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(147, 197, 253, 0.3)',
    gap: 6,
  },
  takenCard: {
    opacity: 0.42,
    borderColor: 'rgba(248, 113, 113, 0.5)',
  },
  colorLabel: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  goldText: {
    color: GOLD,
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    color: '#061638',
    fontSize: 13,
    fontWeight: '900',
  },
  takenBadge: {
    color: '#FCA5A5',
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  selectedBar: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(4, 35, 87, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.25)',
    alignItems: 'center',
  },
  selectedText: {
    color: '#FFE26A',
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 22,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: '#1D5FD0',
    borderBottomWidth: 4,
    borderBottomColor: '#0D3577',
  },
  cancelText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  confirmBtn: {
    flex: 1.4,
    borderRadius: 22,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: GOLD,
    borderBottomWidth: 4,
    borderBottomColor: '#B7810A',
  },
  confirmText: {
    color: '#061638',
    fontFamily: FONTS.display,
    fontSize: 14,
  },
  dim: {
    opacity: 0.5,
  },
});
