from art import *
from model import edition


def forest(key):
    n, dry = {'cover':(3,False),0:(0,False),1:(1,False),2:(2,False),3:(3,False),'near':(3,False),'dry':(2,True),'early':(1,False)}[key]
    greens=['#685742','#91874d','#789356','#4d7856']
    parts=[circle(561,92,42,'#edc485'),path('M0 284L152 154L237 239L350 137L484 224L608 175L720 272V440H0Z','#95957b'),path('M0 305Q164 247 293 305T720 286V440H0Z',greens[n])]
    for i in range(16):
        x=32+i*43
        y=319+(i*17)%63
        height=13+(i*27)%55 + n*21
        if n==0 or (dry and i%3) or (n==1 and i%2):
            parts.append(path(f'M{x} {y}L{x+2} {y-height//2}L{x-13} {y-height//3}',stroke='#42332d',sw=5))
        else:
            parts.append(poly([(x-19-n*3,y-9),(x,y-height),(x+19+n*3,y-9)],'#2d5a46' if i%2 else '#365742'))
    return plate('#c5c1a4',*parts,text(35,412,'DRY RECOVERY' if dry else ['AFTER FIRE','EARLY COVER','YOUNG TREES','MIXED CANOPY'][n],size=17))


def reef(key):
    n = {'cover':1,'day':1,'dusk':2,'night':3}.get(key,key)
    bgs=['#386e80','#288092','#3b5576','#202f57']
    rocks=path('M0 344Q65 253 142 329Q238 280 326 357Q442 273 560 349Q632 308 720 304V440H0Z','#324157')
    corals=[]
    for i in range(8):
        x=52+i*88
        y=365-(i%3)*13
        corals.append(path(f'M{x} {y}q-6 -57 5 -99m-7 52q-30 -5 -37 -34m40 25q31 -13 40 -32m-34 5q-10 -21 -3 -40',stroke=['#e69a86','#d5bb91','#b87e97'][i%3],sw=9,))
    fish=[group(ellipse(0,0,24,11,'#e4ce81' if n<2 else '#eee0ae'),poly([(-15,0),(-34,-13),(-34,12)],'#ac816d'),circle(13,-2,2,'#263f57'),transform=f'translate({126+i*107} {112+(i*37+n*19)%121})') for i in range(5 if n==1 else 3 if n<3 else 1)]
    return plate(bgs[n],path('M0 46Q93 15 180 45T360 45T540 45T720 45',stroke='#92d1c2',sw=3),rocks,*corals,*fish,text(34,410,['DAWN','MIDDAY','DUSK','NIGHT'][n],size=18))


def pond(key):
    n = {'cover':2,'spring':0,'summer':1,'winter':3}.get(key,key)
    sky=['#c5d7ba','#e0d3a4','#dfb381','#b3c7d2'][n]
    water=['#69998e','#608d83','#866e70','#829bad'][n]
    height=[130,76,104,95][n]
    return plate(sky,ellipse(359,272,309,119,'#5a7462'),ellipse(358,286,279,height*.7,water),
                 *(path(f'M{x} 332q-17 -30 -24 -64m24 64q9 -43 27 -73',stroke='#496751',sw=5) for x in (74,126,600,644)),
                 *(line(248+i*56,283+(i%2)*32,283+i*57,283+(i%2)*32,'#d7d9b5',2) for i in range(5)),
                 rect(41,81,135,50,'#324840',r=4),text(109,114,['SPRING','SUMMER','AUTUMN','WINTER'][n],size=18,align='middle'))


SITES = [
    edition('after-the-fire','After the Fire','Recovery begins with what survived the fire and what can return afterward.',('#efead4','#293e35','#83452f','#dcdbc1','#293e35','#f9f0cb','serif'),'split','A forest returns unevenly',forest,
            [('After the burn','Some animals escape and some plants resprout. Burn severity varies across a single fire perimeter.'),('Early cover','Fast-growing plants and resprouts can cover exposed ground. Many dead trees remain standing or become downed wood.'),('Trees take root','Seed supply and favorable weather affect which trees establish. Drought or another fire can interrupt recovery.'),('A different canopy','As survivors and seedlings grow, some patches close while others stay open. A repeated disturbance can produce a different ecosystem.')],('Compare recovery paths','Choose a hypothetical site condition to compare landscapes.','Recovery scenario'),[('Nearby seed source','A favorable site with young trees and a varied canopy.','near'),('Drier conditions','Fewer trees establish; some patches stay open much longer.','dry'),('Early regrowth','Ground cover is returning but the tree canopy is still sparse.','early')],sources=[('US Forest Service: Fire Effects Information System','https://www.fs.usda.gov/database/feis/')],method='Conceptual succession sequence; no timescale or species response is assumed to be universal.'),
    edition('one-day-on-the-reef','One Day on the Reef','Light changes which reef animals are out in the open and which ones are feeding.',('#102d48','#e9f5ee','#9be0ca','#1b4860','#202f57','#fff4d5','serif'),'poster','A reef between dawn and dark',reef,
            [('Dawn feeding','The first light changes visibility for predators and prey. Different species emerge on different schedules.'),('Day shift','Many fish forage in daylight. The algae living with many reef-building corals use light for photosynthesis.'),('Changeover','Around dusk, some daytime fish move toward shelter and night-active species begin to emerge.'),('Night feeding','Many corals extend feeding tentacles in darkness; some fishes and invertebrates become more active.')],('Change the light','Compare stylized states of the same reef.','Time at the reef'),[('Day','More illustrated fish in the visible water column.','day'),('Dusk','Changing light and distance make visual cues less distinct.','dusk'),('Night','Much of the action is close to the reef surface.','night')],sources=[('NOAA: Corals tutorial','https://oceanservice.noaa.gov/education/tutorial_corals/')],method='An original reef illustration; silhouettes represent movement, not a census of individuals or species.'),
    edition('a-year-at-the-pond','A Year at the Pond','The edge of a seasonal pond moves as water comes in and goes out.',('#eef0e1','#334840','#764b3e','#d5decb','#334840','#ffebcf','sans'),'feature','Four visits to one shoreline',pond,
            [('Spring high water','Rain and snowmelt can refill shallow basins. In many temperate ponds, this is a breeding window for amphibians.'),('Summer drawdown','Evaporation and plant water use can lower the surface. A hot dry spell may shrink the pond further.'),('Autumn refill','Cooler weather can slow evaporation. If rainfall returns, shallow areas may fill again.'),('Winter surface','Cold ponds may freeze at the top while water remains below. Shallow temporary pools can behave differently.')],('Compare the shoreline','Switch between three seasons in a hypothetical temperate pond.','Pond season'),[('Spring','High water reaches the vegetation at the rim.','spring'),('Summer','A wider band of exposed shoreline appears.','summer'),('Winter','Cooler colors mark the cold season; water level depends on the year.','winter')],method='Schematic seasonal profiles, not observations from a real pond.'),
]
