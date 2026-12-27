"""Is everything on one line? Measures the left edge of headings and rows, nothing outside the screen, and enough room to tap."""
from common import Server, check, chrome, finish, open_page

MEASURE = """() => {
  const box = e => e.getBoundingClientRect(), W = document.documentElement.clientWidth, wrong = [], label = e => (e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 30);
  const visible = [...document.querySelectorAll('h1,h2,h3,p,button,a,summary,li,input,.die,.round i')].filter(e => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only') && !e.closest('#nav'));
  const edges = q => [...new Set([...document.querySelectorAll(q)].filter(e => e.checkVisibility() && !e.closest('dialog')).map(e => Math.round(box(e).left)))];
  for (const e of visible) {
    const b = box(e);
    if (b.left < -1 || b.right > W + 1) wrong.push('outside the screen: ' + e.tagName + ' ' + label(e));
    if ((e.tagName === 'BUTTON' || e.matches('a.secondary,a.round,a.row,summary')) && (b.height < 44 || b.width < 44)) wrong.push('too small to tap: ' + label(e));
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline' && e.tagName !== 'INPUT') wrong.push('text too wide: ' + label(e));
  }
  return { left: edges('#home h1,.subtitle,.round i,.row svg,.article h2,.article h3,.article>p,.searchbox form,summary h2,#numbers button:first-child .die'),
    names: edges('.round i + span,.row > span'), wrong, fonts: [...new Set(visible.map(e => getComputedStyle(e).fontFamily.split(',')[0]))] };
}"""
with Server() as server, chrome() as browser:
    for w, h in ((320, 568), (360, 640), (390, 844), (768, 1024), (1280, 800), (1920, 1080)):
        for path in ('', 'uitleg/', 'sinterklaas/', 'cadeau-dobbelspel/', 'dobbelsteen/'):
            page = open_page(browser, server.url + path, w, h, on_computer=True, wait='true')
            page.evaluate('document.fonts.ready')
            page.wait_for_timeout(450)  # on a computer a dialog opens first
            page.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('details').forEach(d => d.open = true)")
            m = page.evaluate(MEASURE)
            check(f'{w} /{path}', len(m['left']) == 1 and len(m['names']) <= 1 and not m['wrong'] and m['fonts'] == ['"Zilla Slab"'], m if m['wrong'] else m['left'] + m['names'])
            for button in ('togetherButton', 'appButton') if not path else ():
                page.click('#' + button)
                page.wait_for_timeout(60)
                wrong = page.evaluate(MEASURE)['wrong']
                check(f'{w} {button}', not wrong, wrong)
                page.click('dialog[open] .close')
            page.context.close()
finish()
