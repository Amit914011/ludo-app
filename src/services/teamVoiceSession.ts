import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  type AppStateStatus,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import {
  realtimeClient,
  type IceServerConfig,
  type TeamVoiceMicStatus,
} from './realtimeClient';

export type VoiceMicStatus = TeamVoiceMicStatus;

export type VoiceStatus =
  | 'disconnected'
  | 'requesting_permission'
  | 'connecting'
  | 'waiting'
  | 'connected'
  | 'reconnecting'
  | 'error';

type WebRtcAudioConstraints =
  | boolean
  | {
      googEchoCancellation?: boolean;
      googNoiseSuppression?: boolean;
      googAutoGainControl?: boolean;
    };

type WebRtcModule = {
  RTCPeerConnection: new (cfg: { iceServers: IceServerConfig[] }) => any;
  RTCSessionDescription: new (desc: { type: string; sdp: string }) => any;
  RTCIceCandidate: new (cand: {
    candidate: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
  }) => any;
  mediaDevices: {
    getUserMedia: (constraints: {
      audio: WebRtcAudioConstraints;
      video: boolean;
    }) => Promise<any>;
  };
};

type VoiceAudioNativeModule = {
  startVoiceAudio?: () => Promise<{ ok?: boolean; route?: string }>;
  stopVoiceAudio?: () => Promise<boolean>;
};

const MAX_ICE_RESTART_ATTEMPTS = 2;
const ENABLE_VOICE_DEBUG_LOGS = false;

function disableVerboseWebRtcLogs() {
  if (ENABLE_VOICE_DEBUG_LOGS) return;
  try {
    const dbg = require('debug') as {
      enable?: (ns: string) => void;
      disable?: () => void;
    };
    if (typeof dbg?.enable === 'function') {
      dbg.enable('-rn-webrtc:*');
    } else if (typeof dbg?.disable === 'function') {
      dbg.disable();
    }
  } catch {
    // ignore if debug package is not resolvable
  }
}

function voiceLog(event: string, details?: Record<string, unknown>) {
  if (ENABLE_VOICE_DEBUG_LOGS && typeof __DEV__ !== 'undefined' && __DEV__) {
    if (details) {
      console.log(`[TeamVoice] ${event}`, details);
    } else {
      console.log(`[TeamVoice] ${event}`);
    }
  }
}

function voiceWarn(
  event: string,
  err?: unknown,
  details?: Record<string, unknown>,
) {
  if (ENABLE_VOICE_DEBUG_LOGS && typeof __DEV__ !== 'undefined' && __DEV__) {
    const msg = err instanceof Error ? err.message : String(err ?? '');
    console.warn(`[TeamVoice] ${event}`, { ...(details || {}), error: msg });
  }
}

function loadWebRtc(): WebRtcModule | null {
  try {
    disableVerboseWebRtcLogs();
    const mod = require('react-native-webrtc') as Partial<WebRtcModule>;
    if (
      typeof mod?.RTCPeerConnection === 'function' &&
      typeof mod?.mediaDevices?.getUserMedia === 'function'
    ) {
      return mod as WebRtcModule;
    }
    return null;
  } catch (err) {
    voiceWarn('webrtc_module_load_failed', err);
    return null;
  }
}

function getVoiceAudioNative(): VoiceAudioNativeModule | null {
  if (Platform.OS !== 'android') return null;
  return (
    (NativeModules?.VoiceAudioModule as VoiceAudioNativeModule | undefined) ??
    null
  );
}

function cloneIceServers(servers: IceServerConfig[]): IceServerConfig[] {
  return (servers || []).map(s => ({
    ...s,
    urls: Array.isArray(s.urls) ? [...s.urls] : s.urls,
  }));
}

function hasTurnServer(servers: IceServerConfig[]): boolean {
  return (servers || []).some(s => {
    const urls = Array.isArray(s.urls) ? s.urls : [s.urls];
    return urls.some(u => typeof u === 'string' && /^turns?:/i.test(u));
  });
}

async function acquireMicrophoneStream(webrtc: WebRtcModule): Promise<any> {
  try {
    return await webrtc.mediaDevices.getUserMedia({
      audio: {
        googEchoCancellation: true,
        googNoiseSuppression: true,
        googAutoGainControl: true,
      },
      video: false,
    });
  } catch (err) {
    voiceWarn('getUserMedia_goog_constraints_fallback', err);
    return await webrtc.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });
  }
}

