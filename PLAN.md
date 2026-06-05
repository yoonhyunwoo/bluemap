# bluemap — 미쉐린 서울 지도 PWA 계획

미쉐린 가이드 서울 177곳(3스타 1 / 2스타 10 / 1스타 31 / 빕 구르망 51 /
선정 84)을 지도에 표시하고, 모바일에서 PWA로 설치·확인할 수 있게 한다.

## 확정 사항

| 항목 | 결정 | 근거 |
|---|---|---|
| 지도 | Leaflet + OpenStreetMap | API 키 불필요, 무료, 오프라인 캐시 용이 |
| 호스팅 | GitHub Pages (이 레포, **public**) | 무료 HTTPS → PWA 설치 조건 충족 |
| 데이터 | 미쉐린 서울 전체 177곳 | 등급별 필터 토글 제공 |
| 좌표 출처 | 목록 카드의 `data-lat`/`data-lng` | 탐색으로 확인 완료 (상세 페이지 방문 불필요) |
| 확장성 | `source` 필드로 출처 구분 | 추후 블루리본 데이터 통합 대비 |
| 추가 기능 | 길찾기 딥링크만 (카카오맵/네이버지도) | 바텀시트에 링크, 코드 비용 최소 |
| 데이터 갱신 | 갱신 스크립트 동봉 (`scripts/update_data.py`) | 로컬 1커맨드 재추출 → JSON 갱신 → 커밋 |
| 디자인 | 위임 — 미쉐린 감성 방향으로 결정 | 화이트 베이스 + 등급별 마커 체계 |

## Phase 1 — 데이터 수집 확장 (Webwright run_4)

기존 `outputs/michelin_seoul/` 추출 스크립트를 확장해 등급별 4개 필터
(3스타/2스타/1스타/빕 구르망/선정)를 순회하며 카드에서 수집:

- `name`, `distinction`, `lat`, `lng` (`data-lat`/`data-lng`)
- `michelinId` (`data-id`), `url` (상세 페이지), `cuisine`, `price` (₩~₩₩₩₩), `area`

산출물: `docs/data/restaurants.json`

```json
{ "updatedAt": "...", "source": "michelin",
  "restaurants": [ {"name":"라연","distinction":"2-star","lat":37.555813,
    "lng":127.00517,"cuisine":"한식","price":"₩₩₩₩",
    "url":"https://guide.michelin.com/.../la-yeon","source":"michelin"} ] }
```

검증: 등급별 수집 수 = 사이트 보고 수 (1/10/31/51/84), 좌표 결측 0건,
좌표 범위가 수도권 bbox 안인지 확인.

## Phase 2 — 지도 앱 (정적, 빌드 없음)

`docs/` 아래 순수 정적 구성 (GitHub Pages가 main 브랜치 `/docs`를 서빙):

```
docs/
├── index.html          # 지도 전체화면 + 상단 필터 칩 + 검색
├── app.js              # 마커 렌더, 필터, 바텀시트
├── styles.css
├── vendor/leaflet/     # CDN 대신 로컬 번들 (오프라인 캐시 위해)
├── data/restaurants.json
├── manifest.webmanifest
├── sw.js               # 서비스 워커
└── icons/              # 192/512 + apple-touch-icon
```

기능:
- 등급별 마커 스타일 (3스타 금색 / 2스타 은색 / 1스타 적색 / 빕 주황 / 선정 회색)
- 상단 필터 칩: 등급 토글 (다중 선택), 요리 종류 드롭다운, 이름 검색
- 마커 탭 → 바텀시트: 이름, 등급, 요리, 가격대, 미쉐린 상세 링크
- "내 주변" 버튼: Geolocation API로 현 위치 이동
- 177개 마커는 클러스터링 없이도 무리 없음 (필요 시 leaflet.markercluster 추가)

모바일 UX: 뷰포트 메타, 터치 타깃 44px+, 바텀시트 스와이프 다운 닫기.

## Phase 3 — PWA화

- `manifest.webmanifest`: name "bluemap", display standalone, theme-color,
  icons 192/512 (maskable 포함)
- `sw.js`:
  - 앱 셸(html/js/css/vendor/data) — precache, 버전 키로 갱신
  - OSM 타일 — runtime cache-first, 개수 상한(~200장) LRU로 제한
    (OSM 타일 정책 준수: 대량 선캐싱 금지, User 사용분만)
- iOS 대응: `apple-touch-icon`, `apple-mobile-web-app-capable`
- 검증: Lighthouse PWA 체크, 비행기 모드에서 재실행(셸+마커 렌더 확인)

## Phase 4 — 배포

1. `gh auth switch -u yoonhyunwoo` (레포 소유자 기준) + `gh auth setup-git`
2. GitHub 레포 생성/푸시 (`yoonhyunwoo/bluemap`), 커밋 메시지 한글 단일행 규칙
3. Pages 활성화: main 브랜치 `/docs` (`gh api`로 설정)
4. 모바일 실검증: `https://yoonhyunwoo.github.io/bluemap/` 접속 →
   홈 화면에 추가 → standalone 실행 + 오프라인 확인

## Phase 5 (옵션) — 블루리본 통합

- bluer.co.kr IP 차단 해제(또는 로그인 제공) 후 리본 3개 식당 추출
- 동일 스키마(`source: "bluer"`)로 `restaurants.json`에 병합
- 필터 칩에 "블루리본" 소스 토글 추가, 마커 모양으로 소스 구분
  (미쉐린 = 원형, 블루리본 = 리본형)

## 리스크

| 리스크 | 대응 |
|---|---|
| 미쉐린 사이트도 봇 차단 가능 | 이미 run_1~3에서 안정 동작 확인, 요청 간격 유지 |
| OSM 타일 사용 정책 | 타일 캐시 상한 + 표준 attribution 표기 |
| 좌표 누락 카드 | 수집 시 결측 검증, 결측 시 상세 페이지 fallback |
| iOS PWA 제약 (푸시 등) | 지도 뷰어 용도로는 영향 없음 |

## 작업 순서 요약

1. run_4 데이터 수집 → restaurants.json 생성·검증
2. docs/ 정적 앱 구현 (지도 + 필터 + 바텀시트)
3. PWA (manifest + SW + 아이콘) → Lighthouse/오프라인 검증
4. GitHub 푸시 + Pages 배포 → 모바일 설치 확인
