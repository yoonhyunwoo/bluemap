# bluemap

미쉐린 가이드 서울 전체 등재 식당 177곳(3스타·2스타·1스타·빕 구르망·선정)을
한 장의 지도에 표시하는 PWA.

**https://yoonhyunwoo.github.io/bluemap/**

- 등급별 필터 토글 · 이름/요리 검색 · 내 주변
- 식당 탭 → 미쉐린 가이드 페이지 / 카카오맵 길찾기 / 네이버지도 검색
- 홈 화면에 추가하면 standalone 앱으로 실행 (오프라인 셸 캐시)

## 구조

```
docs/        # GitHub Pages 루트 (정적 앱: Leaflet + OSM/CARTO)
scripts/     # 데이터 갱신 스크립트
```

## 데이터 갱신

```bash
pip install playwright && playwright install firefox
python scripts/update_data.py   # docs/data/restaurants.json 갱신
```

등급별 수집 수를 미쉐린 사이트가 보고하는 총수와 대조 검증한 뒤 기록한다.

데이터 출처: [guide.michelin.com](https://guide.michelin.com) (비상업적 개인 프로젝트)
