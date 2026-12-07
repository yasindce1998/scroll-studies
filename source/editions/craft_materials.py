from art import *
from model import dial, edition


def pottery(key):
    n = {'cover':2,'bowl':1,'vase':2,'fired':3}.get(key,key)
    walls = ['M264 292Q279 213 359 218Q454 218 481 292Z','M190 187Q211 307 309 324H416Q524 295 530 187Z','M298 99Q282 121 309 143Q303 178 263 224Q215 305 306 324H415Q503 310 451 223Q413 174 412 143Q438 119 419 99Z','M315 115Q301 134 324 153Q316 185 281 227Q240 296 316 313H405Q480 299 436 226Q401 183 400 153Q422 134 406 115Z']
    rim = [(360,239,69),(360,186,168),(359,100,61),(360,115,46)][n]
    return plate('#432a2b',ellipse(357,351,232,52,'#6f443f'),path(walls[n],['#ae7961','#c48b74','#ca876c','#b66850'][n],'#f3c5a0',3),ellipse(*rim,16,'#744438','#f2bb91',3),line(360,55,360,375,'#ffdfb7',1,'4 6'),text(32,401,['PREPARED CLAY','OPEN FORM','CLOSED FORM','FIRED FORM'][n],size=17))


def glass(key):
    n = {'cover':2,'gather':0,'reheat':1,'anneal':3}.get(key,key)
    lens=[(331,231,37,51),(350,229,74,64),(395,232,116,77),(416,233,128,75)][n]
    furnace=group(rect(20,53,244,341,'#4b3336',r=7),path('M41 314V171Q41 105 140 105Q242 105 242 171V314Z','#842f31'),path('M80 285V178Q80 136 142 136Q206 136 206 178V285Z','#dd683e'))
    return plate('#2c2633',furnace,line(71,231,lens[0],231,'#9b8182',10),ellipse(*lens,['#ffa756','#ffa85d','#e6ad85','#83b9b1'][n],'#f9e0be',3),ellipse(lens[0]+17,lens[1]-12,lens[2]*.57,lens[3]*.57,'none','#ffe0ad',3),text(675,390,['GATHER','REHEAT','SHAPE','ANNEAL'][n],size=21,align='end'))


def joint(key):
    left,right = {'cover':(-54,54),0:(-65,65),1:(-48,48),2:(-27,27),3:(0,0),'apart':(-65,65),'slide':(-27,27),'together':(0,0)}[key]
    a=group(path('M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z','#d69b63','#4f3730',3),*(line(103,y,309,y,'#915c3b',2) for y in range(133,322,21)),transform=f'translate({left} 0)')
    b=group(path('M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z','#a36a4c','#4f3730',3),*(line(426,y,616,y,'#714b3c',2) for y in range(133,322,21)),transform=f'translate({right} 0)')
    return plate('#ead6b7',grid('#7e513d',34),a,b,text(360,389,'TAILS + PINS / PLAN SECTION','#4f3730',19,'middle'))


SITES = [
    edition('centered','Centered','A clay vessel changes before, during, and after its time on the wheel.',('#fae9d7','#432a2b','#8f442f','#edd1b7','#432a2b','#fff0ce','serif'),'split','From spinning clay to a fired form',pottery,
            [('Prepare and center','An even mass that spins on the axis is easier to open evenly.'),('Open the center','A broad bowl opens the wall outward. Leave enough material at the base for trimming.'),('Pull and shape','A narrower vessel brings the shoulder back in. Keep the wall thickness consistent for drying.'),('Fire the dried piece','Clay shrinks in drying and firing. The amount depends on the body and firing schedule.')],('Compare the profiles','Switch between profiles, then estimate shrinkage using a simple calculator.','Vessel profile'),[('Open bowl','The walls slope outward toward a wide rim.','bowl'),('Narrow vase','The shoulder narrows to create a neck.','vase'),('Fired vase','The plate exaggerates the dimensional change for comparison.','fired')],lab=dict(kind='shrink',dials=[dial('Original width',5,40,1,20,' cm'),dial('Total shrinkage',0,20,1,12,'%')]),method='An illustrative calculation. Test the actual clay and schedule rather than assuming a fixed shrinkage rate.'),
    edition('the-shape-of-heat','The Shape of Heat','A glassblower manages heat so a soft form can change without collapsing.',('#302733','#fae7df','#febd96','#473740','#2c2633','#ffe8d5','serif'),'poster','A vessel between heat and time',glass,
            [('Gather glass','The hot glass is collected on the end of a blowpipe in a studio furnace.'),('Return to heat','Working time is short because the surface cools. Reheating restores workability.'),('Shape between reheats','Rotation, gravity, and pressure change the form. The shell stiffens as it cools.'),('Anneal slowly','After shaping, a controlled cooling schedule reduces internal stresses.')],('Compare the material','Inspect three states of the same object.','Glass state'),[('Gather','A compact, hot mass on the pipe.','gather'),('Reheated','The soft form spreads; rotation helps retain symmetry.','reheat'),('Annealed','The already shaped vessel cools under controlled conditions.','anneal')],method='Studio process overview; no operating temperatures or equipment settings.'),
    edition('the-joint-holds','The Joint Holds','Look down on the joint to see why a widening tail resists being pulled straight out.',('#ede1c9','#4f3730','#844a32','#ddc29d','#ead6b7','#4f3730','sans'),'feature','Two boards with complementary cuts',joint,
            [('Mark the tails','Wide heads and narrow necks define the tails. Mark reference faces so layout stays consistent.'),('Transfer the profile','The cut in the other board is complementary. The mating faces determine whether the pieces seat.'),('Bring the shoulders together','A dovetail assembles along one permitted direction. This plan view opens it sideways to expose its geometry.'),('Read the lock','The splayed shape resists separation across the joint after seating. A joint can still move in its assembly direction unless restrained.')],('Open the joint','Change the separation in the schematic plan view.','Joint view'),[('Exploded','Identify the taper and the two mating profiles.','apart'),('Close','The two silhouettes align as their shoulders approach.','slide'),('Seated','The profiles meet and the taper becomes visible as a dividing line.','together')]),
]
