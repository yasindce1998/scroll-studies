"""Small SVG authoring helpers for the original, local editorial illustrations."""

from html import escape

CREAM = '#fff5dd'


def group(*parts, transform='', opacity=1):
    return f'<g transform="{transform}" opacity="{opacity}">{"".join(parts)}</g>'


def rect(x, y, w, h, fill, stroke='none', sw=1, r=0):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def circle(x, y, r, fill, stroke='none', sw=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def ellipse(x, y, rx, ry, fill, stroke='none', sw=1):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def path(d, fill='none', stroke='none', sw=1, dash=''):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="{dash}"/>'


def line(x, y, x2, y2, color, sw=1, dash=''):
    return path(f'M{x} {y}L{x2} {y2}', stroke=color, sw=sw, dash=dash)


def poly(points, fill, stroke='none', sw=1):
    return path('M' + 'L'.join(f'{x} {y}' for x, y in points) + 'Z', fill, stroke, sw)


def text(x, y, value, fill=CREAM, size=18, align='start', serif=False):
    font = 'Georgia,serif' if serif else 'monospace'
    return f'<text x="{x}" y="{y}" fill="{fill}" font-family="{font}" font-size="{size}" text-anchor="{align}">{escape(str(value))}</text>'


def grid(color, step=32, bounds=(28, 28, 692, 412)):
    x, y, right, bottom = bounds
    return group(*(line(i, y, i, bottom, color) for i in range(x, right + 1, step)),
                 *(line(x, i, right, i, color) for i in range(y, bottom + 1, step)), opacity=.23)


def plate(bg, *parts):
    return group(rect(0, 0, 720, 440, bg), *parts)


def chart(series, *, bg, ink, colors, labels, limits, ticks, unit='', x=116, y=70, w=540, h=278):
    """Draw lines on shared, explicit axes. Units and values also appear in page text."""
    low, high = limits
    yy = lambda value: round(y + h * (1 - (value - low) / (high - low)), 2)
    xs = [x + round(w * i / (len(labels) - 1), 2) for i in range(len(labels))]
    guides = [group(line(x, yy(tick), x+w, yy(tick), ink, dash='2 5'),
                    text(x-12, yy(tick)+5, f'{tick:g}{unit}', ink, 15, 'end')) for tick in ticks]
    marks = []
    for values, color in zip(series, colors, strict=True):
        points = list(zip(xs, map(yy, values), strict=True))
        marks.append(path('M' + 'L'.join(f'{a} {b}' for a, b in points), stroke=color, sw=4))
        marks.extend(circle(a, b, 6, color, bg, 2) for a, b in points)
    return plate(bg, *guides, *marks, *(text(a, y+h+35, label, ink, 16, 'middle') for a, label in zip(xs, labels, strict=True)))
