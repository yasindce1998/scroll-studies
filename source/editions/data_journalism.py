from art import *
from model import dial, edition

NYC = 'https://equitableexplorer.planning.nyc.gov/data/district'
RENT = [('Downtown Brooklyn', 2929, 40.5, 20.0), ('Bedford-Stuyvesant', 2108, 51.3, 29.2), ('Bushwick', 2249, 54.3, 29.2)]
RENT_BURDEN_BASES = [40101, 52894, 37163]
YEARS = ['2019','2020','2021','2022','2023','2024']
PRICES = [(1.535,1.481,1.788,4.250,2.507,4.146),(3.188,3.535,3.743,4.211,4.008,4.101),(1.363,1.538,1.532,1.873,2.024,1.912)]


def rent(key):
    code = {'cover':'map',0:'map',1:'rent',2:'burden',3:'severe'}.get(key,key)
    bg, ink, plum = '#392d42','#f4dec4','#bd9ac0'
    if code == 'map':
        polygons = [[(75,164),(227,108),(267,242),(207,335),(88,278)],[(227,108),(403,144),(482,243),(381,344),(207,335),(267,242)],[(403,144),(550,80),(660,178),(601,280),(482,243)]]
        return plate(bg,*(poly(points, color,ink,2) for points,color in zip(polygons,('#79556d','#925e7b','#aa6380'))),
                     text(148,220,'4302',size=22,align='middle'),text(348,241,'4303',size=22,align='middle'),text(543,179,'4304',size=22,align='middle'),text(40,397,'BROOKLYN / SCHEMATIC DISTRICTS',size=18))
    col, cap, name = {'rent':(1,3200,'MEDIAN GROSS RENT / $'), 'burden':(2,100,'RENT-BURDENED / %'), 'severe':(3,100,'SEVERELY RENT-BURDENED / %')}[code]
    bars=[]
    for i, row in enumerate(RENT):
        y=121+i*87
        value=row[col]
        label=f'${value:,}' if col==1 else f'{value:.1f}%'
        bars.extend([text(45,y,row[0],ink,19),rect(45,y+10,630,22,'#59445b'),rect(45,y+10,630*value/cap,22,plum),text(675,y,label,ink,20,'end')])
    return plate(bg,text(45,60,name,ink,20),*bars,text(45,407,f'SHARED SCALE: 0 TO {cap:,}'+(' DOLLARS' if col==1 else '%'),ink,15))


