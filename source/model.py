"""Authoring model for a complete standalone story."""


def view(title, note, art):
    return dict(title=title, note=note, art=art)


def site(slug, title, deck, palette, layout, visual, cover, frames, demo_title, demo_intro,
         control, options, *, sources=(), method='The plates are original illustrations made for this edition.',
         audio=None, table=None, lab=None, motion=False):
    assert len(frames) == 4 and len(options) >= 2
    return dict(slug=slug, title=title, deck=deck, palette=palette, layout=layout,
                visual=visual, cover=cover, frames=frames, demoTitle=demo_title,
                demoIntro=demo_intro, control=control, options=options, sources=sources,
                method=method, audio=audio, table=table, lab=lab, motion=motion)


def edition(slug, title, deck, palette, layout, visual, draw, steps, activity, options, **extras):
    return site(slug, title, deck, palette, layout, visual, draw('cover'),
                [view(title, note, draw(index)) for index, (title, note) in enumerate(steps)],
                *activity, [view(title, note, draw(key)) for title, note, key in options], **extras)


def dial(label, low, high, step, start, unit=''):
    return dict(label=label, min=low, max=high, step=step, start=start, unit=unit)
