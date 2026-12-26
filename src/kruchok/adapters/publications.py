"""Read selected public publisher pages, never arbitrary user URLs.

The allowlist is intentionally narrow. No redirect, credentials, query strings,
internal address, custom port, JavaScript execution or full page forwarding.
Returns only bounded relevant quotations and candidate primary links.
"""

from __future__ import annotations

from html.parser import HTMLParser
from urllib.parse import urlparse, urljoin, urlsplit, urlunsplit
import re
import json
from datetime import datetime
import httpx
from kruchok.config import user_agent
from kruchok.domain.entities import Publication
from kruchok.analysis.evidence import public_url, normalize_claim, RATINGS
from kruchok.domain.ports import SourceReadError
from kruchok.adapters.semantic import similarity

ALLOWED_PUBLISHERS = {
    "www.factcheck.org": "FactCheck.org",
    "chequeado.com": "Chequeado",
}
MAX_DOCUMENT = 900_000


def approved_url(url: str) -> str:
    try:
        parsed = urlsplit(url)
        valid = (
            parsed.scheme == "https"
            and parsed.hostname in ALLOWED_PUBLISHERS
            and parsed.port in (None, 443)
            and not parsed.username
            and not parsed.password
            and not parsed.query
            and not parsed.fragment
            and parsed.path.startswith("/")
            and len(parsed.path) > 1
            and not re.search(r"[\\\x00-\x20]", url)
        )
        if not valid:
            raise SourceReadError(
                "По ссылке Крючок сам читает только статьи FactCheck.org и Chequeado. С других сайтов скопируйте нужный отрывок в поле."
            )
        # Host is reconstructed from fixed trusted list (no alternate netloc).
        return urlunsplit(("https", parsed.hostname, parsed.path, "", ""))
    except (ValueError, TypeError) as exc:
        if isinstance(exc, SourceReadError):
            raise
        raise SourceReadError("Ссылка не похожа на адрес сайта.") from exc


def clean_text(s: str) -> str:
    return re.sub(r"\s+", " ", str(s or "")).strip()


