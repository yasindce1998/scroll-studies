from art import *
from model import dial, edition


def landscape(x=0,y=0,scale=1,sky='#a8b7a7',hills='#456659',dark='#203c41',moon='#f1d197'):
    return group(rect(0,0,470,284,sky),circle(337,75,39,moon),poly([(0,212),(114,112),(205,195),(295,127),(470,201),(470,284),(0,284)],hills),
                 path('M0 227Q90 180 204 239Q330 260 470 205V284H0Z',dark),path('M150 255Q265 218 360 257',stroke=moon,sw=3),transform=f'translate({x} {y}) scale({scale})')


def darkroom(key):
    n = {'cover':3,'short':1,'long':2,'balanced':3}.get(key,key)
    tones = [('#34272d','#e6bfa4','#dda685','#564151'),('#eee2cb','#b59d88','#847673','#fff3d2'),('#6b5651','#4e3a42','#281f26','#be9378'),('#baaca0','#78696a','#382c36','#f1dbb2')]
    return plate('#451e28',rect(86,50,547,344,'#af6c65','#e0a18b',4,7),landscape(125,74,1,*tones[n]),text(360,383,['NEGATIVE','LIGHT PROOF','DARK PROOF','BALANCED PRINT'][n], '#25191d',18,'middle'))


def camera(key):
    n = {'cover':0,'wide':1,'slow':2,'gain':3}.get(key,key)
    plates=[landscape(125,56),landscape(125,56,1,'#d2cbb1','#849889','#244e4b','#fff4ce'),landscape(125,56,1,'#9fbdc2','#4c7272','#214148','#f3daad'),landscape(125,56,1,'#afad9f','#5f765d','#294c48','#f6dfbc')]
    effects=['',ellipse(360,288,43,19,'#1d3442'),group(*(line(183+i*34,285,219+i*34,285,'#d9cdb2',2) for i in range(7))),group(*(circle(135+(i*137)%445,62+(i*71)%264,1.6,'#fce4b5') for i in range(107)),opacity=.55)]
    return plate('#21333d',plates[n],effects[n],rect(80,361,560,46,'#344e54',r=4),text(360,390,['F/8  ·  1/125 S  ·  ISO 100','WIDE APERTURE  /  SHALLOW FOCUS','SLOW SHUTTER  /  MOTION TRAILS','HIGH GAIN  /  MORE VISIBLE NOISE'][n],size=17,align='middle'))


def edit(key):
    order = {'cover':(0,1,2),0:(0,0,0),1:(0,1,2),2:(1,0,2),3:(0,2,1),'surprise':(0,1,2),'anticipation':(1,0,2),'reveal':(0,2,1)}[key]
    def tile(kind):
        if kind==0: return group(rect(0,0,194,176,'#c9ac94'),circle(97,71,37,'#71504b'),path('M31 176Q45 106 97 112Q159 110 163 176Z','#553b4c'))
        if kind==1: return group(rect(0,0,194,176,'#685369'),rect(54,22,86,154,'#d29973'),circle(117,100,5,'#372937'))
        return group(rect(0,0,194,176,'#997583'),path('M42 124Q48 77 128 71L167 128Z','#f2c98f'),path('M58 110Q88 83 135 92',stroke='#674349',sw=3))
    return plate('#30253a',*(group(tile(k),text(97,211,['FACE','DOOR','HAND'][k],size=18,align='middle'),transform=f'translate({39+i*225} 112)') for i,k in enumerate(order)),
                 *(rect(42+i*33,y,17,8,'#9f8199',r=2) for y in (76,353) for i in range(20)))


SITES = [
    edition('under-the-red-light','Under the Red Light','One negative yields different prints as light and development change.',('#f4e2da','#3e242e','#933c4f','#e5bfba','#451e28','#ffe6d5','serif'),'feature','The image appears in stages',darkroom,
    [('Read the negative','The source reverses light and dark. In a conventional enlarger, dense parts pass less light to the paper.'),('Expose a test','Short exposure tends to print lighter when development is held constant.'),('Give it more light','A longer exposure makes more of the print dark. Compare shadow detail, not just the average tone.'),('Judge the proof','The final decision uses the finished print, with its brightest and darkest areas in balance.')],('Compare one negative','Three simulated print treatments share the exact same composition.','Print treatment'),[('Short exposure','The proof is light, with fewer deep shadows.','short'),('Long exposure','The proof is darker, with less separation in the shadows.','long'),('Balanced proof','The lights and darks remain distinct.','balanced')],method='Tone simulation, not a chemical processing recipe.'),
    edition('one-scene-three-settings','One Scene, Three Settings','A fixed landscape makes three very different camera controls easier to compare.',('#e4edec','#21333d','#755028','#cbdeda','#21333d','#fff0d7','sans'),'split','Aperture, time, and gain',camera,
    [('Set a baseline','Start at f/8, 1/125 second, ISO 100, using one illustrative scene.'),('Change the aperture','A larger opening admits more light and can reduce depth of field, depending on focal length and subject distance.'),('Change the shutter time','Longer exposure admits more light but also records more motion during the interval.'),('Change ISO','An ISO setting affects image brightness and noise handling. It does not cause more photons to reach the sensor.')],('Try an exposure','Compare the illustrated tradeoffs or adjust the three controls to calculate relative brightness.','Visual comparison'),[('Wide aperture','The foreground is drawn with weaker separation.','wide'),('Slow shutter','A moving element leaves longer marks.','slow'),('High ISO','The drawn texture emphasizes visible noise.','gain')],lab=dict(kind='exposure',dials=[dial('Aperture f-number',2,16,1,8),dial('Shutter denominator',25,500,25,125,'1/'),dial('ISO',100,1600,100,100)]),method='Relative exposure is idealized; the illustration is not a physically accurate lens or sensor model.'),
    edition('the-cut-changes-everything','The Cut Changes Everything','A face, a door, and a hand tell different stories depending on what comes first.',('#2c2236','#ffe9e3','#f7b4b3','#483347','#30253a','#fff0de','serif'),'poster','Three shots, three meanings',edit,
    [('Isolate the face','A held expression has no clear cause by itself.'),('Cut to the door','The door becomes a plausible answer to what the character is seeing.'),('Put the door first','Now the door is already established before the expression; the face becomes a reaction.'),('Delay the reveal','Move the hand earlier and save the door for the last shot. The meaning arrives after the gesture.')],('Change the sequence','Compare three arrangements side by side by switching the strip.','Cut order'),[('Surprise','Face → door → hand. The door answers the opening reaction.','surprise'),('Anticipation','Door → face → hand. The viewer knows the setting first.','anticipation'),('Delayed reveal','Face → hand → door. The setting arrives last.','reveal')]),
]
