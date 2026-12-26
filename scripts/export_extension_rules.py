"""Переносит правила сервера в расширение: уловки и условия оплаты и работы с данными.

Расширение проверяет страницу прямо в браузере и должно находить то же самое, что и сервер.
Запуск: python scripts/export_extension_rules.py (с ключом --check только сверяет файл).
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from kruchok.analysis.conditions import GROUPS  # noqa: E402
from kruchok.domain.taxonomy import TAXONOMY  # noqa: E402

TARGET = ROOT / "extension" / "src" / "rules.ts"
WORD = r"\p{L}\p{N}_"
HEAD = """/*
 * Создано скриптом scripts/export_extension_rules.py из domain/taxonomy.py и analysis/conditions.py.
 * Не правьте руками: измените правила на сервере и запустите скрипт ещё раз.
 */
export const RULES:Record<string,string[]>="""


def to_js(pattern: str) -> str:
    """В JavaScript \\w и \\b не знают кириллицы, поэтому записываем их через свойства Юникода."""
    out, i, in_class = [], 0, False
    while i < len(pattern):
        pair = pattern[i : i + 2]
        if pair == r"\w":
            out.append(WORD if in_class else f"[{WORD}]")
            i += 2
        elif pair == r"\b":
            starts = i == 0 or pattern[i - 1] in "(|"
            out.append(f"(?<![{WORD}])" if starts else f"(?![{WORD}])")
            i += 2
        elif pair.startswith("\\"):
            out.append(pair)
            i += 2
        else:
            if pattern[i] == "[":
                in_class = True
            elif pattern[i] == "]":
                in_class = False
            out.append(pattern[i])
            i += 1
    return "".join(out)


def render() -> str:
    rules = {t.code: [to_js(p) for p in t.patterns] for t in TAXONOMY}
    conditions = {
        f"{prefix}-{code}": to_js(pattern)
        for prefix, mode in (("V1", "purchase"), ("V2", "privacy"))
        for code, (_, pattern) in GROUPS[mode].items()
    }
    return (
        HEAD
        + json.dumps(rules, ensure_ascii=False, indent=1)
        + ";\nexport const CONDITIONS:Record<string,string>="
        + json.dumps(conditions, ensure_ascii=False, indent=1)
        + ";\n"
    )


def main() -> int:
    text = render()
    if "--check" in sys.argv:
        same = TARGET.exists() and TARGET.read_text(encoding="utf-8") == text
        print("Правила совпадают" if same else "Правила расширения устарели")
        return 0 if same else 1
    TARGET.write_text(text, encoding="utf-8")
    print(TARGET.relative_to(ROOT), sum(len(t.patterns) for t in TAXONOMY), "правил")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
