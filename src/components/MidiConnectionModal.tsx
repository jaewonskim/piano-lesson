import { CheckCircle2, Info, Plug, RefreshCw, Unplug, Usb, X } from 'lucide-react';
import type { UseWebMidiResult } from '../hooks/useWebMidi';

interface MidiConnectionModalProps {
  midi: UseWebMidiResult;
  onClose: () => void;
}

export function MidiConnectionModal({ midi, onClose }: MidiConnectionModalProps) {
  const connectedDevices = midi.devices.filter((d) => d.state === 'connected');
  const signalRecent = midi.lastActivityAt !== null && Date.now() - midi.lastActivityAt < 2500;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Web MIDI 장치 연결">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-box">
              <Usb size={18} />
            </div>
            <div>
              <h2>Web MIDI 키보드 연결</h2>
              <p>디지털 피아노 / MIDI 건반을 브라우저와 직접 연결합니다</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {!midi.supported && (
            <div className="alert-box alert-warning">
              <Info size={18} />
              <div>
                <strong>이 브라우저는 Web MIDI API를 지원하지 않습니다.</strong>
                <p>Google Chrome, Microsoft Edge 등 Chromium 기반 브라우저에서 디지털 키보드를 연결할 수 있습니다. 지금은 화면의 가상 건반이나 PC 키보드(A~K)로 바로 테스트하실 수 있습니다.</p>
              </div>
            </div>
          )}

          {midi.error && (
            <div className="alert-box alert-error">
              <Info size={18} />
              <div>
                <strong>MIDI 연결 오류</strong>
                <p>{midi.error}</p>
              </div>
            </div>
          )}

          <div className="midi-status-panel">
            <div className="midi-status-row">
              <span className="status-label">연결 상태</span>
              <span className={`status-pill ${midi.status === 'connected' ? (connectedDevices.length > 0 ? 'pill-green' : 'pill-amber') : 'pill-gray'}`}>
                {midi.status === 'unsupported' && '미지원 브라우저'}
                {midi.status === 'idle' && '연결 대기 중'}
                {midi.status === 'connecting' && '연결 요청 중...'}
                {midi.status === 'error' && '연결 실패'}
                {midi.status === 'connected' && (connectedDevices.length > 0 ? `${connectedDevices.length}개 장치 감지됨` : '장치 없음 (권한 허용됨)')}
              </span>
            </div>

            {midi.lastMessageLabel && (
              <div className="midi-status-row">
                <span className="status-label">최근 입력 신호</span>
                <span className={`midi-signal ${signalRecent ? 'active' : ''}`}>
                  <span className="signal-dot" />
                  {midi.lastMessageLabel}
                </span>
              </div>
            )}
          </div>

          {midi.status === 'connected' && (
            <div className="device-section">
              <label className="section-label">입력 장치 선택</label>
              {connectedDevices.length === 0 ? (
                <div className="empty-device-box">
                  <p>연결된 MIDI 건반이 감지되지 않았습니다.</p>
                  <span>USB-MIDI 케이블이 꽂혀 있고 키보드 전원이 켜져 있는지 확인한 뒤 다시 검색해 주세요.</span>
                </div>
              ) : (
                <div className="device-list">
                  <button
                    type="button"
                    className={`device-item ${midi.selectedDeviceId === 'all' ? 'selected' : ''}`}
                    onClick={() => midi.setSelectedDeviceId('all')}
                  >
                    <div>
                      <strong>모든 연결 장치에서 입력 받기</strong>
                      <span>감지된 {connectedDevices.length}개 장치의 건반 입력을 모두 수신</span>
                    </div>
                    {midi.selectedDeviceId === 'all' && <CheckCircle2 size={18} className="accent-green" />}
                  </button>

                  {connectedDevices.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`device-item ${midi.selectedDeviceId === d.id ? 'selected' : ''}`}
                      onClick={() => midi.setSelectedDeviceId(d.id)}
                    >
                      <div>
                        <strong>{d.name}</strong>
                        <span>{d.manufacturer || 'USB / Bluetooth MIDI 장치'}</span>
                      </div>
                      {midi.selectedDeviceId === d.id && <CheckCircle2 size={18} className="accent-green" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="guide-box">
            <h3>연결 안내</h3>
            <ul>
              <li>디지털 피아노의 USB 단자(USB-to-Host 또는 USB-MIDI 케이블)를 컴퓨터에 연결하세요.</li>
              <li>브라우저 상단에서 MIDI 장치 접근 권한 요청이 나타나면 <strong>허용</strong>을 눌러주세요.</li>
              <li>연결 전이라도 화면 건반 클릭 또는 PC 키보드(<code>A S D F G H J K</code> / 검은 건반 <code>W E T Y U</code>)로 즉시 연습할 수 있습니다.</li>
            </ul>
          </div>
        </div>

        <div className="modal-footer">
          {midi.status === 'connected' ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={midi.disconnect}>
                <Unplug size={15} />
                연결 해제
              </button>
              <button type="button" className="btn btn-primary" onClick={() => void midi.connect()}>
                <RefreshCw size={15} />
                장치 다시 검색
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!midi.supported || midi.status === 'connecting'}
              onClick={() => void midi.connect()}
            >
              <Plug size={15} />
              {midi.status === 'connecting' ? '연결 중...' : 'MIDI 장치 연결하기'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
