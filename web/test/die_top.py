"""Is the right number on top for all 6 x 48 throws? Counts the white dots on the top side of the die that was drawn."""
import base64

import cv2
import numpy as np
from common import Server, check, chrome, finish, open_page

DRAW = """([value, path]) => { dieView.place(value, path); dieView.frame(1e9, false); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const x = c.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0); return c.toDataURL().split(',')[1]; }"""
with Server() as server, chrome(software_gl=True) as browser:
    page = open_page(browser, server.url + 'dobbelsteen/', wait='state && die && loaded && !!dieView')
    for value in range(1, 7):
        wrong = []
        for path in range(48):
            image = cv2.imdecode(np.frombuffer(base64.b64decode(page.evaluate(DRAW, [value, path])), np.uint8), 1)
            count, _, stats, _ = cv2.connectedComponentsWithStats((image.min(axis=2) > 235).astype(np.uint8))
            # dots on the sides are flat ellipses, the ones on top are nearly round
            dots = sum(1 for i in range(1, count) if stats[i][4] > 60 and stats[i][3] / stats[i][2] > .7)
            if dots != value:
                wrong.append((path, dots))
        check(f'{value} on top in all 48 paths', not wrong, wrong[:6])
finish()
