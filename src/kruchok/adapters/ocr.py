"""Tesseract subprocess exclusively stdin/stdout: no screenshot file."""

import csv, subprocess
from collections import defaultdict
from io import BytesIO, StringIO
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from functools import lru_cache
from kruchok.config import TESSERACT, TESSDATA, OCR_LANG
from kruchok.domain.entities import OcrLine
from kruchok.analysis.blocks import group_lines, merge_box
from PIL import Image, ImageOps, ImageStat
import cv2
import numpy as np


class OcrError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def ocr_status():
    try:
        p = subprocess.run(
            [TESSERACT, "--tessdata-dir", str(TESSDATA), "--list-langs"],
            capture_output=True,
            timeout=5,
            check=True,
        )
        langs = p.stdout.decode(errors="replace").splitlines()[1:]
        return {
            "available": all(l in langs for l in OCR_LANG.split("+")),
            "languages": langs,
            "configured": OCR_LANG,
        }
    except (OSError, subprocess.SubprocessError):
        return {"available": False, "languages": [], "configured": OCR_LANG}


def parse_tsv_lines(tsv, scale=1.0, bounds=None):
    rows = csv.DictReader(StringIO(tsv), delimiter="\t")
    grouped = defaultdict(list)
    for r in rows:
        try:
            if r.get("level") != "5" or not r.get("text", "").strip():
                continue
            conf = float(r["conf"])
            if conf < 18:
                continue
            x, y, w, h = [int(r[k]) / scale for k in ("left", "top", "width", "height")]
            box = [round(x), round(y), round(x + w), round(y + h)]
            if bounds:
                box = [
                    max(0, min(box[0], bounds[0])),
                    max(0, min(box[1], bounds[1])),
                    max(0, min(box[2], bounds[0])),
                    max(0, min(box[3], bounds[1])),
                ]
            if box[2] <= box[0] or box[3] <= box[1]:
                continue
            grouped[(r["block_num"], r["par_num"], r["line_num"])].append(
                (r["text"].strip(), box, conf)
            )
        except (ValueError, TypeError, KeyError):
            continue
    lines = []
    for (bn, pn, ln), words in grouped.items():
        lines.append(
            OcrLine(
                " ".join(w[0] for w in words),
                tuple(merge_box([w[1] for w in words])),
                sum(w[2] for w in words) / len(words),
                (bn, pn),
            )
        )
    return sorted(lines, key=lambda l: (l.bbox[1], l.bbox[0]))


def parse_tsv(tsv, scale=1.0, bounds=None):
    return group_lines(parse_tsv_lines(tsv, scale, bounds))


def colour_bars(image):
    """Плашки с белым текстом (красная «Только сегодня −50%») Tesseract часто пропускает целиком.

    Находим ровные цветные полосы и кнопки и рисуем их надписи чёрным по белому на чистом листе.
    Координаты остаются прежними. Если таких полос нет, возвращаем None.
    """
    rgb = np.asarray(image.convert("RGB"))
    # У белого текста все каналы яркие, у цветного и тёмного фона хотя бы один тёмный.
    low = rgb.min(axis=2)
    mask = cv2.morphologyEx(
        (low < 120).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 15), np.uint8)
    )
    count, _, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=4)
    sheet = np.full(low.shape, 255, np.uint8)
    used = 0
    for x, y, w, h, area in sorted(
        (tuple(int(v) for v in row) for row in stats[1:count]), key=lambda r: -r[4]
    )[:40]:
        if w < 60 or h < 18 or area < 0.7 * w * h:
            continue
        part = rgb[y : y + h, x : x + w].astype(np.int16)
        paper = np.median(part.reshape(-1, 3), axis=0)
        flat = (np.abs(part - paper).max(axis=2) < 16).mean()
        # Фотография не бывает ровной, а у строки чёрного текста фон светлый.
        if flat < 0.55 or paper.min() >= 120:
            continue
        ink = low[y : y + h, x : x + w].astype(np.float32)
        base = float(paper.min())
        sheet[y : y + h, x : x + w] = 255 - np.clip(
            (ink - base) * 255 / max(1.0, 255 - base), 0, 255
        ).astype(np.uint8)
        used += 1
        if used == 12:
            break
    return Image.fromarray(sheet) if used else None


