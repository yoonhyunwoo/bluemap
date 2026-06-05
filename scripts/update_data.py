"""미쉐린 가이드 서울 데이터를 재추출해 docs/data/restaurants.json 을 갱신한다.

사용법:
    python scripts/update_data.py

요구사항: playwright (pip install playwright && playwright install firefox)

각 등급(distinction) 목록 페이지를 순회하며 카드의 data-lat/data-lng,
이름, 요리, 가격대, 상세 URL 을 수집한다. 등급별 수집 수가 사이트가
보고하는 총수와 다르면 비정상 종료한다.
"""
import asyncio
import datetime
import json
import re
import sys
from pathlib import Path

from playwright.async_api import async_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = REPO_ROOT / "docs" / "data" / "restaurants.json"

BASE = "https://guide.michelin.com/kr/ko/seoul-capital-area/kr-seoul/restaurants"

DISTINCTIONS = [
    ("3-star", f"{BASE}/3-stars-michelin"),
    ("2-star", f"{BASE}/2-stars-michelin"),
    ("1-star", f"{BASE}/1-star-michelin"),
    ("bib-gourmand", f"{BASE}/bib-gourmand"),
    ("selected", f"{BASE}/the-plate-michelin"),
]

EXTRACT_JS = """() => {
    const c = document.querySelector('.js-restaurant__list_items');
    if (!c) return [];
    return [...c.querySelectorAll('.js-restaurant__list_item')].map(el => {
        const h3 = el.querySelector('h3');
        const link = el.querySelector('a[href*="/restaurant/"]');
        const foots = [...el.querySelectorAll('.card__menu-footer--score')]
            .map(f => f.textContent.replace(/\\s+/g, ' ').trim());
        const priceTxt = foots.find(t => t.includes('₩')) || '';
        const m = priceTxt.match(/(₩+)\\s*·\\s*(.+)$/);
        const areaTxt = foots.find(t => !t.includes('₩')) || null;
        return {
            name: h3 ? h3.textContent.replace(/\\s+/g, ' ').trim() : null,
            lat: parseFloat(el.dataset.lat),
            lng: parseFloat(el.dataset.lng),
            michelinId: el.dataset.id || null,
            url: link ? link.href : null,
            price: m ? m[1] : null,
            cuisine: m ? m[2].trim() : null,
            area: areaTxt,
        };
    });
}"""


async def expected_count(page):
    body = await page.locator("body").inner_text()
    m = re.search(r"개 중\s*(\d+)\s*레스토랑", body)
    return int(m.group(1)) if m else None


async def page_urls(page):
    return await page.evaluate(
        """() => [...document.querySelectorAll('ul.pagination a[href]')]
            .map(a => a.href)
            .filter((v, i, s) => s.indexOf(v) === i)"""
    )


async def collect(page, distinction, url):
    await page.goto(url, wait_until="domcontentloaded")
    await asyncio.sleep(4)
    total = await expected_count(page)
    items = list(await page.evaluate(EXTRACT_JS))
    first_url = page.url
    for purl in await page_urls(page):
        if purl == first_url:
            continue
        await page.goto(purl, wait_until="domcontentloaded")
        await asyncio.sleep(3)
        seen = {i["michelinId"] for i in items}
        items += [i for i in await page.evaluate(EXTRACT_JS) if i["michelinId"] not in seen]
    for i in items:
        i["distinction"] = distinction
        i["source"] = "michelin"
    print(f"  {distinction}: collected {len(items)} (site reports {total})")
    if total is not None and total != len(items):
        sys.exit(f"FATAL: count mismatch for {distinction}: {len(items)} != {total}")
    missing = [i["name"] for i in items if not (i["lat"] and i["lng"])]
    if missing:
        sys.exit(f"FATAL: missing coordinates for: {missing}")
    return items


async def main():
    restaurants = []
    async with async_playwright() as pw:
        browser = await pw.firefox.launch(headless=True)
        ctx = await browser.new_context(
            viewport={"width": 1280, "height": 1800}, locale="ko-KR"
        )
        page = await ctx.new_page()
        try:
            await page.goto(BASE, wait_until="domcontentloaded")
            await asyncio.sleep(4)
            try:
                await page.locator("#didomi-notice-agree-button").click(timeout=4000)
            except Exception:
                pass
            for distinction, url in DISTINCTIONS:
                restaurants += await collect(page, distinction, url)
        finally:
            await browser.close()

    out = {
        "updatedAt": datetime.date.today().isoformat(),
        "restaurants": restaurants,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(f"wrote {len(restaurants)} restaurants -> {OUT_PATH}")


if __name__ == "__main__":
    asyncio.run(main())
