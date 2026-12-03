"""One catalog look: 1080 white square, product centered, same visual size."""
from collections import deque
from pathlib import Path

from PIL import Image
from rembg import new_session, remove

ROOT = Path("client/public/products")
TARGET = 1080
FILL = 0.72
SCENE = {
    "mascara-banho-de-verniz-500g.webp",
    "perfume-angely-60ml.webp",
}


def flood_background(im: Image.Image) -> Image.Image:
    im = im.convert("RGB")
    w, h = im.size
    px = im.load()

    def is_bg(x: int, y: int) -> bool:
        r, g, b = px[x, y]
        lum = (r + g + b) / 3
        sat = max(r, g, b) - min(r, g, b)
        if min(r, g, b) >= 240:
            return True
        return sat <= 16 and 145 <= lum <= 236

    seen = bytearray(w * h)
    queue = deque()
    for x in range(w):
        queue.append((x, 0))
        queue.append((x, h - 1))
    for y in range(h):
        queue.append((0, y))
        queue.append((w - 1, y))
    while queue:
        x, y = queue.popleft()
        i = y * w + x
        if seen[i] or not is_bg(x, y):
            continue
        seen[i] = 1
        px[x, y] = (255, 255, 255)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                queue.append((nx, ny))
    return im


def frame(im: Image.Image) -> Image.Image:
    im = flood_background(im)
    w, h = im.size
    px = im.load()
    minx, miny, maxx, maxy = w, h, 0, 0
    found = False
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if r < 244 or g < 244 or b < 244:
                found = True
                minx = min(minx, x)
                miny = min(miny, y)
                maxx = max(maxx, x)
                maxy = max(maxy, y)
    if not found:
        return Image.new("RGB", (TARGET, TARGET), (255, 255, 255))
    cut = im.crop((minx, miny, maxx + 1, maxy + 1))
    longest = max(cut.size)
    scale = (TARGET * FILL) / longest
    nw = max(1, int(cut.size[0] * scale))
    nh = max(1, int(cut.size[1] * scale))
    cut = cut.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (TARGET, TARGET), (255, 255, 255))
    canvas.paste(cut, ((TARGET - nw) // 2, (TARGET - nh) // 2))
    return canvas


def solares_bottle_and_box(session) -> Image.Image:
    import urllib.request

    url = (
        "https://p16-oec-sg.ibyteimg.com/tos-alisg-i-aphluv4xwc-sg/"
        "7196a021d41243b4817db5e6849d2fa1~tplv-aphluv4xwc-resize-webp:800:1066.webp"
    )
    raw = Path("tmp-solares.webp")
    urllib.request.urlretrieve(url, raw)
    cut = remove(Image.open(raw).convert("RGB"), session=session)
    raw.unlink(missing_ok=True)
    alpha = cut.getchannel("A")
    bbox = alpha.point(lambda v: 255 if v > 24 else 0).getbbox()
    cut = cut.crop(bbox)
    w, h = cut.size
    ap = cut.getchannel("A").load()
    y0, y1 = int(h * 0.12), int(h * 0.58)

    def col_opaque(x: int) -> int:
        return sum(1 for y in range(y0, y1) if ap[x, y] > 24)

    cols = [x for x in range(w) if col_opaque(x) > (y1 - y0) * 0.22]
    runs = []
    if cols:
        start = prev = cols[0]
        for x in cols[1:]:
            if x > prev + 10:
                runs.append((start, prev))
                start = x
            prev = x
        runs.append((start, prev))
    keep = [False] * w
    for start, end in runs[:2]:
        for x in range(max(0, start - 4), min(w, end + 5)):
            keep[x] = True
    ap2 = cut.getchannel("A")
    px = ap2.load()
    for y in range(h):
        for x in range(w):
            if not keep[x]:
                px[x, y] = 0
    cut.putalpha(ap2)
    plate = Image.new("RGB", cut.size, (255, 255, 255))
    plate.paste(cut, mask=cut.getchannel("A"))
    return plate


def main() -> None:
    session = new_session("u2net")
    for path in sorted(ROOT.glob("*.webp")):
        if path.name == "perfume-solares-60ml.webp":
            image = solares_bottle_and_box(session)
        elif path.name in SCENE:
            image = remove(Image.open(path).convert("RGB"), session=session)
            plate = Image.new("RGB", image.size, (255, 255, 255))
            plate.paste(image, mask=image.getchannel("A"))
            image = plate
        else:
            image = Image.open(path).convert("RGB")
        framed = frame(image)
        framed.save(path, "WEBP", quality=90)
        print(path.name)


if __name__ == "__main__":
    main()
