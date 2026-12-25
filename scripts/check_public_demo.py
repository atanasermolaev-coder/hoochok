"""Opt-in public demo page DOM smoke test. No login, no checkout, no external scripts."""

import json
import os
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
url = "https://books.toscrape.com/"
with httpx.Client(timeout=12, follow_redirects=False) as client:
    r = client.get(url)
    r.raise_for_status()
    assert len(r.content) < 500_000
with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.getenv("KRUCHOK_CHROME"),
        headless=True,
        args=[
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--single-process",
            "--no-zygote",
        ],
    )
    page = browser.new_page(bypass_csp=True)
    page.route(
        "**/*",
        lambda route: (
            route.fulfill(status=200, content_type="text/html", body=r.text)
            if route.request.url == url
            else route.abort()
        ),
    )
    page.add_init_script(
        "window.__listener=null;window.chrome={runtime:{id:'adapter',sendMessage:async()=>({ok:true}),onMessage:{addListener:fn=>window.__listener=fn}}}"
    )
    page.goto(url)
    assert page.get_by_text("Books to Scrape", exact=True).count() > 0
    page.add_script_tag(path=str(ROOT / "extension/dist/content.js"))
    report = {}
    for mode in ("signals", "purchase", "privacy"):
        result = page.evaluate(
            "mode=>new Promise(resolve=>window.__listener({type:'SCAN_PAGE',mode,highlight:false},{},resolve))",
            mode,
        )
        assert not result.get("error"), result
        report[mode] = {
            "status": result.get("status"),
            "signals": [
                {"code": x["code"], "title": x["title"]} for x in result["findings"]
            ],
        }
    print(
        json.dumps(
            {
                "url": url,
                "method": "live public demo HTML, isolated Chromium DOM and extension API adapter; blocked external page resources",
                "report": report,
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    browser.close()
