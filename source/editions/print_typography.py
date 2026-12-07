from art import *
from model import dial, edition

PAPER, INK = '#f4dfb4', '#40283d'


def inks(key):
    n, shift = {'cover':(3,0), 0:(0,0), 1:(1,0), 2:(2,0), 3:(3,0), 'aligned':(3,0), 'shifted':(3,19), 'two':(2,0)}[key]
    layers = [circle(316,192,120,'#e4a139'), poly([(205,315),(391,75),(486,315)],'#ac4357'),
              group(path('M270 315L435 102L469 102L302 315Z','#36596d'),line(235,313,492,313,'#36596d',12),transform=f'translate({shift} 0)')]
    return plate(PAPER, *(path(f'M{x-9} {y}H{x+9}M{x} {y-9}V{y+9}',stroke=INK,sw=2) for x in (58,662) for y in (52,388)),
                 group(*layers[:n]),text(84,88,'FORM / 03',INK,26),text(84,398,f'{n} INK PASSES',INK,24),text(639,398,f'{shift:+} UNITS',INK,18,'end'))


def press(key):
    n = {'cover':3,'loose':0,'locked':1,'printed':3}.get(key,key)
    words = ['T Y P E','TYPE','TYPE','TYPE']
    marks = [rect(94,78,532,284,'#a07b57', '#f6dab1',3,8),rect(112,105,496,204,'#50352c')]
    if n == 0:
        for i, letter in enumerate('TYPE'):
            x=176+i*122
            marks += [group(rect(x,151,75,107,'#a18265','#eec598',2,2),text(x+37,223,letter,INK,51,'middle',True),transform=f'rotate({i*12-18} {x+37} 204)')]
    else:
        marks += [rect(148,127,424,163,'#ffedcc' if n == 3 else '#b69878'),text(360,237,words[n],INK,105,'middle',True)]
        if n == 2: marks += [line(180,265,540,265,'#cc6355',10)]
    return plate('#392c30',*marks,text(360,399,['LOOSE SORTS','LOCKED FORME','INKED SURFACE','PROOF IMPRESSION'][n],size=23,align='middle'))


def glyph(key):
    n = {'cover':3,'thin':1,'regular':2,'heavy':3}.get(key,key)
    width = [3,15,30,53][n]
    return plate('#233844',grid('#9cb1af',32),line(111,342,609,342,'#99aeb6',2,'4 6'),line(111,98,609,98,'#99aeb6',2,'4 6'),
                 path('M224 342L358 98L492 342M277 254H442',stroke='#f1c874',sw=width),
                 *(circle(x,y,6,'#ffedcb','#254455',2) for x,y in [(224,342),(358,98),(492,342),(277,254),(442,254)]),text(111,381,'BASELINE',size=17),text(611,79,'CAP HEIGHT',size=17,align='end'))


SITES = [
    edition('three-inks-one-poster','Three Inks, One Poster','A registration error can make the third color look like an entirely new shape.',
            ('#f5e5c6','#40283d','#924139','#eaca90','#f4dfb4','#40283d','sans'),'poster','Build the print in three passes',inks,
            [('Start with registration','Crosses outside the artwork give every screen the same plate position.'),('Print the yellow','The circular base sets the largest uninterrupted color area.'),('Add the red','A red triangle gives the poster its second silhouette.'),('Overprint the blue','The blue diagonal must meet the triangle at its intended edge; a shift leaves the mismatch visible.')],
            ('Move the last pass','Compare what happens when only the blue pass moves.','Registration'),[('Aligned','Three passes share one plate origin.','aligned'),('Shifted blue','The blue mark is 19 diagram units to the right.','shifted'),('Blue removed','Inspect the two lower passes without the edge overlay.','two')],method='Flat-color SVG approximations; actual overprint colors depend on the ink, paper, and transparency.'),
    edition('set-by-hand','Set by Hand','A line of type is a physical assembly before it becomes an impression.',
            ('#faebd9','#392c30','#8e4c3c','#e4c8a3','#392c30','#fff0ce','serif'),'feature','From individual sorts to proof',press,
            [('Pick the sorts','Each individual metal letter is a sort. Its face reads in reverse so the impression reads forward.'),('Lock the forme','Spaces and furniture fill the gaps, and the assembly is tightened so the pieces cannot shift.'),('Roll a thin ink film','Ink goes on the raised image areas. Too much hides detail around the strokes.'),('Pull a proof','Check impression, spacing, and inking before repeating the run.')],
            ('Inspect the type bed','Switch between individual pieces, a locked line, and the proof.','Press view'),[('Loose sorts','Individual pieces before spacing and lockup.','loose'),('Locked forme','A single unit ready for ink.','locked'),('Proof','The resulting reading side is shown face-up.','printed')],method='Diagrams show letter shapes in reading order for clarity. Physical type faces are reversed.'),
    edition('anatomy-of-an-a','The Anatomy of an A','Starting with two diagonals, discover why drawing type means drawing the space around it, too.',
            ('#e5eeec','#233844','#7b4520','#cadbda','#233844','#fff2dc','sans'),'split','A letter from three strokes',glyph,
            [('Mark the proportions','Cap height and baseline stay fixed while the weight changes.'),('Draw the skeleton','Two diagonals and a crossbar set the proportions of this particular A.'),('Add the stroke','As the strokes grow, the counter between the diagonals shrinks.'),('Set a line','Spacing is easiest to judge in a sequence, not with a single centered glyph.')],
            ('Change weight and spacing','Compare three glyph weights, then adjust the live specimen.','Preset weight'),[('Light','Thin strokes leave a large counter.','thin'),('Regular','A wider stroke reduces the opening.','regular'),('Heavy','The shared cap height makes the weight difference easy to see.','heavy')],lab=dict(kind='type',dials=[dial('Stroke weight',3,26,1,11),dial('Tracking',0,20,1,4)])),
]
