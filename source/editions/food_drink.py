from art import *
from model import edition


def dumpling(key):
    n = {'cover':3,'half':5,'fan':2,'purse':4}.get(key,key)
    bg, dough, edge = '#52252a','#f1d096','#94513f'
    wrap = ellipse(358,221,195,133,dough,edge,3)
    filling = group(*(circle(355+(i%4-1.5)*30,213+(i//4-1)*24,17,('#ba7755','#78865a','#a4473a')[i%3]) for i in range(12)))
    folded = path('M166 272Q190 92 357 98Q512 93 547 272Q455 358 359 340Q258 357 166 272Z',dough,edge,4)
    pleats = [path(f'M{x} {106+abs(360-x)*.4}Q{x-28} 170 {x+7} 224',stroke=edge,sw=4) for x in range(225,520,37)]
    round_purse = path('M172 291Q177 160 326 144L351 83L391 139Q540 159 552 292Q355 407 172 291Z',dough,edge,4)
    half_moon = group(path('M166 272Q190 92 357 98Q512 93 547 272Q355 306 166 272Z',dough,edge,4),
                      path('M174 266Q205 103 357 109Q499 103 539 266',stroke=edge,sw=3))
    return plate(bg,ellipse(360,235,313,179,'#773a39','#a65b47',4),text(50,54,['ROUND','FILLING','FAN PLEATS','STEAMED','PURSE','HALF MOON'][n],size=19),[wrap, group(wrap,filling),group(folded,*pleats),group(folded,*pleats,*(path(f'M{x} 80Q{x-19} 61 {x} 44',stroke='#f5c998',sw=3) for x in (316,360,404))),group(round_purse,*(line(366,147,x,271,edge,3) for x in (229,283,329,403,450,497))),half_moon][n])


def roast(key):
    n = {'cover':3,'light':2,'dark':3}.get(key,key)
    vals = [24,109,155,193,208,222]
    colors = ['#a6ae69','#d1ac70','#b88151','#80523e']
    beans = [group(ellipse(0,0,38,53,color,'#f3e4bf',2),path('M-4 -45Q23 -17 0 0T-4 44',stroke='#442a23',sw=5),transform=f'translate({172+i*127} 126) rotate({-27+i*17})',opacity=1 if i==n else .5) for i,color in enumerate(colors)]
    points = [(85+i*111,350-v*.52) for i,v in enumerate(vals[:n+3])]
    return plate('#33251f',*beans,line(85,352,655,352,'#c6aa89'),path('M'+'L'.join(f'{x} {y}' for x,y in points),stroke='#edab67',sw=5),*(circle(x,y,5,'#fae2ad') for x,y in points),text(84,389,'EARLY',size=15),text(660,389,'LATE',size=15,align='end'),text(360,424,'ILLUSTRATIVE ROAST PROGRESSION',size=16,align='middle'))


def cacao(key):
    n = {'cover':0,'nibs':1,'liquor':2,'bar':3}.get(key,key)
    caps = [path('M151 257Q258 90 549 134Q585 297 225 337Z','#d9974a','#fff1ac',3),
            group(*(poly([(x,y),(x+36,y-14),(x+54,y+14),(x+19,y+31)],('#9d4833','#c06145','#773825')[i%3],'#ecb97c',1) for i,(x,y) in enumerate((125+j*62,146+r*58+(j%2)*19) for r in range(3) for j in range(7)))),
            group(ellipse(356,255,200,93,'#9f5039','#f0b573',5),path('M198 252Q359 174 526 251Q394 335 269 275Q353 213 442 261',stroke='#d08358',sw=9)),
            group(*(rect(207+x*105,101+y*73,96,65,'#713729','#d28357',3,8) for x in range(3) for y in range(3)))]
    ribs = [path(f'M169 {247+i*10}Q320 {108+i*22} 539 143',stroke='#874222',sw=4) for i in range(5)] if n == 0 else []
    return plate('#3b2421',grid('#da9465',38),caps[n],*ribs,text(360,398,['FRESH CACAO','NIBS','GROUND CACAO','TEMPERED BAR'][n],size=24,align='middle'))


SITES = [
    edition('the-dumpling-fold','The Dumpling Fold','Follow the same dumpling from a flat wrapper to a sealed parcel.',('#fff0cf','#52252a','#9f3726','#edd0a4','#52252a','#fff0cf','serif'),'split','A wrapper becomes a pocket',dumpling,
    [('Roll the round','Start with a round wrapper. A slightly thinner edge makes the joined seam less bulky.'),('Leave a border','Place a small mound of filling in the middle. Keep the edge clean so it can seal.'),('Pleat one edge','Make overlapping folds in the front edge and press them to the back edge. Keep the back edge smooth for a fan shape.'),('Check the seam','Before cooking, check for gaps. Cook the filling fully; timing depends on its ingredients and the dumpling size.')],('Choose the fold','Compare edge shapes and where the folds gather.','Fold style'),[('Half moon','Fold the circle over and press the edges together.','half'),('Fan pleat','Pleats are placed along one edge while the opposite edge stays flat.','fan'),('Purse','Gather the rim up around the center instead of closing a crescent.','purse')],motion=True),
    edition('first-crack','First Crack','Color, sound, and aroma are clues to what is changing inside a roasting coffee bean.',('#f4e5cd','#33251f','#8d4626','#e2c49e','#33251f','#fff0d2','sans'),'feature','A roast profile in four cues',roast,
    [('Green coffee','Unroasted beans are pale and dense. Color is only one piece of the starting condition.'),('Yellowing','As water leaves the bean, its color and smell change. Roasters track the pace of these changes.'),('First crack','Pressure inside the bean helps produce audible pops. This is an event, not one universal temperature.'),('Decide where to stop','More time and heat change roast character. Cool the beans promptly at the chosen endpoint.')],('Compare endpoints','Inspect two stylized endings to the same profile.','Roast endpoint'),[('Lighter endpoint','Stops earlier, leaving the bean lighter and the developed roast flavors less dominant.','light'),('Darker endpoint','Continues longer, with a darker surface and more prominent roast character.','dark')],method='The curve shows relative progression only; it is not a roast recipe. Probe placement, batch size, and machine affect readings.',motion=True),
    edition('from-pod-to-bar','From Pod to Bar','The first chocolate decisions happen long before anyone pours a mold.',('#2f201e','#f9e4bd','#ffb974','#4b2c26','#3b2421','#ffe6ba','serif'),'poster','Four transformations of cacao',cacao,
    [('Open the pod','Fresh seeds arrive wrapped in pulp. Fermentation and drying change the character of the bean before roasting.'),('Roast and winnow','Crack the roasted beans and separate the shell. The nibs are the pieces used for grinding.'),('Grind and refine','Grinding releases cocoa butter. Further mixing and refining determine texture and flavor development.'),('Temper and mold','Controlled heating and cooling encourages stable cocoa-butter crystals, giving a well-tempered bar its shine and snap.')],('Inspect the material','Look at three stages before and after the material flows.','Chocolate stage'),[('Nibs','Solid kernel pieces after the shell is removed.','nibs'),('Ground cacao','Released fat allows ground cocoa particles to flow.','liquor'),('Set bar','Tempered chocolate solidifies in a mold.','bar')],motion=True),
]
