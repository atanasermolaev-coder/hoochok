"""Offline check of pinned installed packages before invoking pip."""

import re
import sys
from importlib.metadata import PackageNotFoundError, version
from importlib.util import find_spec
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def requirements(path):
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line.startswith("-r "):
            yield from requirements(path.parent / line[3:].strip())
        elif line and not line.startswith("#"):
            m = re.fullmatch(r"([A-Za-z0-9_.-]+)(?:\[[^]]+\])?==([^ ]+)", line)
            if not m:
                raise ValueError(f"Unpinned launcher requirement: {line}")
            yield m.groups()


def main(profile):
    try:
        for dep, expected in requirements(ROOT / profile):
            if version(dep) != expected:
                return 1
        project_version = re.search(
            r'^version\s*=\s*"([^"]+)"',
            (ROOT / "pyproject.toml").read_text(encoding="utf-8"),
            flags=re.M,
        )[1]
        if version("kruchok") != project_version:
            return 1
        spec = find_spec("kruchok")
        if (
            not spec
            or not spec.origin
            or Path(spec.origin).resolve().parent != ROOT / "src" / "kruchok"
        ):
            return 1
    except (PackageNotFoundError, ValueError, OSError, TypeError):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