export function useTeamVoiceSession(
  matchId: string,
  enabledForMode: boolean,
) {
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('disconnected');
  const [isMuted, setIsMuted] = useState(true);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [teammateInVoice, setTeammateInVoice] = useState(false);
  const [remoteVoiceStatuses, setRemoteVoiceStatuses] = useState<
    Record<string, VoiceMicStatus>
  >({});

  const epochRef = useRef(0);
  const joiningRef = useRef(false);
  const voiceStatusRef = useRef<VoiceStatus>('disconnected');
  voiceStatusRef.current = voiceStatus;
  const mutedRef = useRef(true);
  mutedRef.current = isMuted;

  const localStreamRef = useRef<any>(null);
  const remoteStreamsRef = useRef<Map<string, any>>(new Map());
  const peersRef = useRef<Map<string, any>>(new Map());
  const pendingIceRef = useRef<Map<string, any[]>>(new Map());
  const peerOpsRef = useRef<Map<string, Promise<void>>>(new Map());
  const iceRestartAttemptsRef = useRef<Map<string, number>>(new Map());
  const iceRestartInFlightRef = useRef<Set<string>>(new Set());
  const disconnectTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const iceConfigRef = useRef<IceServerConfig[]>([]);

  const isPeerAlive = useCallback((peerUserId: string, pc: any, epoch: number) => {
    if (epochRef.current !== epoch || !pc) return false;
    if (peersRef.current.get(peerUserId) !== pc) return false;
    const st = pc.connectionState || pc.iceConnectionState;
    return st !== 'closed';
  }, []);

  const enqueuePeerOp = useCallback(
    (peerUserId: string, fn: () => Promise<void>) => {
      const prev = peerOpsRef.current.get(peerUserId) || Promise.resolve();
      const next = prev
        .catch(() => {})
        .then(fn)
        .catch(err => {
          voiceWarn('peer_op_unhandled', err, { peerUserId });
        });
      peerOpsRef.current.set(peerUserId, next);
      return next;
    },
    [],
  );

  const closePeer = useCallback((peerUserId: string) => {
    const dt = disconnectTimersRef.current.get(peerUserId);
    if (dt) {
      clearTimeout(dt);
      disconnectTimersRef.current.delete(peerUserId);
    }
    const pc = peersRef.current.get(peerUserId);
    peersRef.current.delete(peerUserId);
    pendingIceRef.current.delete(peerUserId);
    remoteStreamsRef.current.delete(peerUserId);
    peerOpsRef.current.delete(peerUserId);
    iceRestartAttemptsRef.current.delete(peerUserId);
    iceRestartInFlightRef.current.delete(peerUserId);
    if (pc) {
      try {
        pc.onicecandidate = null;
        pc.onicegatheringstatechange = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
      } catch (err) {
        voiceWarn('peer_close_error', err, { peerUserId });
      }
    }
  }, []);

  const syncAllPeersState = useCallback((epoch: number) => {
    if (epochRef.current !== epoch || !localStreamRef.current) return;

    const pcs = [...peersRef.current.values()];
    if (pcs.length === 0) {
      setVoiceStatus('waiting');
      setVoiceError(null);
      return;
    }

    let hasConnected = false;
    let hasReconnecting = false;
    let hasConnecting = false;
    let failedCount = 0;

    for (const pc of pcs) {
      const st = pc.connectionState || pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') {
        hasConnected = true;
      } else if (st === 'disconnected') {
        hasReconnecting = true;
      } else if (st === 'failed') {
        failedCount += 1;
      } else if (st !== 'closed') {
        hasConnecting = true;
      }
    }

    if (hasConnected) {
      setVoiceStatus('connected');
      setVoiceError(null);
    } else if (hasReconnecting) {
      setVoiceStatus('reconnecting');
    } else if (hasConnecting) {
      setVoiceStatus('connecting');
    } else if (failedCount === pcs.length) {
      setVoiceStatus('error');
      const turnConfigured = hasTurnServer(iceConfigRef.current);
      voiceWarn('all_peers_ice_failed', undefined, {
        matchId,
        turnConfigured,
      });
    }
  }, [matchId]);

  const cleanupLocalMediaAndPeers = useCallback(() => {
    epochRef.current += 1;
    joiningRef.current = false;
    if (peersRef.current.size > 0 || localStreamRef.current) {
      voiceLog('cleanup_voice_resources', {
        matchId,
        peerCount: peersRef.current.size,
      });
    }
    for (const peerId of [...peersRef.current.keys()]) {
      closePeer(peerId);
    }
    peersRef.current.clear();
    pendingIceRef.current.clear();
    remoteStreamsRef.current.clear();
    peerOpsRef.current.clear();
    iceRestartAttemptsRef.current.clear();
    iceRestartInFlightRef.current.clear();
    for (const dt of disconnectTimersRef.current.values()) {
      clearTimeout(dt);
    }
    disconnectTimersRef.current.clear();

    if (localStreamRef.current) {
      try {
        const tracks = localStreamRef.current.getTracks?.() || [];
        for (const t of tracks) {
          t.stop?.();
        }
      } catch (err) {
        voiceWarn('local_track_stop_error', err);
      }
      localStreamRef.current = null;
    }
    getVoiceAudioNative()
      ?.stopVoiceAudio?.()
      .catch(err => voiceWarn('android_audio_stop_failed', err));
    setTeammateInVoice(false);
    setRemoteVoiceStatuses({});
  }, [closePeer, matchId]);

  const leaveVoice = useCallback(async () => {
    cleanupLocalMediaAndPeers();
    setVoiceStatus('disconnected');
    setIsMuted(true);
    mutedRef.current = true;
    setVoiceError(null);
    await realtimeClient.leaveTeamVoice?.(matchId).catch(err => {
      voiceWarn('leaveTeamVoice_failed', err, { matchId });
    });
  }, [cleanupLocalMediaAndPeers, matchId]);

  const logSelectedCandidatePair = useCallback(
    async (peerUserId: string, pc: any, epoch: number) => {
      if (typeof __DEV__ === 'undefined' || !__DEV__) return;
      if (!isPeerAlive(peerUserId, pc, epoch) || typeof pc?.getStats !== 'function') {
        return;
      }
      try {
        const stats = await pc.getStats();
        if (!stats || typeof stats.forEach !== 'function') return;
        let selectedPair: any = null;
        const candidates = new Map<string, any>();
        stats.forEach((report: any) => {
          if (
            report?.type === 'local-candidate' ||
            report?.type === 'remote-candidate'
          ) {
            candidates.set(report.id, report);
          } else if (
            report?.type === 'candidate-pair' &&
            (report.selected || (report.nominated && report.state === 'succeeded'))
          ) {
            selectedPair = report;
          }
        });
        if (!selectedPair) return;
        const localCand = candidates.get(selectedPair.localCandidateId);
        const remoteCand = candidates.get(selectedPair.remoteCandidateId);
        const localType = localCand?.candidateType || 'unknown';
        const remoteType = remoteCand?.candidateType || 'unknown';
        const isRelay = localType === 'relay' || remoteType === 'relay';
        voiceLog('selected_candidate_pair', {
          peerUserId,
          connectionType: isRelay ? 'relay' : 'direct',
          localCandidateType: localType,
          remoteCandidateType: remoteType,
          protocol: localCand?.protocol || selectedPair.protocol || 'unknown',
        });
      } catch {
        // ignore stats inspection errors
      }
    },
    [isPeerAlive],
  );

  const attemptIceRestart = useCallback(
    (peerUserId: string, pc: any, epoch: number) => {
      if (iceRestartInFlightRef.current.has(peerUserId)) return;
      const attempts = iceRestartAttemptsRef.current.get(peerUserId) || 0;
      if (attempts >= MAX_ICE_RESTART_ATTEMPTS) return;
      iceRestartAttemptsRef.current.set(peerUserId, attempts + 1);
      iceRestartInFlightRef.current.add(peerUserId);
      voiceLog('attempt_ice_restart', {
        peerUserId,
        attempt: attempts + 1,
      });
      void enqueuePeerOp(peerUserId, async () => {
        try {
          if (!isPeerAlive(peerUserId, pc, epoch)) return;
          pc.restartIce?.();
          const offer = await pc.createOffer({ iceRestart: true });
          if (!isPeerAlive(peerUserId, pc, epoch)) return;
          await pc.setLocalDescription(offer);
          if (!isPeerAlive(peerUserId, pc, epoch)) return;
          await realtimeClient.sendTeamVoiceOffer?.(matchId, peerUserId, {
            type: offer.type,
            sdp: offer.sdp,
          });
        } catch (err) {
          voiceWarn('ice_restart_failed', err, { peerUserId });
        } finally {
          iceRestartInFlightRef.current.delete(peerUserId);
        }
      });
    },
    [enqueuePeerOp, isPeerAlive, matchId],
  );

  const createPeerConnection = useCallback(
    (peerUserId: string, webrtc: WebRtcModule, epoch: number) => {
      const existing = peersRef.current.get(peerUserId);
      if (existing) {
        const st = existing.connectionState || existing.iceConnectionState;
        if (st !== 'closed' && st !== 'failed') {
          return existing;
        }
        closePeer(peerUserId);
      }

      const pc = new webrtc.RTCPeerConnection({
        iceServers: cloneIceServers(iceConfigRef.current),
      });

      if (localStreamRef.current) {
        const audioTracks = localStreamRef.current.getAudioTracks?.() || [];
        const existingSenders = pc.getSenders?.() || [];
        for (const track of audioTracks) {
          if (track?.readyState === 'ended') continue;
          const alreadyAttached = existingSenders.some(
            (s: any) => s?.track && s.track === track,
          );
          if (!alreadyAttached) {
            pc.addTrack(track, localStreamRef.current);
          }
        }
      }

      pc.ontrack = (evt: { track?: any; streams?: any[] }) => {
        if (!isPeerAlive(peerUserId, pc, epoch)) return;
        if (evt?.track) {
          evt.track.enabled = true;
        }
        const stream = evt?.streams?.[0];
        if (stream) {
          for (const t of stream.getAudioTracks?.() || []) {
            t.enabled = true;
          }
          remoteStreamsRef.current.set(peerUserId, stream);
        }
        voiceLog('remote_track_received', {
          peerUserId,
          trackId: evt?.track?.id,
          readyState: evt?.track?.readyState,
          streamsCount: evt?.streams?.length ?? 0,
        });
      };

      pc.onicecandidate = (evt: { candidate?: any }) => {
        if (!isPeerAlive(peerUserId, pc, epoch) || !evt?.candidate) return;
        const c = evt.candidate;
        realtimeClient
          .sendTeamVoiceIceCandidate?.(matchId, peerUserId, {
            candidate: c.candidate,
            sdpMid: c.sdpMid ?? null,
            sdpMLineIndex: c.sdpMLineIndex ?? null,
          })
          ?.catch?.(err => {
            voiceWarn('send_ice_failed', err, { peerUserId });
          });
      };

      pc.onicegatheringstatechange = () => {
        if (!isPeerAlive(peerUserId, pc, epoch)) return;
        voiceLog('ice_gathering_state', {
          peerUserId,
          state: pc.iceGatheringState,
        });
      };

      const handleConnState = () => {
        if (!isPeerAlive(peerUserId, pc, epoch)) return;
        const st = pc.connectionState || pc.iceConnectionState;
        voiceLog('peer_connection_state', {
          peerUserId,
          connectionState: pc.connectionState,
          iceConnectionState: pc.iceConnectionState,
        });
        if (st === 'connected' || st === 'completed') {
          const dt = disconnectTimersRef.current.get(peerUserId);
          if (dt) {
            clearTimeout(dt);
            disconnectTimersRef.current.delete(peerUserId);
          }
          iceRestartAttemptsRef.current.set(peerUserId, 0);
          void logSelectedCandidatePair(peerUserId, pc, epoch);
        } else if (st === 'failed') {
          const dt = disconnectTimersRef.current.get(peerUserId);
          if (dt) {
            clearTimeout(dt);
            disconnectTimersRef.current.delete(peerUserId);
          }
          attemptIceRestart(peerUserId, pc, epoch);
        } else if (st === 'disconnected') {
          if (!disconnectTimersRef.current.has(peerUserId)) {
            const timer = setTimeout(() => {
              disconnectTimersRef.current.delete(peerUserId);
              if (!isPeerAlive(peerUserId, pc, epoch)) return;
              const cur = pc.connectionState || pc.iceConnectionState;
              if (cur === 'disconnected' || cur === 'failed') {
                attemptIceRestart(peerUserId, pc, epoch);
              }
            }, 1500);
            disconnectTimersRef.current.set(peerUserId, timer);
          }
        }
        syncAllPeersState(epoch);
      };

      pc.onconnectionstatechange = handleConnState;
      pc.oniceconnectionstatechange = handleConnState;

      peersRef.current.set(peerUserId, pc);
      return pc;
    },
    [
      attemptIceRestart,
      closePeer,
      isPeerAlive,
      logSelectedCandidatePair,
      matchId,
      syncAllPeersState,
    ],
  );

  const flushPendingIce = useCallback(
    async (peerUserId: string, pc: any, webrtc: WebRtcModule, epoch: number) => {
      const queued = pendingIceRef.current.get(peerUserId) || [];
      pendingIceRef.current.delete(peerUserId);
      for (const cand of queued) {
        if (!isPeerAlive(peerUserId, pc, epoch)) return;
        try {
          await pc.addIceCandidate(new webrtc.RTCIceCandidate(cand));
        } catch (err) {
          voiceWarn('flush_ice_candidate_failed', err, { peerUserId });
        }
      }
    },
    [isPeerAlive],
  );

  const joinVoice = useCallback(async () => {
    const activeStatus = voiceStatusRef.current;
    if (
      !enabledForMode ||
      !matchId ||
      joiningRef.current ||
      activeStatus === 'connected' ||
      activeStatus === 'waiting' ||
      activeStatus === 'connecting' ||
      activeStatus === 'requesting_permission'
    ) {
      return;
    }
    joiningRef.current = true;
    const myEpoch = ++epochRef.current;
    setVoiceError(null);

    try {
      const webrtc = loadWebRtc();
      if (!webrtc) {
        setVoiceStatus('error');
        setVoiceError(
          'WebRTC native module unavailable. Rebuild Android app to enable voice.',
        );
        return;
      }

      if (Platform.OS === 'android') {
        setVoiceStatus('requesting_permission');
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message:
              'Ludo Dice needs microphone access for team-only voice chat.',
            buttonPositive: 'Allow',
            buttonNegative: 'Deny',
          },
        );
        if (epochRef.current !== myEpoch) return;
        voiceLog('mic_permission_result', { granted });
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          setIsMuted(true);
          setVoiceStatus('error');
          setVoiceError(
            granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
              ? 'Microphone permission blocked. Enable Microphone in Android Settings.'
              : 'Microphone permission denied. Tap Unmute to allow microphone access.',
          );
          return;
        }
      }

      setVoiceStatus('connecting');

      const audioRoute = await getVoiceAudioNative()
        ?.startVoiceAudio?.()
        .catch(err => {
          voiceWarn('android_audio_start_failed', err);
          return null;
        });
      if (audioRoute) {
        voiceLog('android_audio_routed', audioRoute);
      }

      const stream = await acquireMicrophoneStream(webrtc);
      if (epochRef.current !== myEpoch) {
        for (const t of stream?.getTracks?.() || []) t.stop?.();
        return;
      }
      const audioTracks = stream?.getAudioTracks?.() || [];
      if (audioTracks.length === 0) {
        throw new Error('Microphone audio track unavailable.');
      }
      for (const t of audioTracks) {
        t.enabled = !mutedRef.current;
      }
      localStreamRef.current = stream;
      voiceLog('mic_track_acquired', {
        trackCount: audioTracks.length,
        trackId: audioTracks[0]?.id,
        readyState: audioTracks[0]?.readyState,
      });

      const res = await realtimeClient.joinTeamVoice?.(matchId);
      if (epochRef.current !== myEpoch) {
        cleanupLocalMediaAndPeers();
        return;
      }
      if (!res || !res.ok) {
        cleanupLocalMediaAndPeers();
        setVoiceStatus('error');
        setVoiceError(res?.message || 'Unable to join team voice.');
        return;
      }

      iceConfigRef.current = res.iceServers || [];
      const existingPeers = res.peers || [];
      if (res.peerStatuses) {
        setRemoteVoiceStatuses(prev => ({
          ...prev,
          ...res.peerStatuses,
        }));
      }
      voiceLog('joined_voice_room', {
        matchId,
        team: res.team,
        peersCount: existingPeers.length,
        iceServersCount: iceConfigRef.current.length,
        turnConfigured: hasTurnServer(iceConfigRef.current),
      });
      setTeammateInVoice(existingPeers.length > 0);

      if (existingPeers.length === 0) {
        setVoiceStatus('waiting');
        setVoiceError(null);
        return;
      }

      for (const peerId of existingPeers) {
        void enqueuePeerOp(peerId, async () => {
          if (epochRef.current !== myEpoch) return;
          const pc = createPeerConnection(peerId, webrtc, myEpoch);
          const offer = await pc.createOffer({});
          if (!isPeerAlive(peerId, pc, myEpoch)) return;
          await pc.setLocalDescription(offer);
          if (!isPeerAlive(peerId, pc, myEpoch)) return;
          await realtimeClient.sendTeamVoiceOffer?.(matchId, peerId, {
            type: offer.type,
            sdp: offer.sdp,
          });
        });
      }
    } catch (err) {
      if (epochRef.current !== myEpoch) return;
      voiceWarn('join_voice_failed', err, { matchId });
      cleanupLocalMediaAndPeers();
      setVoiceStatus('error');
      setVoiceError(
        err instanceof Error ? err.message : 'Unable to start team voice.',
      );
    } finally {
      joiningRef.current = false;
    }
  }, [
    cleanupLocalMediaAndPeers,
    createPeerConnection,
    enabledForMode,
    enqueuePeerOp,
    isPeerAlive,
    matchId,
  ]);

  const toggleMute = useCallback(() => {
    if (joiningRef.current) return;
    if (!localStreamRef.current) {
      if (enabledForMode && matchId) {
        setIsMuted(false);
        mutedRef.current = false;
        void joinVoice();
      }
      return;
    }
    const audioTracks = localStreamRef.current.getAudioTracks?.() || [];
    const liveTracks = audioTracks.filter((t: any) => t?.readyState !== 'ended');
    if (liveTracks.length === 0) {
      // Track is missing or ended; re-acquire safely without faking unmuted state
      setIsMuted(true);
      mutedRef.current = true;
      setVoiceError('Microphone track unavailable. Reconnecting audio…');
      if (enabledForMode && matchId) {
        cleanupLocalMediaAndPeers();
        void joinVoice();
      }
      return;
    }
    const nextMuted = !mutedRef.current;
    for (const t of liveTracks) {
      t.enabled = !nextMuted;
    }
    const actuallyUnmuted = liveTracks.some((t: any) => t?.enabled !== false);
    const actualMuted = !actuallyUnmuted;
    mutedRef.current = actualMuted;
    setIsMuted(actualMuted);
    voiceLog('toggle_mute', { muted: actualMuted });
  }, [cleanupLocalMediaAndPeers, enabledForMode, joinVoice, matchId]);

  useEffect(() => {
    if (!enabledForMode) return;

    const offJoined = realtimeClient.onTeamVoicePeerJoined?.(evt => {
      if (evt.matchId !== matchId) return;
      voiceLog('peer_joined_voice', { peerUserId: evt.userId });
      setTeammateInVoice(true);
      if (localStreamRef.current && peersRef.current.size === 0) {
        setVoiceStatus('connecting');
      }
    });

    const offLeft = realtimeClient.onTeamVoicePeerLeft?.(evt => {
      if (evt.matchId !== matchId) return;
      voiceLog('peer_left_voice', { peerUserId: evt.userId });
      closePeer(evt.userId);
      setRemoteVoiceStatuses(prev => ({
        ...prev,
        [evt.userId]: 'disconnected',
      }));
      setTeammateInVoice(peersRef.current.size > 0);
      syncAllPeersState(epochRef.current);
    });

    const offStatus = realtimeClient.onTeamVoiceStatus?.(evt => {
      if (evt.matchId !== matchId) return;
      setRemoteVoiceStatuses(prev => {
        if (prev[evt.userId] === evt.status) return prev;
        return { ...prev, [evt.userId]: evt.status };
      });
    });

    const offOffer = realtimeClient.onTeamVoiceOffer?.(evt => {
      if (evt.matchId !== matchId || !evt.sdp || !localStreamRef.current) return;
      const webrtc = loadWebRtc();
      if (!webrtc) return;
      const epoch = epochRef.current;
      void enqueuePeerOp(evt.fromUserId, async () => {
        if (epochRef.current !== epoch || !localStreamRef.current) return;
        let pc = createPeerConnection(evt.fromUserId, webrtc, epoch);
        try {
          if (pc.signalingState === 'have-local-offer') {
            voiceLog('offer_glare_rollback', { fromUserId: evt.fromUserId });
            try {
              await pc.setLocalDescription({ type: 'rollback' });
            } catch {
              closePeer(evt.fromUserId);
              pc = createPeerConnection(evt.fromUserId, webrtc, epoch);
            }
          }
          if (!isPeerAlive(evt.fromUserId, pc, epoch)) return;
          await pc.setRemoteDescription(new webrtc.RTCSessionDescription(evt.sdp!));
          if (!isPeerAlive(evt.fromUserId, pc, epoch)) return;
          await flushPendingIce(evt.fromUserId, pc, webrtc, epoch);
          if (!isPeerAlive(evt.fromUserId, pc, epoch)) return;
          const answer = await pc.createAnswer();
          if (!isPeerAlive(evt.fromUserId, pc, epoch)) return;
          await pc.setLocalDescription(answer);
          if (!isPeerAlive(evt.fromUserId, pc, epoch)) return;
          await realtimeClient.sendTeamVoiceAnswer?.(matchId, evt.fromUserId, {
            type: answer.type,
            sdp: answer.sdp,
          });
          setTeammateInVoice(true);
        } catch (err) {
          voiceWarn('offer_negotiation_failed', err, {
            fromUserId: evt.fromUserId,
          });
        }
      });
    });

    const offAnswer = realtimeClient.onTeamVoiceAnswer?.(evt => {
      if (evt.matchId !== matchId || !evt.sdp) return;
      const webrtc = loadWebRtc();
      if (!webrtc) return;
      const epoch = epochRef.current;
      void enqueuePeerOp(evt.fromUserId, async () => {
        const pc = peersRef.current.get(evt.fromUserId);
        if (!isPeerAlive(evt.fromUserId, pc, epoch)) return;
        try {
          await pc.setRemoteDescription(new webrtc.RTCSessionDescription(evt.sdp!));
          if (!isPeerAlive(evt.fromUserId, pc, epoch)) return;
          await flushPendingIce(evt.fromUserId, pc, webrtc, epoch);
        } catch (err) {
          voiceWarn('answer_negotiation_failed', err, {
            fromUserId: evt.fromUserId,
          });
        }
      });
    });

    const offIce = realtimeClient.onTeamVoiceIceCandidate?.(evt => {
      if (evt.matchId !== matchId || !evt.candidate) return;
      const webrtc = loadWebRtc();
      if (!webrtc) return;
      const epoch = epochRef.current;
      void enqueuePeerOp(evt.fromUserId, async () => {
        if (epochRef.current !== epoch) return;
        const pc = peersRef.current.get(evt.fromUserId);
        if (!pc || !pc.remoteDescription) {
          const q = pendingIceRef.current.get(evt.fromUserId) || [];
          q.push(evt.candidate);
          pendingIceRef.current.set(evt.fromUserId, q);
          return;
        }
        if (!isPeerAlive(evt.fromUserId, pc, epoch)) return;
        try {
          await pc.addIceCandidate(new webrtc.RTCIceCandidate(evt.candidate!));
        } catch (err) {
          voiceWarn('add_ice_candidate_failed', err, {
            fromUserId: evt.fromUserId,
          });
        }
      });
    });

    let wasDisconnected = false;
    const offConn = realtimeClient.onConnectionStateChange?.(state => {
      if (state === 'connecting' || state === 'disconnected' || state === 'error') {
        if (localStreamRef.current) {
          wasDisconnected = true;
          setVoiceStatus('reconnecting');
          voiceLog('socket_disconnected_during_voice', { state });
        }
        return;
      }
      if (state === 'connected' && wasDisconnected && localStreamRef.current) {
        wasDisconnected = false;
        const epoch = epochRef.current;
        const webrtc = loadWebRtc();
        voiceLog('socket_reconnected_resync_voice', { matchId });
        realtimeClient
          .joinTeamVoice?.(matchId)
          .then(res => {
            if (epochRef.current !== epoch || !res?.ok) return;
            iceConfigRef.current = res.iceServers || [];
            const activePeers = res.peers || [];
            if (res.peerStatuses) {
              setRemoteVoiceStatuses(prev => ({
                ...prev,
                ...res.peerStatuses,
              }));
            }
            setTeammateInVoice(activePeers.length > 0);
            for (const peerId of activePeers) {
              const existingPc = peersRef.current.get(peerId);
              const cur = existingPc
                ? existingPc.connectionState || existingPc.iceConnectionState
                : null;
              if (existingPc && cur !== 'closed') {
                if (cur !== 'connected' && cur !== 'completed') {
                  iceRestartAttemptsRef.current.set(peerId, 0);
                  attemptIceRestart(peerId, existingPc, epoch);
                }
              } else if (webrtc) {
                void enqueuePeerOp(peerId, async () => {
                  if (epochRef.current !== epoch) return;
                  const pc = createPeerConnection(peerId, webrtc, epoch);
                  const offer = await pc.createOffer({});
                  if (!isPeerAlive(peerId, pc, epoch)) return;
                  await pc.setLocalDescription(offer);
                  if (!isPeerAlive(peerId, pc, epoch)) return;
                  await realtimeClient.sendTeamVoiceOffer?.(matchId, peerId, {
                    type: offer.type,
                    sdp: offer.sdp,
                  });
                });
              }
            }
            syncAllPeersState(epoch);
          })
          .catch(err => voiceWarn('voice_resync_failed', err));
      }
    });

    const appStateSub = AppState.addEventListener?.(
      'change',
      (nextState: AppStateStatus) => {
        if (!localStreamRef.current) return;
        voiceLog('app_state_change', { nextState });
        if (nextState === 'active') {
          getVoiceAudioNative()
            ?.startVoiceAudio?.()
            .catch(err => voiceWarn('android_audio_resume_failed', err));
          syncAllPeersState(epochRef.current);
        }
      },
    );

    return () => {
      offJoined?.();
      offLeft?.();
      offStatus?.();
      offOffer?.();
      offAnswer?.();
      offIce?.();
      offConn?.();
      appStateSub?.remove?.();
    };
  }, [
    attemptIceRestart,
    closePeer,
    createPeerConnection,
    enabledForMode,
    enqueuePeerOp,
    flushPendingIce,
    isPeerAlive,
    matchId,
    syncAllPeersState,
  ]);

  const localVoiceMicStatus: VoiceMicStatus =
    voiceStatus === 'connected'
      ? isMuted
        ? 'muted'
        : 'unmuted'
      : 'disconnected';

  const lastPublishedStatusRef = useRef<VoiceMicStatus>('disconnected');
  useEffect(() => {
    if (!enabledForMode || !matchId) return;
    if (lastPublishedStatusRef.current === localVoiceMicStatus) return;
    lastPublishedStatusRef.current = localVoiceMicStatus;
    realtimeClient
      .sendTeamVoiceStatus?.(matchId, localVoiceMicStatus)
      ?.catch?.(() => {});
  }, [enabledForMode, localVoiceMicStatus, matchId]);

  useEffect(() => {
    lastPublishedStatusRef.current = 'disconnected';
    setVoiceStatus('disconnected');
    setIsMuted(true);
    mutedRef.current = true;
    setVoiceError(null);
    setRemoteVoiceStatuses({});
    if (enabledForMode && matchId) {
      void joinVoice();
    }
    return () => {
      cleanupLocalMediaAndPeers();
      realtimeClient.leaveTeamVoice?.(matchId).catch(() => {});
    };
  }, [cleanupLocalMediaAndPeers, enabledForMode, joinVoice, matchId]);

  return {
    voiceStatus,
    isMuted,
    voiceError,
    teammateInVoice,
    localVoiceMicStatus,
    remoteVoiceStatuses,
    joinVoice,
    leaveVoice,
    toggleMute,
  };
}
