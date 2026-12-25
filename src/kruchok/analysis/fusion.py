"""Normalized saliency mass and one-time allocation of overlapping pixels."""

import numpy as np


def fuse(blocks, a, width, height):
    """Allocate overlapping blocks once, by max evidence severity then OCR confidence."""
    ah, aw = a.shape
    used = np.zeros((ah, aw), bool)
    ordered = sorted(
        blocks, key=lambda b: (-b["strength"], -b["ocr_confidence"], b["id"])
    )
    awmi = 0
    for b in ordered:
        x1, y1, x2, y2 = b["bbox"]
        l = max(0, min(aw, int(x1 * aw / width)))
        t = max(0, min(ah, int(y1 * ah / height)))
        r = max(l, min(aw, int(np.ceil(x2 * aw / width))))
        d = max(t, min(ah, int(np.ceil(y2 * ah / height))))
        region = a[t:d, l:r]
        mask = ~used[t:d, l:r]
        mass = float(region[mask].sum(dtype=np.float64))
        used[t:d, l:r] = True
        contribution = mass * b["strength"]
        awmi += contribution
        b["attention"] = round(mass, 5)
        b["contribution"] = round(contribution, 5)
    return round(min(1, max(0, awmi)), 5)
