# 피아노 미디 레슨 (Web MIDI Piano Lesson)

MIDI 파일(`.mid` / `.midi`)을 불러와 큰보표 악보로 변환하고, **Web MIDI로 연결된 디지털 키보드**의 건반 입력을 감지하여 **입력 대기(Wait-for-note) 방식**으로 다음 음으로 진행하는 웹 기반 피아노 연습 앱입니다.

> 모든 MIDI 파싱, 운지 계산, 악보 렌더링, 오디오 합성, Web MIDI 연결이 **브라우저에서 100% 동작**하므로 별도 백엔드 서버 없이 **GitHub Pages** 같은 정적 호스팅으로 배포할 수 있습니다.

## 주요 기능

- **MIDI 파일 업로드 & 드래그 앤 드롭**: `.mid` / `.midi` 파일을 즉시 분석해 큰보표(높은음자리표 + 낮은음자리표) 악보 생성
- **건반 입력 대기형 진행**: 현재 순서의 모든 목표 음을 정확히 누르기 전까지 악보가 넘어가지 않음 (오답 시 빨간색 표시 및 오답/정확도 집계)
- **Web MIDI API 키보드 연결**: Chrome/Edge 등 지원 브라우저에서 USB/Bluetooth MIDI 디지털 키보드 자동 감지 및 실시간 입력 수신
- **손가락 번호(1~5) 추천**:
  - 업로드된 모든 MIDI 파일에 **DP(동적 계획법)** 기반 자동 운지 번호 배정
  - 내장 샘플곡 4곡에 표준 운지법 적용
  - 악보·가상 건반·안내 바 표시 및 **`손가락`** 토글 지원
- **트랙별 손 배정 & 연습 모드**: `양손` / `오른손` / `왼손`, 트랙별 `자동(C4)` / `오른손` / `왼손` / `제외` 설정
- **가상 건반 & PC 키보드 테스트**: 하드웨어 연결 전에도 클릭 또는 키보드(`A~K` / 검은 건반 `W E T Y U`)로 연습 가능

## 기술 스택

- React 19 + TypeScript + Vite
- [`@tonejs/midi`](https://github.com/Tonejs/Midi) — MIDI 파일 파싱
- [`vexflow`](https://www.vexflow.com/) — 큰보표(SVG) 악보 렌더링
- Web MIDI API & Web Audio API

## 로컬 실행

```bash
npm install
npm run dev
```

## 빌드

```bash
npm run build
```

> 참고: Web MIDI API는 보안 컨텍스트(`https://` 또는 `http://localhost`)에서만 동작합니다. GitHub Pages는 기본으로 HTTPS를 제공하므로 별도 설정 없이 디지털 키보드와 연결할 수 있습니다.
