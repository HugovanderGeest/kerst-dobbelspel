"""Makes the favicon, the app icons and the sharing picture in src/static. The mark is a die with a bow: a present."""
import base64
import io
import pathlib

from PIL import Image
from playwright.sync_api import sync_playwright

STATIC = pathlib.Path(__file__).resolve().parent / 'src/static'
RED, GREEN, BLUE = '#D8281E', '#00704A', '#1F4FB5'
DOTS = ((26, 26), (74, 26), (50, 50), (26, 74), (74, 74))


def die(line=5):
    dots = ''.join(f'<circle cx="{x}" cy="{y}" r="9.5" fill="#000"/>' for x, y in DOTS)
    return f'<rect x="{line / 2}" y="{line / 2}" width="{100 - line}" height="{100 - line}" rx="15" fill="#fff" stroke="#000" stroke-width="{line}"/>{dots}'


def bow(color, line=5):
    return (f'<g fill="{color}" stroke="#000" stroke-width="{line}" stroke-linejoin="round">'
            '<path d="M50 2C40-24 8-30 6-12 5 2 28 6 50 2ZM50 2C60-24 92-30 94-12 95 2 72 6 50 2Z"/>'
            '<rect x="42" y="-8" width="16" height="14" rx="4"/></g>')


def mark(x, y, scale, angle=0):
    return f'<g transform="translate({x} {y}) rotate({angle} {50 * scale} {50 * scale}) scale({scale})">{die()}{bow(GREEN)}</g>'


def font(weight):
    data = base64.b64encode((STATIC / f'zilla-slab-{weight}.woff2').read_bytes()).decode()
    return f'@font-face{{font-family:Z;font-weight:{weight};src:url(data:font/woff2;base64,{data})}}'


def svg(width, height, view, inner):
    return (f'<style>{font(500)}{font(700)}body{{margin:0}}</style><svg width="{width}" height="{height}" viewBox="{view}" '
            f'xmlns="http://www.w3.org/2000/svg" font-family="Z" style="font-variant-numeric:lining-nums">{inner}</svg>')


def icon(size, scale):
    inner = f'<rect width="100" height="100" fill="{RED}"/>' + mark(50 - 50 * scale, 50 - 50 * scale + 13 * scale, scale)
    return svg(size, size, '0 0 100 100', inner)


favicon = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -30 104 132">{die(8)}{bow(RED, 6)}</svg>'
(STATIC / 'favicon.svg').write_text(favicon, newline='\n')

sharing = svg(1200, 630, '0 0 1200 630', f'''<rect width="1200" height="630" fill="#fff"/>
<g font-weight="700"><text x="76" y="178" font-size="122">Dobbelspel</text><text x="76" y="296" font-size="122">met cadeautjes</text></g><text x="80" y="370" font-size="44" font-weight="500">Regels, timer en dobbelsteen. Gratis.</text>
<rect y="450" width="400" height="180" fill="{GREEN}"/><rect x="400" y="450" width="400" height="180" fill="{BLUE}"/><rect x="800" y="450" width="400" height="180" fill="{RED}"/>
<g fill="#fff" font-weight="700"><text x="76" y="578" font-size="124">1</text><text x="154" y="562" font-size="42">Verzamelen</text><text x="440" y="578" font-size="124">2</text><text x="522" y="562" font-size="42">Ruilen</text><text x="840" y="578" font-size="124">3</text><text x="922" y="562" font-size="42">Stelen</text></g>{mark(930, 112, 1.9, 9)}''')

# Android shows this one next to a notification: white, with holes for the dots
badge = ('<style>body{margin:0;background:transparent}</style><svg width="96" height="96" viewBox="-6 -6 112 112"><path fill-rule="evenodd" fill="#fff" '
         'd="M18 0H82A18 18 0 0 1 100 18V82A18 18 0 0 1 82 100H18A18 18 0 0 1 0 82V18A18 18 0 0 1 18 0Z'
         + ''.join(f'M{x - 11} {y}a11 11 0 1 0 22 0a11 11 0 1 0-22 0Z' for x, y in DOTS) + '"/></svg>')

PICTURES = [
    ('og.png', 1200, 630, sharing, False),
    ('icon-512.png', 512, 512, icon(512, .66), False),
    ('icon-192.png', 192, 192, icon(192, .66), False),
    ('apple-touch-icon.png', 180, 180, icon(180, .64), False),
    # more space around it, because Android cuts a circle out of this one
    ('icon-round-512.png', 512, 512, icon(512, .5), False),
    ('badge.png', 96, 96, badge, True),
]

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)

    def shot(width, height, content, transparent):
        page = browser.new_page(viewport={'width': width, 'height': height})
        page.set_content(content)
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(150)
        data = page.screenshot(omit_background=transparent)
        page.close()
        return data

    for name, width, height, content, transparent in PICTURES:
        (STATIC / name).write_bytes(shot(width, height, content, transparent))
    small = shot(96, 96, '<style>body{margin:0}</style>' + favicon.replace('<svg ', '<svg width="96" height="96" '), True)
    browser.close()

Image.open(io.BytesIO(small)).save(STATIC / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