class ArticleParser(HTMLParser):
    def __init__(self, url: str):
        super().__init__(convert_charrefs=True)
        self.url = url
        self.meta = {}
        self.title = []
        self.in_title = False
        self.article_depth = 0
        self.ignored_depth = 0
        self.stack = []
        self.current: list[str] | None = None
        self.paragraphs = []
        self.references = []
        self.jsonld = []
        self.ld = None
        self.link_ids = {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            name = a.get("property") or a.get("name") or a.get("itemprop")
            if name and a.get("content"):
                self.meta[name] = a["content"]
        if tag == "title":
            self.in_title = True
        if tag == "script" and a.get("type", "").lower() == "application/ld+json":
            self.ld = []
        if tag in ("article", "main"):
            self.article_depth += 1
        if tag in ("nav", "footer", "aside", "script", "style", "form", "noscript"):
            self.ignored_depth += 1
        if self.article_depth and not self.ignored_depth:
            if tag in ("p", "li", "blockquote", "h2", "h3") and self.current is None:
                self.current = []
            if tag == "a" and a.get("href"):
                href = urljoin(self.url, a["href"])
                if (
                    public_url(href)
                    and urlparse(href).hostname != urlparse(self.url).hostname
                    and len(self.references) < 100
                ):
                    p = urlsplit(href)
                    canonical = urlunsplit((p.scheme, p.netloc, p.path, "", ""))
                    if canonical not in self.references:
                        self.references.append(canonical)

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "script" and self.ld is not None:
            if len(self.jsonld) < 20:
                self.jsonld.append("".join(self.ld)[:100000])
            self.ld = None
        if tag in ("p", "li", "blockquote", "h2", "h3") and self.current is not None:
            value = clean_text(" ".join(self.current))
            self.current = None
            if len(value) >= 15 and len(self.paragraphs) < 150:
                self.paragraphs.append(value[:3000])
        if tag in ("article", "main"):
            self.article_depth = max(0, self.article_depth - 1)
        if tag in ("nav", "footer", "aside", "script", "style", "form", "noscript"):
            self.ignored_depth = max(0, self.ignored_depth - 1)

    def handle_data(self, data):
        if self.in_title:
            self.title.append(data)
        if self.ld is not None:
            self.ld.append(data)
        if self.current is not None and not self.ignored_depth:
            self.current.append(data)


def walk_json(data):
    if isinstance(data, dict):
        yield data
        for key in ("@graph", "mainEntity", "itemReviewed"):
            value = data.get(key)
            if value is not None:
                yield from walk_json(value)
    elif isinstance(data, list):
        for item in data[:100]:
            yield from walk_json(item)


def parse_publication(html: str, url: str, claim: str) -> Publication:
    address = approved_url(url)
    parser = ArticleParser(address)
    parser.feed(html)
    publisher = ALLOWED_PUBLISHERS[urlsplit(address).hostname]
    title = clean_text(parser.meta.get("og:title") or " ".join(parser.title))[:300]
    author = clean_text(parser.meta.get("author") or parser.meta.get("article:author"))[
        :160
    ]
    date = clean_text(
        parser.meta.get("article:published_time") or parser.meta.get("date")
    )[:30]
    review = None
    # ClaimReview markup, if present, represents a rating by the publisher, not our own truth judgment.
    for raw in parser.jsonld:
        try:
            items = list(walk_json(json.loads(raw)))
        except (ValueError, RecursionError):
            continue
        for node in items:
            types = node.get("@type", [])
            types = types if isinstance(types, list) else [types]
            if any(t in types for t in ("NewsArticle", "Article", "BlogPosting")):
                if not date:
                    date = clean_text(node.get("datePublished"))[:30]
                a = node.get("author")
                if isinstance(a, dict) and not author:
                    author = clean_text(a.get("name"))[:160]
            if "ClaimReview" not in types:
                continue
            original = clean_text(node.get("claimReviewed"))
            rating = node.get("reviewRating") or {}
            label = (
                clean_text(rating.get("alternateName"))
                if isinstance(rating, dict)
                else ""
            )
            if (
                original
                and label
                and normalize_claim(original) == normalize_claim(claim)
            ):
                review = {
                    "claim": original[:1200],
                    "rating": label[:120],
                    "publisher": publisher,
                    "match": "exact",
                    "mapped_verdict": RATINGS.get(normalize_claim(label), "unverified"),
                }
    words = lambda value: set(re.findall(r"\w{3,}", value.casefold()))
    wanted = words(claim)
    # Only relevant short excerpts; do not return full article body.
    texts = list(
        dict.fromkeys(
            sentence[:360]
            for part in parser.paragraphs
            for sentence in re.split(r"(?<=[.!?])\s+", part)
            if len(sentence.strip()) >= 15
        )
    )
    # Select bounded lexical candidates plus a sample across the article for
    # paraphrases. Never claim these excerpts prove or refute the claim.
    lexical = sorted(texts, key=lambda t: -len(words(t) & wanted))
    pool = list(dict.fromkeys(lexical[:60] + texts[:100]))[:140]
    semantic = similarity(claim, pool)
    candidates = []
    for sentence, score in zip(pool, semantic):
        common = words(sentence) & wanted
        coverage = len(common) / max(1, len(wanted))
        if wanted and (
            len(common) >= min(2, len(wanted)) or score is not None and score >= 0.66
        ):
            rank = coverage if score is None else 0.45 * coverage + 0.55 * max(0, score)
            candidates.append((rank, sentence[:180]))
    candidates.sort(key=lambda x: -x[0])
    fragments = list(dict.fromkeys(q for _, q in candidates))[:5]
    snippet = (
        fragments[0] if fragments else clean_text(parser.meta.get("description"))[:180]
    )
    return Publication(
        title or "Публичный материал",
        address,
        snippet,
        author or publisher,
        date,
        publisher,
        "публичный фактчек с опубликованным рейтингом"
        if review
        else "публичная публикация, извлечённые фрагменты",
        "claim_review" if review else "read_publication",
        tuple(parser.references[:25]),
        tuple(fragments),
        review,
    )


class PublicSourceReader:
    """Explicit, audited source read for known publisher domains only."""

    def __init__(self, client: httpx.Client | None = None):
        self.client = client

    def read(self, url: str, claim: str) -> Publication:
        address = approved_url(url)
        client = self.client or httpx.Client(
            timeout=httpx.Timeout(8, connect=3),
            follow_redirects=False,
            headers={
                "User-Agent": user_agent(),
                "Accept": "text/html",
            },
        )
        try:
            with client.stream("GET", address, follow_redirects=False) as response:
                response.raise_for_status()
                if "text/html" not in response.headers.get("content-type", "").lower():
                    raise SourceReadError("По этой ссылке не статья. Вставьте цитату вручную.")
                size = response.headers.get("content-length", "")
                if size.isdigit() and int(size) > MAX_DOCUMENT:
                    raise SourceReadError("Статья слишком длинная. Вставьте нужный отрывок вручную.")
                chunks = bytearray()
                for chunk in response.iter_bytes():
                    chunks.extend(chunk)
                    if len(chunks) > MAX_DOCUMENT:
                        raise SourceReadError("Статья слишком длинная. Вставьте нужный отрывок вручную.")
                text = chunks.decode(response.encoding or "utf-8", errors="replace")
            return parse_publication(text, address, claim)
        except (httpx.HTTPError, ValueError) as exc:
            if isinstance(exc, SourceReadError):
                raise
            raise SourceReadError(
                "Статья сейчас не открывается. Вставьте цитату вручную."
            ) from exc
        finally:
            if self.client is None:
                client.close()
