import { useCallback, useEffect, useRef, useState } from 'react';
import type { MidiDeviceInfo } from '../types/music';

export type MidiConnectionStatus = 'unsupported' | 'idle' | 'connecting' | 'connected' | 'error';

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
  lastActivityAt: number | null;
  lastMessageLabel: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
}

export function useWebMidi({ onNoteOn, onNoteOff }: UseWebMidiOptions): UseWebMidiResult {
  const supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';

  const [status, setStatus] = useState<MidiConnectionStatus>(supported ? 'idle' : 'unsupported');
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const [lastActivityAt, setLastActivityAt] = useState<number | null>(null);
  const [lastMessageLabel, setLastMessageLabel] = useState<string | null>(null);

  const midiAccessRef = useRef<MIDIAccess | null>(null);
  const selectedDeviceRef = useRef<string>(selectedDeviceId);
  const onNoteOnRef = useRef(onNoteOn);
  const onNoteOffRef = useRef(onNoteOff);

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
      if (selectedDeviceRef.current !== 'all' && !list.some((d) => d.id === selectedDeviceRef.current && d.state === 'connected')) {
        setSelectedDeviceId('all');
      }
    },
    [handleMidiMessage],
  );

  const connect = useCallback(async () => {
    if (!supported) {
      setStatus('unsupported');
      setError('이 브라우저는 Web MIDI API를 지원하지 않습니다. Chrome, Edge 등 Chromium 기반 브라우저를 사용해 주세요.');
      return;
    }
    setStatus('connecting');
    setError(null);
    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      midiAccessRef.current = access;
      syncDevices(access);
      access.onstatechange = () => {
        syncDevices(access);
      };
      setStatus('connected');
    } catch (err) {
      const message = err instanceof Error ? err.message : '알 수 없는 오류';
      setStatus('error');
      setError(`MIDI 장치 접근 권한이 거부되었거나 연결할 수 없습니다. (${message})`);
    }
  }, [supported, syncDevices]);

  const disconnect = useCallback(() => {
    const access = midiAccessRef.current;
    if (access) {
      access.onstatechange = null;
      access.inputs.forEach((input) => {
        input.onmidimessage = null;
      });
      midiAccessRef.current = null;
    }
    setDevices([]);
    setSelectedDeviceId('all');
    setStatus(supported ? 'idle' : 'unsupported');
    setError(null);
  }, [supported]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      const access = midiAccessRef.current;
      if (access) {
        access.onstatechange = null;
        access.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      }
    };
  }, []);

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
    lastActivityAt,
    lastMessageLabel,
    connect,
    disconnect,
  };
}
