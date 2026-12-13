"""Pins: undistort every pin image (1211x1299 PNG with transparent margins).
For each pin box, per breakpoint: keep its height and centre, set its width to the visible pin's
aspect, and crop the image so the visible pin fills the box exactly (no stretching)."""
import re, sys
from PIL import Image

PINS = [  # css file, scope, class, image
    ('think', 's-think', 'k14', 'b28dcc99aed7e7a7'),
    ('wywd', 's-wywd-ab', 'k16', 'c04025d8840bc215'),
    ('wywd', 's-wywd-ab', 'k17', '5330489eff3c3df4'),
    ('wywd', 's-wywd-cd', 'k19', '2e463785d384d7aa'),
    ('wywd', 's-wywd-cd', 'k20', '50fbf7a36242da1a'),
    ('wywd', 's-wywd-cd', 'k28', '2e463785d384d7aa'),
    ('get', 's-get', 'k36', 'c04025d8840bc215'),
    ('get', 's-get', 'k87', 'c04025d8840bc215'),
    ('wontlight', 's-wontlight', 'k27', '1cd42372e88222d5'),
    ('scores', 's-scores', 'k16', '50fbf7a36242da1a'),
    ('wontdark', 's-wontdark', 'k19', '5330489eff3c3df4'),
    ('pricing', 's-pricing', 'k51', '33e7aaff2be779d3'),
    ('founder', 's-founder', 'k9', '2e463785d384d7aa'),
]
num = lambda v: 0.0 if v == '0' else float(v.replace('rem', ''))
fmt = lambda v: '0' if abs(v) < 1e-6 else f'{round(v, 2):g}rem'
report = []
for css, scope, k, img in PINS:
    path = f'src/styles/sections/{css}.css'
    s = open(path, encoding='utf-8').read()
    im = Image.open(f'public/assets/img/{img}.png').convert('RGBA')
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    cw, ch = x1 - x0, y1 - y0
    W, H = im.size
    box = re.compile(r'(\.' + scope + r' \.' + k + r'\{)left:([-\d.]+(?:rem)?);top:([-\d.]+(?:rem)?);width:([\d.]+)rem;height:([\d.]+)rem')
    def fix(m):
        left, top, w, h = num(m.group(2)), num(m.group(3)), float(m.group(4)), float(m.group(5))
        nw = h * cw / ch
        report.append((scope, k, f'{w}x{h} -> {nw:.2f}x{h}'))
        return f'{m.group(1)}left:{fmt(left + (w - nw) / 2)};top:{fmt(top)};width:{fmt(nw)};height:{fmt(h)}'
    s, n = box.subn(fix, s)
    crop = (f'width:{W / cw * 100:.4f}%;height:{H / ch * 100:.4f}%;'
            f'left:{-x0 / cw * 100:.4f}%;top:{-y0 / ch * 100:.4f}%')
    imgrule = re.compile(r'\.' + scope + r' \.' + k + r'>img\{[^}]*\}')
    s, m = imgrule.subn(f'.{scope} .{k}>img{{{crop}}}', s)
    if m == 0:
        s += f'\n.{scope} .{k}>img{{{crop}}}\n'
    open(path, 'w', encoding='utf-8', newline='\n').write(s)
    report.append((scope, k, f'boxes {n}, img rules {m}'))
for r in report: print(*r)
