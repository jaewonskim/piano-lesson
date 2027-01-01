import { useCallback, useEffect, useRef, useState } from 'react';
import type { MidiDeviceInfo } from '../types/music';

export type MidiConnectionStatus = 'unsupported' | 'idle' | 'connecting' | 'connected' | 'error';
export type MidiErrorKind = 'platform' | 'permission' | 'other';

interface UseWebMidiOptions {
  onNoteOn: (midi: number, velocity: number, deviceName: string) => void;
  onNoteOff: (midi: number) => void;
}

export interface UseWebMidiResult {
  supported: boolean;
  status: MidiConnectionStatus;
  devices: MidiDeviceInfo[];
  selectedDeviceId: string; // 'all' or specific MIDIInput.id
  setSelectedDeviceId: (id: string) => void;
  error: string | null;
  errorKind: MidiErrorKind | null;
  isRecovering: boolean;
  isAutoWatching: boolean;
  lastActivityAt: number | null;
  lastMessageLabel: string | null;
  connect: () => Promise<void>;
  recover: () => Promise<void>;
  disconnect: () => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function classifyMidiError(err: unknown): { kind: MidiErrorKind; message: string } {
  const rawName = err instanceof Error ? err.name : '';
  const rawMsg = err instanceof Error ? err.message : String(err || '알 수 없는 오류');
  const combined = `${rawName} ${rawMsg}`.toLowerCase();

  if (
    combined.includes('platform dependent') ||
    combined.includes('initialization') ||
    rawName === 'AbortError' ||
    rawName === 'InvalidStateError'
  ) {
    return {
      kind: 'platform',
      message: `OS/브라우저 MIDI 드라이버 초기화에 실패했습니다. (${rawMsg})`,
    };
  }

  if (
    rawName === 'SecurityError' ||
    rawName === 'NotAllowedError' ||
    combined.includes('permission') ||
    combined.includes('denied')
  ) {
    return {
      kind: 'permission',
      message: `브라우저의 MIDI 장치 접근 권한이 거부되었거나 차단되었습니다. (${rawMsg})`,
    };
  }

  return {
    kind: 'other',
    message: `MIDI 장치에 연결할 수 없습니다. (${rawMsg})`,
  };
}

export function useWebMidi({ onNoteOn, onNoteOff }: UseWebMidiOptions): UseWebMidiResult {
  const supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';

  const [status, setStatus] = useState<MidiConnectionStatus>(supported ? 'idle' : 'unsupported');
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<MidiErrorKind | null>(null);
  const [isRecovering, setIsRecovering] = useState<boolean>(false);
  const [autoWatchTimedOut, setAutoWatchTimedOut] = useState<boolean>(false);
  const [lastActivityAt, setLastActivityAt] = useState<number | null>(null);
  const [lastMessageLabel, setLastMessageLabel] = useState<string | null>(null);

  const midiAccessRef = useRef<MIDIAccess | null>(null);
  const selectedDeviceRef = useRef<string>(selectedDeviceId);
  const onNoteOnRef = useRef(onNoteOn);
  const onNoteOffRef = useRef(onNoteOff);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    selectedDeviceRef.current = selectedDeviceId;
  }, [selectedDeviceId]);

  useEffect(() => {
    onNoteOnRef.current = onNoteOn;
  }, [onNoteOn]);

  useEffect(() => {
    onNoteOffRef.current = onNoteOff;
  }, [onNoteOff]);

  const handleMidiMessage = useCallback((event: MIDIMessageEvent) => {
    const data = event.data;
    if (!data || data.length < 2) return;
    const input = event.target as MIDIInput | null;
    if (selectedDeviceRef.current !== 'all' && input && input.id !== selectedDeviceRef.current) {
      return;
    }

    const statusByte = data[0] & 0xf0;
    const note = data[1];
    const rawVelocity = data.length >= 3 ? data[2] : 0;

    if (statusByte === 0x90 && rawVelocity > 0) {
      const deviceName = input?.name || 'MIDI 키보드';
      setLastActivityAt(Date.now());
      setLastMessageLabel(`Note On · #${note} (vel ${rawVelocity})`);
      onNoteOnRef.current(note, rawVelocity / 127, deviceName);
    } else if (statusByte === 0x80 || (statusByte === 0x90 && rawVelocity === 0)) {
      setLastActivityAt(Date.now());
      onNoteOffRef.current(note);
    }
  }, []);

  const releaseMidiAccess = useCallback(async () => {
    const access = midiAccessRef.current;
    midiAccessRef.current = null;
    if (!access) return;

    access.onstatechange = null;
    const closePromises: Promise<unknown>[] = [];
    access.inputs.forEach((input) => {
      input.onmidimessage = null;
      if (typeof input.close === 'function') {
        closePromises.push(input.close().catch(() => {}));
      }
    });
    if (closePromises.length > 0) {
      await Promise.allSettled(closePromises);
    }
  }, []);

  const syncDevices = useCallback(
    (access: MIDIAccess) => {
      const list: MidiDeviceInfo[] = [];
      access.inputs.forEach((input) => {
        // Attach listener cleanly without duplicating
        input.onmidimessage = handleMidiMessage;
        list.push({
          id: input.id,
          name: input.name || '알 수 없는 MIDI 장치',
          manufacturer: input.manufacturer || '',
          state: input.state === 'connected' ? 'connected' : 'disconnected',
        });
      });
      setDevices(list);

      // If currently selected device disappeared, fall back to 'all'
      if (
        selectedDeviceRef.current !== 'all' &&
        !list.some((d) => d.id === selectedDeviceRef.current && d.state === 'connected')
      ) {
        setSelectedDeviceId('all');
      }
    },
    [handleMidiMessage],
  );

  const attachAccess = useCallback(
    (access: MIDIAccess) => {
      midiAccessRef.current = access;
      syncDevices(access);
      access.onstatechange = () => {
        if (mountedRef.current) {
          syncDevices(access);
        }
      };
      setStatus('connected');
      setError(null);
      setErrorKind(null);
    },
    [syncDevices],
  );

  const connect = useCallback(async () => {
    if (!supported) {
      setStatus('unsupported');
      setError(
        '이 브라우저는 Web MIDI API를 지원하지 않습니다. Chrome, Edge 등 Chromium 기반 브라우저를 사용해 주세요.',
      );
      setErrorKind('other');
      return;
    }
    setStatus('connecting');
    setError(null);
    setErrorKind(null);
    setAutoWatchTimedOut(false);
    try {
      await releaseMidiAccess();
      const access = await navigator.requestMIDIAccess({ sysex: false });
      if (!mountedRef.current) return;
      attachAccess(access);
    } catch (err) {
      if (!mountedRef.current) return;
      const classified = classifyMidiError(err);
      setStatus('error');
      setError(classified.message);
      setErrorKind(classified.kind);
    }
  }, [supported, releaseMidiAccess, attachAccess]);

  // Staged recovery: release stale ports -> wait -> retry with sysex:false -> fallback default options
  const recover = useCallback(async () => {
    if (!supported) {
      setStatus('unsupported');
      setError(
        '이 브라우저는 Web MIDI API를 지원하지 않습니다. Chrome, Edge 등 Chromium 기반 브라우저를 사용해 주세요.',
      );
      setErrorKind('other');
      return;
    }

    setIsRecovering(true);
    setStatus('connecting');
    setError(null);
    setErrorKind(null);
    setAutoWatchTimedOut(false);
    setDevices([]);
    setSelectedDeviceId('all');

    try {
      await releaseMidiAccess();
      await sleep(350);
      if (!mountedRef.current) return;

      let access: MIDIAccess;
      try {
        access = await navigator.requestMIDIAccess({ sysex: false });
      } catch {
        await sleep(450);
        if (!mountedRef.current) return;
        access = await navigator.requestMIDIAccess();
      }

      if (!mountedRef.current) return;
      attachAccess(access);
    } catch (err) {
      if (!mountedRef.current) return;
      const classified = classifyMidiError(err);
      setStatus('error');
      setError(classified.message);
      setErrorKind(classified.kind);
    } finally {
      if (mountedRef.current) {
        setIsRecovering(false);
      }
    }
  }, [supported, releaseMidiAccess, attachAccess]);

  const disconnect = useCallback(() => {
    void releaseMidiAccess();
    setDevices([]);
    setSelectedDeviceId('all');
    setStatus(supported ? 'idle' : 'unsupported');
    setError(null);
    setErrorKind(null);
  }, [supported, releaseMidiAccess]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      void releaseMidiAccess();
    };
  }, [releaseMidiAccess]);

  const isAutoWatching =
    supported && status === 'error' && errorKind === 'platform' && !isRecovering && !autoWatchTimedOut;

  // When OS/platform MIDI initialization fails (e.g. cable plugged in while port is stuck),
  // gently poll while the tab is visible so the moment the user unplugs the cable,
  // MIDIAccess initializes into "장치 대기 중" and onstatechange auto-detects replug!
  useEffect(() => {
    if (!isAutoWatching) return;

    let cancelled = false;
    let attempts = 0;
    const MAX_ATTEMPTS = 24; // ~60 seconds

    const timer = window.setInterval(async () => {
      if (cancelled || !mountedRef.current) return;
      if (document.visibilityState !== 'visible') return;
      if (attempts >= MAX_ATTEMPTS) {
        window.clearInterval(timer);
        setAutoWatchTimedOut(true);
        return;
      }
      attempts += 1;
      try {
        const access = await navigator.requestMIDIAccess({ sysex: false });
        if (cancelled || !mountedRef.current) return;
        window.clearInterval(timer);
        attachAccess(access);
      } catch {
        // Still failing (e.g., cable still plugged in); wait for next tick
      }
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isAutoWatching, attachAccess]);

  // Automatically check if MIDI permission is already granted so returning users auto-connect seamlessly
  useEffect(() => {
    if (!supported || !navigator.permissions) return;
    let cancelled = false;
    navigator.permissions
      .query({ name: 'midi' as PermissionName })
      .then((perm) => {
        if (!cancelled && perm.state === 'granted') {
          void connect();
        }
      })
      .catch(() => {
        // Some browsers don't allow querying 'midi' permission; ignore cleanly.
      });
    return () => {
      cancelled = true;
    };
  }, [supported, connect]);

  return {
    supported,
    status,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    error,
    errorKind,
    isRecovering,
    isAutoWatching,
    lastActivityAt,
    lastMessageLabel,
    connect,
    recover,
    disconnect,
  };
}
