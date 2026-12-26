from io import BytesIO
import warnings
from PIL import Image, ImageOps, UnidentifiedImageError
from kruchok.config import MAX_BYTES, MAX_PIXELS


class InvalidImage(ValueError):
    pass


def decode_image(data: bytes):
    if not data or len(data) > MAX_BYTES:
        raise InvalidImage("Размер изображения должен быть от 1 байта до 8 МБ.")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(data)) as original:
                if original.format not in {"PNG", "JPEG", "WEBP"}:
                    raise InvalidImage("Нужна картинка PNG, JPEG или WebP.")
                if original.width * original.height > MAX_PIXELS:
                    raise InvalidImage("Картинка слишком большая: больше 16 мегапикселей.")
                if getattr(original, "n_frames", 1) > 1:
                    raise InvalidImage("Анимация не подойдёт, нужна обычная картинка.")
                image = ImageOps.exif_transpose(original).convert("RGBA")
                background = Image.new("RGBA", image.size, "white")
                background.alpha_composite(image)
                return background.convert("RGB")
    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ) as exc:
        raise InvalidImage("Файл не открывается. Возможно, он повреждён.") from exc
