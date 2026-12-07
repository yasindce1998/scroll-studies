from art import *
from model import edition


def trench(key):
    n = {'cover':3,'surface':0,'cut':2,'floor':3}.get(key,key)
    layers=[('M0 111Q159 136 314 110T720 124V177Q529 159 337 185T0 172Z','#624944','01  TOPSOIL'),
            ('M0 173Q169 192 337 185T720 177V260Q478 226 307 253T0 263Z','#a77557','02  MAKEUP'),
            ('M286 187L441 180Q434 260 397 291H330Q289 263 286 187Z','#735161','03  PIT FILL'),
            ('M0 263Q154 250 307 253L330 291H397L444 241Q565 242 720 260V327H0Z','#b99d70','04  FLOOR')]
    return plate('#3a2c2f',*(path(d,fill,'#eee0bc',1) for d,fill,_ in layers[:n+1]),
                 *(text(x,y,layers[i][2],size=16) for i,(x,y) in enumerate([(44,151),(44,218),(313,236),(44,305)]) if i<=n),
                 *(circle(474+i*18,282+(i%2)*9,6,'#f0c18d') for i in range(5)) if n>=3 else (),text(36,390,'FICTIONAL TRENCH / RELATIVE SEQUENCE',size=18))


def vessel(key):
    n = {'cover':3,'fragments':0,'join':2,'fill':3}.get(key,key)
    shapes=[('M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z','#bb7657'),('M-29 -92L114 -88L109 -29L55 18L-16 -28Z','#a85d47'),
            ('M-104 -19L-51 14L-13 62L-35 112L-64 101Z','#d29367'),('M-13 62L54 18L92 42L61 101L-35 112Z','#b56b51')]
    pieces=[]
    for i,(d,fill) in enumerate(shapes):
        x, y = [(-67,-34),(68,-34),(-67,40),(68,40)][i] if n < 2 else (0, 0)
        pieces.append(group(path(d,fill,'#492e36',3),transform=f'translate({x} {y})'))
    return plate('#483238',grid('#ba8d72',34),group(path('M-126 -91Q0 -106 118 -91L91 53L63 105Q0 121 -64 105Z','#dfc496' if n==3 else 'none','#f7ca9b',2,'5 7') if n>=2 else '',*pieces,transform='translate(360 199) scale(1.22)'),text(360,400,['SEPARATE SHERDS','GROUP BY EDGE','DRY FIT','FILL IN PALE OCHRE'][n],size=19,align='middle'))


def station(key):
    n = {'cover':1,'original':1,'below':2,'west':3}.get(key,key)
    if n==1:
        return plate('#343032','<image href="./penn-station.jpg" x="24" y="16" width="672" height="380" preserveAspectRatio="xMidYMid meet"/>',text(360,422,'DETROIT PUBLISHING CO. / LIBRARY OF CONGRESS',size=15,align='middle'))
    ink='#78685d'; sand='#e7d4b3'
    return plate(sand,grid(ink,19),rect(80,70,261,284,'#c2b292',ink,2),rect(379,70,261,284,'#c2b292',ink,2),
                 rect(89,125,243,177,'#bc7760' if n==3 else '#d9c6a2',ink,2),rect(388,125,243,177,'#826b75' if n==2 else '#bd8a70',ink,2),
                 path('M43 205H679M43 222H679M43 239H679',stroke='#364854',sw=3,dash='7 5'),
                 text(214,108,'FARLEY BLOCK','#43323a',18,'middle'),text(514,108,'PENN BLOCK','#43323a',18,'middle'),text(360,404,{0:'TUNNELS / SCHEMATIC',2:'1960s / TRACKS BELOW',3:'2021 / ENTRANCE TO THE WEST'}[n],'#43323a',18,'middle'))


