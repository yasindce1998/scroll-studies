from art import *
from model import dial, edition


def bias(key):
    bg, cloth, ink = '#302623', '#e6b186', '#62352d'
    angle = {'cover':45, 0:0, 1:90, 2:45, 3:45, 'warp':0, 'weft':90, 'bias':45}[key]
    marks = grid('#70483c', 18, (48,48,378,390))
    piece = path('M156 103Q213 83 267 117L283 286Q210 311 139 282Z', '#f9dcc3', ink, 2)
    panel = group(piece, line(211,132,211,268,ink,3), path('M203 144L211 130L219 144M203 254L211 268L219 254',stroke=ink,sw=3), transform=f'rotate({angle} 211 201)')
    fold = 43 if angle == 45 else 14 if angle == 90 else 5
    drape = path(f'M464 102Q533 78 603 102L642 333Q599 {326-fold} 565 346Q533 {346+fold} 489 343L437 331Z', '#c47764', '#f3c398', 2)
    folds = [path(f'M{x} 111Q{x-fold} 209 {x+14} {321+(x%4)*6}',stroke='#743b36',sw=4) for x in (479,512,545,578)]
    return plate(bg, rect(32,32,360,368,cloth), marks, panel, drape, *folds,
                 text(47,386,f'{angle:02}° / PATTERN PLACEMENT',ink,16), text(540,398,'DRAPE STUDY',size=16,align='middle'))


def jacket(key):
    n = {'cover':4, 0:0, 1:1, 2:2, 3:3, 'shell':1, 'canvas':2, 'lining':3}[key]
    outline = 'M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z'
    def layer(x, fill, kind, scale=1):
        detail = {'Shell':path('M-38 -129L-57 -72L-25 -41L0 26L25 -41L57 -72L38 -129M0 26V144M-56 62H-14M14 62H56',stroke='#56352f',sw=3),
                  'Support':group(path('M-57 -115L-76 -73L-60 48L-14 24L-17 -44ZM57 -115L76 -73L60 48L14 24L17 -44Z','#d59452'), *(line(-70,y,70,y,'#945731',1,'4 5') for y in range(-63,40,12))),
                  'Lining':path('M0 -98V145M-48 -61Q-21 -41 0 -46Q24 -38 48 -61M-60 117H60',stroke='#f3bdbc',sw=2,dash='5 5')}[kind]
        return group(path(outline,fill,'#ffebd7',2),detail,text(0,188,kind.upper(),size=19,align='middle'),transform=f'translate({x} 209) scale({scale})')
    if n in (0,4):
        panels = [layer(x,c,l,.76) for x,c,l in zip((139,360,581),('#bd6651','#b17748','#844454'),('Shell','Support','Lining'))]
    else:
        fill, label = [('#bd6651','Shell'),('#b17748','Support'),('#844454','Lining')][n-1]
        panels = [layer(360,fill,label),text(48,67,f'LAYER 0{n}',size=22)]
    return plate('#321e27',grid('#b98177',36),*panels)


def runway(key):
    n = {'cover':3, 0:3, 1:0, 2:1, 3:2, 'column':0, 'wrap':1, 'volume':2}[key]
    styles = ['M-41 -80L-19 -91L0 -65L19 -91L41 -80L28 -28L40 122H-40L-28 -28Z',
              'M-48 -81L-24 -91L0 -44L30 -91L50 -78L40 -32L76 106L-61 131L-33 -34Z',
              'M-40 -83L-19 -92L0 -72L19 -92L40 -83L29 -34Q110 4 93 84Q41 147 -96 124Q-107 36 -29 -34Z']
    models = []
    for i in range(3):
        x = 132 + i*228
        models.append(group(ellipse(0,132,82,15,'#302240'),circle(0,-114,19,'#bd8277'),path('M-16 -113Q-16 -142 3 -137Q21 -136 20 -106L7 -120Z','#2c1b33'),
                            path(styles[i],'#9b8bd5','#eadcfc',2),path('M-24 -23Q-8 19 -19 109M9 -24Q30 23 23 108',stroke='#473461',sw=3),
                            text(0,172,['01 / COLUMN','02 / WRAP','03 / VOLUME'][i],size=15,align='middle'),
                            transform=f'translate({x} 211)',opacity=1 if n in (i,3) else .3))
    return plate('#1d182a',poly([(250,0),(470,0),(668,440),(52,440)],'#2f2542'),*models)


