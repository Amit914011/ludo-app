import React, { useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SOCKET_BASE_URL } from '../services/api';

type AppealSheetModalProps = {
  visible: boolean;
  accessToken: string;
  matchId?: string | null;
  onClose: () => void;
};

export default function AppealSheetModal({
  visible,
  accessToken,
  matchId = null,
  onClose,
}: AppealSheetModalProps) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (!reason.trim()) {
      Alert.alert('Appeal', 'Please describe why you are appealing.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${SOCKET_BASE_URL}/api/v1/appeals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ matchId, reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Unable to submit appeal.');
      }
      setReason('');
      Alert.alert('Appeal Submitted', 'Our moderation team will review your appeal.');
      onClose();
    } catch (err) {
      Alert.alert('Appeal', err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>SUBMIT FAIR-PLAY APPEAL</Text>
          <Text style={styles.sub}>
            Appeals are reviewed within 7 days. Explain the match or cooldown context:
          </Text>
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={setReason}
            placeholder="Reason for appeal..."
            placeholderTextColor="#94A3B8"
            multiline
          />
          <View style={styles.row}>
            <TouchableOpacity style={styles.dimBtn} onPress={onClose}>
              <Text style={styles.dimText}>CANCEL</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.goldBtn}
              disabled={busy}
              onPress={() => void handleSubmit()}
            >
              <Text style={styles.goldText}>{busy ? 'SENDING...' : 'SUBMIT'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: '#0B2B78', borderWidth: 2, borderColor: '#FFC21A', borderRadius: 14, padding: 16, gap: 10 },
  title: { color: '#FFC21A', fontWeight: '900', fontSize: 15 },
  sub: { color: '#CBD5E1', fontSize: 12 },
  input: { backgroundColor: '#05153D', borderWidth: 1, borderColor: '#3B82F6', borderRadius: 8, padding: 10, color: '#FFFFFF', minHeight: 72, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10 },
  dimBtn: { flex: 1, backgroundColor: '#1E3A8A', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  dimText: { color: '#E2E8F0', fontWeight: '800', fontSize: 12 },
  goldBtn: { flex: 1, backgroundColor: '#FFC21A', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  goldText: { color: '#071E54', fontWeight: '900', fontSize: 12 },
});
