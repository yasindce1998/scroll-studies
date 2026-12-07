from art import *
from model import dial, edition


def subway(key):
    n = {'cover':2,'normal':2,'closed':3}.get(key,key)
    stations=[(106,221),(230,221),(358,221),(489,221),(615,221),(230,319),(489,319)]
    c = '#fd9475' if n!=3 else '#6a665f'
    return plate('#243941',grid('#8ca1a2',32),path('M106 221H615',stroke=c,sw=15),
                 path('M230 145V317H489V145',stroke='#90d0b4' if n>0 else '#506269',sw=13),
                 *(circle(x,y,12,'#f8eaca','#263942',3) for x,y in stations),
                 path('M344 207L372 235M344 235L372 207',stroke='#ff6f62',sw=7) if n==3 else '',
                 path('M106 221H230V319H489V221H615',stroke='#fff6cf',sw=3,dash='5 7') if n==3 else '',
                 text(104,187,'WEST',size=17),text(615,187,'EAST',size=17,align='end'),text(360,401,['MAIN TUNNEL','SECOND LINE','NORMAL SERVICE','DETOUR AT CENTRAL'][n],size=19,align='middle'))


def water(key):
    n = {'cover':3,'paved':2,'planted':4}.get(key,key)
    return plate('#273842',rect(0,260,720,180,'#627767'),rect(98,130,166,129,'#b4a18a'),poly([(76,139),(182,68),(283,139)],'#b36d5c'),
                 rect(302,237,323,24,'#727d7c' if n!=4 else '#5c8d5e'),path('M627 262Q649 225 720 222V440H627Z','#4e8195'),
                 path('M258 152V233H405V319H648' if n<4 else 'M258 152V233H405V278H524',stroke='#b4e6e1',sw=6 if n!=0 else 2,dash='10 6'),
                 *(line(310+i*40,82,294+i*40,119,'#a7ced3',3) for i in range(8)),
                 *(circle(422+i*20,251-(i%2)*17,15,'#9aca87') for i in range(5)) if n==4 else (),
                 text(41,402,['RAINFALL','ROOFTOP ROUTE','STORM DRAIN','OUTFALL','PLANTED STORAGE'][n],size=18))


def bridge(key):
    n = {'cover':3,'piers':0,'truss':2,'load':3}.get(key,key)
    parts=[path('M0 327H720V440H0Z','#34636a'),rect(92,241,50,122,'#898479'),rect(581,241,50,122,'#898479')]
    if n>=1: parts += [line(111,243,605,243,'#f0d4a6',13)]
    if n>=2: parts += [path('M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245',stroke='#d49161',sw=7)]
    if n>=3: parts += [path('M313 52V111M298 98L313 111L328 98',stroke='#fff2a6',sw=5),text(313,39,'LOAD',size=17,align='middle'),path('M118 298V253M605 298V253',stroke='#fff2a6',sw=5,dash='5 4')]
    return plate('#233b47',grid('#8da9aa',33),*parts,text(40,410,['SUPPORTS','DECK','TRUSS','LOAD + REACTIONS'][n],size=18))


SITES=[
    edition('below-the-platform','Below the Platform','A second line gives riders a route around a closed section.',('#1f2f38','#f7f0d9','#a8e0c7','#314855','#243941','#fff2c9','sans'),'poster','A network one connection at a time',subway,
            [('Draw one line','With only one line, a closure in the middle separates the two ends.'),('Add a crossing route','A second line gives the system a parallel path.'),('Mark the transfers','Two shared stations connect the routes. On a normal day the direct line is simpler.'),('Close the center','The direct connection through Central is unavailable. Transfer onto the other line and back after the closure.')],('Compare two trips','Switch between normal service and a Central detour.','Service state'),[('Normal service','West to East follows the direct orange line.','normal'),('Central closed','Follow the dashed detour between the two transfer stations.','closed')],method='Fictional subway diagram. Lines are schematic, with no geographic distance or travel-time inference.'),
    edition('where-the-rain-goes','Where the Rain Goes','Follow a storm from the roof to the drain, then compare a block that gives some water somewhere to stay.',('#e1ebe5','#273842','#7e472f','#cadfd4','#273842','#fff0d0','serif'),'split','One storm across a city block',water,
            [('Rain meets the roof','Rainfall reaches every surface but does not leave each one at the same rate.'),('Follow the downspout','Roof runoff collects in a gutter and flows through a downspout or other outlet.'),('Enter a storm drain','Piped stormwater can leave the block quickly. A planted area can slow or temporarily store runoff.'),('Reach the outfall','In a separated storm sewer, a downstream outfall may discharge into a waterbody. Combined sewer systems work differently.')],('Compare surfaces','Switch block diagrams and adjust paving and storm depth in the calculator.','Block treatment'),[('More paving','An impervious route quickly carries water toward the drain.','paved'),('More planting','A planted strip intercepts some runoff before it reaches a pipe.','planted')],lab=dict(kind='runoff',dials=[dial('Paved share',0,100,5,70,'%'),dial('Storm depth',0,80,5,25,' mm')]),method='Simplified event volume, not a drainage design or flood forecast. No soil saturation, pipe capacity, or timing is simulated.'),
    edition('across-the-span','Across the Span','Build an illustrated span, then move a point load and compare the two support reactions.',('#e8ebdf','#233b47','#81462e','#ccdad4','#233b47','#fff0cf','sans'),'feature','Follow a bridge from support to load',bridge,
            [('Place the supports','The supports give the bridge places to transfer weight to its foundation.'),('Add the deck','The deck carries the traffic surface. Its load needs a path into the supporting structure.'),('Show the truss','Connected triangles allow loads to travel through members in tension or compression.'),('Move a load','A point load nearer one end produces a larger vertical reaction at that end in a simple static model.')],('Slide the load','Inspect the assembly, then use the static reaction calculator.','Assembly view'),[('Supports','Two supports at the span ends.','piers'),('Truss','Triangular members connect the deck to the supports.','truss'),('Loaded span','The arrows distinguish an applied load and support reactions.','load')],lab=dict(kind='beam',dials=[dial('Load position',0,100,5,35,'%'),dial('Point load',10,100,5,40,' kN')]),method='Conceptual two-support reaction model, independent of the stylized truss. No individual member forces, sizing, or design approval.'),
]