def heat(key):
    mode={'cover':'both',0:'blocks',1:'canopy',2:'temp',3:'both'}.get(key,key)
    def block(x, label, canopy, reading):
        warm = canopy == 'LOW'
        base = ('#b26e51' if warm else '#936d50') if mode in ('temp','both') else '#645b56'
        draw = [rect(x,88,303,220,base,'#f1d6ac',1),rect(x+132,89,42,218,'#3e3945')]
        for i in range(3):
            y=110+i*59
            draw.extend([rect(x+18,y,96,39,'#c09e79'),rect(x+193,y,88,39,'#b88c72')])
        if mode in ('canopy','both'):
            for i in range(2 if warm else 8):
                draw.append(circle(x+94+(i%2)*115,123+(i//2)*46,18+(i%3)*4,'#70915e','#e8d996',1))
        draw += [text(x+151,60,label,size=19,align='middle')]
        if mode in ('canopy','both'): draw += [text(x+151,338,'CANOPY: '+canopy,size=18,align='middle')]
        if mode in ('temp','both'): draw += [text(x+151,380,reading,size=26,align='middle')]
        return group(*draw)
    return plate('#342d35',block(41,'BROWNSVILLE','LOW','82 °F'),block(376,'EDENWALD','HIGH','79.8 °F'),text(360,420,'SCHEMATIC BLOCKS / OBSERVED AIR TEMPERATURE',size=14,align='middle') if mode in ('temp','both') else text(360,420,'SCHEMATIC BLOCKS / NOT MEASURED TREE POSITIONS',size=14,align='middle'))


def basket(key):
    n = {'cover':3,0:0,1:1,2:2,3:3,'eggs':0,'milk':1,'bread':2,'total':3}[key]
    bg, ink = '#283842','#fae7bd'
    values = PRICES[n] if n < 3 else tuple(map(sum,zip(*PRICES)))
    ticks = (0,1,2,3,4,5) if n<3 else (0,2,4,6,8,10,12)
    return group(chart([values],bg=bg,ink=ink,colors=[['#ec9975','#93d2bf','#ebc272','#ffad83'][n]],labels=YEARS,limits=(0,ticks[-1]),ticks=ticks),
                 text(114,43,['EGGS / $ PER DOZEN','MILK / $ PER GALLON','WHITE BREAD / $ PER LB','FIXED BASKET / $'][n],size=19),text(656,416,'DECEMBER OBSERVATIONS',size=14,align='end'))


SITES = [
    edition('the-rent-divide','The Rent Divide','In three Brooklyn districts, the place with the highest median rent did not have the highest share of rent-burdened households.',('#f5e8d9','#392d42','#863e63','#ebd1d9','#392d42','#faecd6','serif'),'split','The rent bill and the burden',rent,
            [('Locate the districts','Follow three NYC Public Use Microdata Areas: 4302, 4303, and 4304. The district map is schematic.'),('Compare rent in dollars','In the 2020–2024 American Community Survey sample, Downtown Brooklyn and Fort Greene had the highest median gross rent of the three, at $2,929.'),('Compare rent as a share of income','For units with a computable ratio, 54.3% in Bushwick spent at least 30% of household income on gross rent, versus 40.5% in Downtown Brooklyn and Fort Greene.'),('Zoom in on severe burden','At least 50% of income went to gross rent for 29.2% of eligible units in each of Bushwick and Bedford-Stuyvesant, and 20.0% in Downtown Brooklyn and Fort Greene.')],('Switch the measure','Use the same set of districts to see how the comparison changes when you count costs or burden.','Housing measure'),[('Median rent','Gross rent in monthly 2024 dollars; Downtown Brooklyn and Fort Greene ranks first among these three.','rent'),('Rent burden','Share paying at least 30% of income; Bushwick has the highest estimate of the three.','burden'),('Severe burden','Share paying at least 50%. Bushwick and Bedford-Stuyvesant have equal displayed estimates.','severe')],
            sources=[(f'NYC Planning: PUMA {n}, tables 3.03.T and 3.04.T',f'{NYC}/{n}/hsaq/tot') for n in (4302,4303,4304)],
            method='Source: NYC Planning’s Equitable Development Data Explorer, 2020–2024 ACS PUMS. Gross rent includes rent and applicable utilities. The burden percentages use estimated rent-paying units with a computable rent-to-income ratio: '
                   + ', '.join(f'{base:,} in {name}' for base, name in zip(RENT_BURDEN_BASES, ('Downtown Brooklyn and Fort Greene', 'Bedford-Stuyvesant', 'Bushwick')))
                   + '. These are survey estimates; no statistical-significance comparison is implied. The charts shorten Downtown Brooklyn and Fort Greene to Downtown Brooklyn.',
            table=dict(caption='Brooklyn gross rent and share of income spent on rent, 2020–2024',headings=['District','Monthly median','≥30%','≥50%'],rows=[[name,f'${rent:,}',f'{burden:.1f}%',f'{severe:.1f}%'] for name,rent,burden,severe in RENT])),
    edition('where-the-shade-ends','Where the Shade Ends','Two monitored New York City blocks show different tree cover and different average temperatures.',('#eee6d5','#342d35','#82503e','#ded6b8','#342d35','#fff0ce','sans'),'feature','Layer the land use and the heat',heat,
            [('Choose two blocks','NYC Health compared monitored sites in Brownsville, Brooklyn, and Edenwald in the Bronx.'),('Reveal canopy','The Brownsville site was classified as low canopy and the Edenwald site as high canopy. The drawings use symbols rather than measured tree positions.'),('Read the air','The source reports an 82°F average at the Brownsville site and 79.8°F at the Edenwald site.'),('Read both together','The two sites differ by about 2.2°F. Vegetation, buildings, and other factors differ too, so this comparison alone does not estimate how much cooling trees caused.')],('Toggle the layers','Show canopy, measured air temperature, or both for the same monitored blocks.','Visible layer'),[('Tree canopy','Brownsville: low. Edenwald: high. The city also classified grass and shrubs as low and high, respectively.','canopy'),('Air temperature','Brownsville: 82°F. Edenwald: 79.8°F.','temp'),('Both layers','The higher-canopy site was about 2.2°F cooler in the reported averages.','both')],
            sources=[('NYC Health: The urban heat island effect in NYC (2021)','https://a816-dohbesp.nyc.gov/IndicatorPublic/data-stories/urban-heat-island/')],method='Uses the two block averages and qualitative land-use categories reported by NYC Health. These are site readings, not neighborhood-wide temperatures or satellite surface temperatures.',
            table=dict(caption='Two monitored sites in the NYC Health example',headings=['Block','Canopy','Average air'],rows=[['Brownsville','Low','82°F'],['Edenwald','High','79.8°F']])),
    edition('the-price-of-a-basket','The Price of a Basket','A dozen eggs, a gallon of milk, and a pound of white bread tell three different price stories.',('#f6edda','#283842','#924a36','#e7d2b4','#283842','#fff2cf','poster'),'poster','A receipt across six Decembers',basket,
            [('Eggs swing','U.S. city average prices ranged from $1.481 in December 2020 to $4.250 in December 2022 in this six-point snapshot.'),('Milk climbs more gradually','A gallon of whole milk moved from $3.188 in December 2019 to $4.101 in December 2024.'),('Bread adds another line','White pan bread went from $1.363 to $1.912 per pound over the same two Decembers.'),('Add the basket','One unit of each totals $6.09 in December 2019 and $10.16 in December 2024 after rounding. Eggs accounted for the largest part of the increase.')],('Build a small basket','Inspect prices by item, then change the quantities to see how they affect the total change.','Receipt chart'),[('Eggs per dozen','One dozen large Grade A eggs; compare the December points on a shared item scale.','eggs'),('Milk per gallon','Fresh, whole, fortified milk; same December spacing and item scale.','milk'),('Bread per pound','White pan bread; same December spacing and item scale.','bread'),('One of each','The fixed basket sums one unit of each item and uses a larger dollar scale.','total')],
            lab=dict(kind='basket',dials=[dial('Eggs (dozens)',0,5,1,1),dial('Milk (gallons)',0,5,1,1),dial('Bread (pounds)',0,5,1,1)]),
            sources=[(f'BLS via FRED: {name}',f'https://fred.stlouisfed.org/series/{series}') for name,series in [('Eggs','APU0000708111'),('Milk','APU0000709112'),('White bread','APU0000702111')]],
            method='U.S. city averages in nominal, non-seasonally-adjusted dollars. Only December observations from 2019–2024 are shown; connecting lines do not describe intervening months. The fixed basket is not a CPI index and does not represent every shopper.',
            table=dict(caption='BLS December averages by selling unit',headings=['Year','Eggs','Milk','Bread'],rows=[[year,*[f'${line[i]:.3f}' for line in PRICES]] for i,year in enumerate(YEARS)])),
]
