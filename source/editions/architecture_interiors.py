from art import *
from model import edition


def plan(key):
    n = {'cover':3, 'work':1, 'host':2, 'clear':3}.get(key, key)
    ink = '#263b48'
    furniture = [] if n == 0 else [rect(128,85,116,84,'#8cbbbc',ink,2,3),rect(142,95,32,57,'#f8ecdb',ink),rect(475,83,80,36,'#ba805c',ink),rect(470,282,76,37,'#99b8ad',ink)]
    if n == 1: furniture += [rect(132,282,130,44,'#dcc29f',ink,2),circle(196,261,15,'#556f78')]
    if n == 2: furniture += [rect(270,228,148,62,'#dcc29f',ink,2,12),*(circle(x,y,12,'#556f78') for x in (298,348,397) for y in (209,307))]
    route = path('M351 380V312Q351 190 418 175H510',stroke='#a33420',sw=5,dash='9 8') if n == 3 else ''
    return plate('#eaddc8',grid(ink,25),rect(115,70,450,280,'#f6eee0',ink,8),path('M360 72V153H563M115 190H254V72M300 350H396',stroke=ink,sw=6),*furniture,route,text(340,45,'6 m',ink,17,'middle'),text(602,220,'6 m',ink),text(115,397,'ONE SHELL / THREE ARRANGEMENTS',ink,16))


def house(key):
    n = {'cover':3,'ground':0,'frame':2,'load':3}.get(key,key)
    parts = [poly([(62,358),(516,358),(665,312),(209,312)],'#546358'),poly([(105,343),(496,343),(603,306),(212,306)],'#adaf81'),rect(105,343,391,30,'#647067')]
    if n > 0: parts += [line(x,340,x,173,'#e5bb73',8) for x in range(120,501,52)]
    if n > 1: parts += [path('M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68',stroke='#e4b879',sw=8),line(117,172,497,172,'#f0c787',10)]
    if n > 2: parts += [path('M305 68L497 172V341M305 68L117 172V341',stroke='#ff7459',sw=6,dash='15 9'),path('M104 324L117 341L130 324M484 324L497 341L510 324',stroke='#ff7459',sw=5)]
    return plate('#23332d',grid('#c8b987'),*parts,text(50,416,'SCHEMATIC SECTION / GRAVITY LOAD PATH',size=16))


def room(key):
    n = {'cover':2,'morning':0,'work':1,'dinner':2}.get(key,key)
    sky = ['#d6c39e','#b4c9c8','#654d60','#333445'][n]
    floor = ['#ce9966','#bc8963','#aa725b','#7c5b57'][n]
    return plate('#3e3038',rect(55,36,605,342,'#946e65'),poly([(55,305),(660,305),(719,440),(0,440)],floor),rect(160,64,282,197,sky,'#eee0bb',4),line(301,64,301,261,'#eee0bb',4),circle(220+n*54,123+n*18,23,'#ffe3a4'),poly([(190,262),(384,262),(545+n*28,391),(263+n*43,391)],'#fcd787' if n<2 else '#c7896d'),ellipse(354,357,128,25,'#684c53'),rect(227,305,254,15,'#422d32',r=4),line(253,319,243,376,'#422d32',9),line(451,319,465,376,'#422d32',9),*(rect(x,275,21,31,'#b9b291',r=3) for x in ([280] if n==0 else [276,305] if n==1 else [276,330,382,433])),text(501,96,['08:00','13:00','19:00','22:00'][n],size=22))


SITES = [
    edition('the-36-m2-home','The 36 m² Home','A six-meter square puts every furniture decision on the walking route.',('#f4eddf','#263b48','#7a402f','#e1cfb8','#eaddc8','#263b48','sans'),'split','Draw the route first',plan,
    [('Empty shell','Start with the walls and door openings. The diagram is a 6 m by 6 m gross footprint, not a measured apartment.'),('Make room for work','A shallow desk against the wall leaves the central area free.'),('Pull up chairs','In dinner mode the table moves into the center; chairs need clearance when pulled back.'),('Trace the walk','Check the path from the entrance past the table to the kitchen. Draw the route with furniture in use.')],('Move in','Switch arrangements and compare where the middle of the room is used.','Floor plan'),[('Workday','Desk at the perimeter; the middle stays free.','work'),('Dinner','Central table, with seating on both long edges.','host'),('Clear route','Dashed path shows one possible walk from the door.','clear')], motion=True),
    edition('how-a-house-stands','How a House Stands','Raise a small timber frame, then follow the weight of its roof to the ground.',('#242e27','#faf0d8','#f4c27a','#384539','#23332d','#fff1cf','sans'),'feature','From roof to soil',house,
    [('Foundation','Foundations transfer load to the ground. Their design depends on soil and site conditions.'),('Walls and studs','The wall framing carries gravity loads where its top plates support the roof structure.'),('Roof framing','The roof sends its weight to bearing walls. Openings require framing that can span the gap.'),('Trace the force','The dashed lines follow a simplified gravity load path. Wind and earthquake loads require their own paths.')],('Read the cutaway','Choose which part of the build to inspect.','Construction view'),[('Ground','The footing spreads load to the soil.','ground'),('Timber frame','Follow the members supporting the roof.','frame'),('Gravity path','The roof reactions continue through the walls to the foundation.','load')],method='Concept diagram; no member sizing, connection specifications, or construction approval.', motion=True),
    edition('a-room-for-every-hour','A Room for Every Hour','A window and a movable table let one room change jobs through the day.',('#faf0e6','#3b2b35','#813f56','#e8c9bc','#3e3038','#ffeedc','serif'),'poster','The room follows the light',room,
    [('Morning studio','A low patch of light brings the work surface close to the window.'),('Afternoon desk','Strong light shifts across the floor. Move reflective work surfaces away from direct glare.'),('Dinner for four','Turn the worktable into the social center. Light faces and plates without flooding the whole room.'),('Late reset','Clear the tabletop and reduce lighting so that the room can begin again the next morning.')],('Change the hour','Compare the table setting and the direction of daylight.','Room arrangement'),[('08:00 / Studio','One work surface and a broad patch of soft light.','morning'),('13:00 / Desk','The patch moves; the table stays available for two tasks.','work'),('19:00 / Dinner','Warm evening colors and four places at the same table.','dinner')],method='Original color and shadow study; diagrams do not simulate real solar geometry.', motion=True),
]