SITES = [
    edition('cut-on-the-bias','Cut on the Bias','The angle of a paper pattern can change how a woven cloth falls.',
            ('#f8e9db','#30211e','#833e31','#ecd2bd','#302623','#fff0de','serif'),'split','A diagonal through the weave',bias,
            [('Along the warp','The lengthwise yarns set the 0° reference. Align the pattern arrow parallel to the selvage.'),('Across the weft','Turn the same pattern 90°. The crosswise direction is a second straight grain.'),('On the true bias','At 45°, yarns can shift against each other. Many wovens yield more in this direction.'),('Let it hang','On a bias panel the hem can lengthen as the cloth settles. Check it while hanging before leveling.')],
            ('Turn the pattern','Compare three placements on the same square weave, then pick an angle.','Grain direction'),
            [('Warp','Lengthwise placement. The model shows a firmer hang.','warp'),('Weft','Crosswise placement. The texture and stiffness depend on the textile.','weft'),('True bias','45° placement. The diagram exaggerates the deeper folds.','bias')],
            lab=dict(kind='bias',dials=[dial('Pattern angle',0,90,1,0,'°')]),method='Original schematic, not a printable cutting pattern. Fiber, weave structure, finish, and garment weight all affect drape.'),
    edition('inside-the-jacket','Inside the Jacket','Open up a tailored jacket and see what gives the shoulders, lapels, and front their shape.',
            ('#fbefe5','#321e27','#883b51','#e9cace','#321e27','#ffe6d9','serif'),'feature','An exploded garment',jacket,
            [('Cut before joining','The front pieces, sleeves, and body begin flat. Match grain and balance marks before assembly.'),('Build the shell','Join the outer cloth and press the seams. Turn the lapels to see where the cloth rolls.'),('Support the front','Canvas or interfacing supplies structure. The front support is distinct from the lining.'),('Close with the lining','The lining covers inner seams and has enough ease for reach. The jacket should still move when worn.')],
            ('Lift the layers','Inspect three cutaway views of the same garment.','Visible jacket layer'),
            [('Outer shell','The lapel and pocket positions belong to the outer shell.','shell'),('Front support','The canvas reinforces the front and can help shape the roll.','canvas'),('Lining','An inner pleat leaves room for movement.','lining')],
            method='This is one schematic of a tailored jacket. Construction varies between fused, half-canvas, and full-canvas garments.'),
    edition('one-collection-three-looks','One Collection, Three Looks','One lilac twill becomes a column, a wrap, and a shape with room to move.',
            ('#21182d','#f5e7f9','#d7aaff','#352440','#1d182a','#ffedff','sans'),'poster','One cloth under three spotlights',runway,
            [('The cloth stays','Imagine a midweight lilac twill, from one roll and cut in one color. The artwork holds cloth and lighting constant.'),('Look 01 / Column','Long vertical seams keep the silhouette close. A slit would let the wearer take a longer stride.'),('Look 02 / Wrap','A diagonal overlap changes the visual axis. The amount of overlap determines how much coverage remains in movement.'),('Look 03 / Volume','Added side-panel width moves fabric away from the body. Keep the shoulder line stable to make that volume legible.')],
            ('Call the looks','Spotlight a single look and compare where the extra cloth goes.','Runway spotlight'),
            [('Column','Close to the body, with the strongest vertical line.','column'),('Wrap','The overlap puts the diagonal front and center.','wrap'),('Volume','Extra width lives below a controlled shoulder.','volume')],
            method='The looks and renderings are original editorial concepts; they are not attributed to a real collection or fashion house.'),
]