SITES=[
    edition('below-the-trench','Below the Trench','Four deposits hold a relative sequence, but depth alone cannot tell the whole story.',('#ece1cc','#3a2c2f','#823f35','#dac6a5','#3a2c2f','#fff0d0','sans'),'split','Read the deposits in relation',trench,
            [('Strip back the topsoil','Recording begins before removal. A deposit is assigned its own context number.'),('Record the buildup','One layer lies over another. In undisturbed deposits this is evidence of relative order.'),('Look for a cut','A pit crosses an earlier boundary. The cut postdates the material it cut; its fill postdates the cut.'),('Read the floor','Objects on a surface may relate to activity there. A disturbed or reused item is not automatically the date of the surface.')],('Reveal a context','Switch between the shallow deposit, the pit relationship, and the floor.','Recorded context'),[('Surface','First deposit revealed above the rest.','surface'),('Pit fill','The fill has a boundary that cuts the earlier material.','cut'),('Floor','Objects are present, but the interpretation depends on their positions.','floor')],sources=[('Historic England: Using archaeological stratigraphic data','https://historicengland.org.uk/whats-new/research/back-issues/the-matrix-using-archaeological-stratigraphic-data/')],method='Fictional teaching section; no excavation site or collection is represented.'),
    edition('a-vessel-in-pieces','A Vessel in Pieces','A display can show the shape of a pot without pretending every part survived.',('#f5e7d9','#483238','#884435','#e8cdb6','#483238','#fff0da','serif'),'feature','Separate evidence from reconstruction',vessel,
            [('Record each fragment','Photograph and number sherds before any treatment. The records preserve the starting state.'),('Compare the edges','Look for matching breaks and consistent curvature. Not every piece found nearby belongs to the same object.'),('Dry-fit the joins','Test likely fits without adhesive. A tempting join can still misalign the vessel profile.'),('Make losses visible','A support or fill can suggest the outline. A contrasting color makes it possible to distinguish what survives.')],('Separate the reconstruction','Show fragments, their fitted arrangement, or the display with a distinguishable fill.','Object view'),[('Fragments only','Four illustrated sherds shown without reconstruction.','fragments'),('Dry fit','The positions suggest a vessel but leave gaps.','join'),('Display fill','Pale ochre represents added material.','fill')],sources=[('Historic England: Archaeological conservation','https://historicengland.org.uk/research/methods/archaeology/archaeological-conservation/')],method='Illustrative practice example, not instructions for treating a historic object.'),
    edition('the-long-platform','The Long Platform','New York Penn Station changed above street level while trains kept using the corridor beneath it.',('#303940','#f9ebd1','#eacba4','#444b4c','#343032','#fff1d7','serif'),'poster','Three versions of the same rail address',station,
            [('The rail approach','Tunnels under the Hudson and East rivers connected Manhattan to the regional network. The diagram simplifies the below-grade route.'),('1910 / The original station','McKim, Mead & White’s station opened in 1910. An archival photograph shows its street-facing mass and roof.'),('1963 / Demolition begins','The aboveground station came down, while underground platforms stayed in use. A new arena and offices occupied the site.'),('2021 / A hall to the west','Moynihan Train Hall opened in the former Farley Post Office building across Eighth Avenue, expanding access to the station.')],('Compare the dates','Switch from an archive photograph to schematic maps of what changed on the two blocks.','Penn Station era'),[('1910 / Street building','Detroit Publishing Co. photograph of the original station.','original'),('1960s / Below grade','The old aboveground building was removed; tracks continued below.','below'),('2021 / Farley block','The new passenger hall is west of the original station site.','west')],sources=[('Library of Congress: Detroit Publishing Company photograph (det.4a23398)','https://hdl.loc.gov/loc.pnp/det.4a23398'),('Library of Congress: Detroit Publishing Company rights and access','https://www.loc.gov/pictures/collection/det/rights.html'),('New York Transit Museum: Penn Station timeline','https://www.nytransitmuseum.org/wp-content/uploads/2024/09/Penn-Station-Train-Talk-at-Plaza-33.pdf'),('Empire State Development: Moynihan Train Hall','https://esd.ny.gov/moynihan-station-development-corporation-subsidiary')],method='Photograph: Detroit Publishing Co., Library of Congress, no known restrictions. The block maps are original and schematic; the photograph is an archival plate rather than a reconstruction.'),
]
