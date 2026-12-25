from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
font = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def f(n, heavy=False):
    return ImageFont.truetype(bold if heavy else font, n)


for name, lines in [
    (
        "pressure",
        [
            "ТОЛЬКО СЕГОДНЯ!",
            "Осталось 15 минут",
            "Осталось всего 2 штуки",
            "Нет, я не хочу экономить",
        ],
    ),
    (
        "neutral",
        [
            "Расписание занятий",
            "Лекция в аудитории 307",
            "Гарантия 12 месяцев",
            "Открыть список",
        ],
    ),
]:
    im = Image.new("RGB", (900, 660), "#edf2f7")
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((45, 35, 855, 625), 25, fill="white")
    d.text((85, 75), "ВИТРИНА • учебный пример", font=f(23), fill="#475569")
    d.text(
        (85, 140),
        lines[0],
        font=f(39, True),
        fill="#b91c1c" if name == "pressure" else "#0f172a",
    )
    d.text((85, 230), lines[1], font=f(35), fill="#111827")
    d.text((85, 310), lines[2], font=f(35), fill="#111827")
    d.rounded_rectangle((85, 420, 810, 520), 14, fill="#183d4b")
    d.text((102, 447), lines[3], font=f(30), fill="white")
    im.save(root / "demo" / f"{name}.png")
