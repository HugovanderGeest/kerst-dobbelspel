"""Makes print.html, the printed game: rule cards, action cards and one large sheet.

The texts are in template.html, the styling in print.css and the drawings in drawings.js.
Add ?seated to the address for the game without walking: everybody stays in their chair
and passes the presents on."""
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
FONT = '<link href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@500;600;700&display=block" rel="stylesheet">'


def read(name):
    return (HERE / name).read_text(encoding='utf-8')


# The QR codes are in qr.json. For a game with a fixed code of your own, put
# QR_OWN and QR_SEATED_OWN in qr-own.json. Git ignores that file.
qr = json.loads(read('qr.json'))
qr.update(QR_OWN=qr['QR_PUBLIC'], QR_SEATED_OWN=qr['QR_SEATED_PUBLIC'])
if (HERE / 'qr-own.json').exists():
    qr.update(json.loads(read('qr-own.json')))

html = read('template.html')
for mark, text in {'<!--FONT-->': FONT, '/*STYLE*/': read('print.css'), '/*DRAWINGS*/': read('drawings.js'), **qr}.items():
    html = html.replace(mark, text)

(HERE / 'print.html').write_text(html, encoding='utf-8', newline='\n')
print('print.html', len(html))