def merge_lines(first, extra):
    """Добавить надписи с плашек; если место уже прочитано, остаётся более уверенный вариант."""
    kept = list(first)
    for line in extra:
        if line.confidence < 45 or sum(c.isalnum() for c in line.text) < 2:
            continue
        x1, y1, x2, y2 = line.bbox
        rivals = [
            k
            for k in kept
            if max(0, min(x2, k.bbox[2]) - max(x1, k.bbox[0]))
            * max(0, min(y2, k.bbox[3]) - max(y1, k.bbox[1]))
            > 0.3
            * min(
                (x2 - x1) * (y2 - y1),
                (k.bbox[2] - k.bbox[0]) * (k.bbox[3] - k.bbox[1]),
            )
        ]
        if any(k.confidence >= line.confidence for k in rivals):
            continue
        kept = [k for k in kept if k not in rivals] + [line]
    return sorted(kept, key=lambda k: (k.bbox[1], k.bbox[0]))


def recognize_lines(image):
    if not ocr_status()["available"]:
        raise OcrError("Сервер не может прочитать текст с картинки. Проверьте, что установлен Tesseract и на месте языковые файлы.")
    max_side = max(image.size)
    scale = min(1.0, 2400 / max_side)
    if max_side < 900:
        scale = min(2.0, 1350 / max_side)
    processed = (
        image.resize(
            (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
        )
        if scale != 1
        else image
    )

    def run_ocr(candidate, mode="3", zoom=scale, tag=""):
        buf = BytesIO()
        candidate.save(buf, "PNG")
        try:
            p = subprocess.run(
                [
                    TESSERACT,
                    "stdin",
                    "stdout",
                    "--tessdata-dir",
                    str(TESSDATA),
                    "-l",
                    OCR_LANG,
                    "--psm",
                    mode,
                    "-c",
                    "tessedit_create_tsv=1",
                ],
                input=buf.getvalue(),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=18,
                check=True,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            raise OcrError(
                "Не получилось прочитать текст. Попробуйте картинку поменьше."
            ) from exc
        lines = parse_tsv_lines(
            p.stdout.decode("utf-8", errors="replace"), zoom, image.size
        )
        # Номера абзацев у двух проходов свои: метка не даёт склеить чужие строки.
        return (
            [replace(line, paragraph=(tag + line.paragraph[0], line.paragraph[1])) for line in lines]
            if tag
            else lines
        )

    def run_bars():
        bars = colour_bars(image)
        if bars is None:
            return []
        zoom = min(2.0, 3000 / max_side)
        size = (max(1, round(image.width * zoom)), max(1, round(image.height * zoom)))
        try:
            return run_ocr(bars.resize(size, Image.Resampling.LANCZOS), "11", zoom, "bar")
        except OcrError:
            return []

    with ThreadPoolExecutor(max_workers=2) as pool:
        extra = pool.submit(run_bars)
        first = run_ocr(processed)
        first = merge_lines(first, extra.result())
    # Retry only predominantly dark, poor-OCR images; inverted text preserves coordinates.
    if ImageStat.Stat(processed.convert("L")).mean[0] < 110 and (
        len(first) < 2 or sum(l.confidence for l in first) / max(1, len(first)) < 55
    ):
        try:
            second = run_ocr(ImageOps.invert(processed.convert("RGB")))
            quality = lambda lines: sum(
                len(l.text) * max(0, l.confidence - 18) for l in lines
            )
            if quality(second) > quality(first):
                return second
        except OcrError:
            pass
    return first


def recognize(image):
    return group_lines(recognize_lines(image))


class OcrEngine:
    def recognize(self, image):
        return recognize_lines(image)
