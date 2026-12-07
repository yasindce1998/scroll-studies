from art import *
from model import edition


def beat(key):
    n = {'cover':3,'drums':1,'low':2,'all':3}.get(key,key)
    colors = ['#ff8368','#62d1b5','#f3c76b']
    marks = []
    for row,(label,active) in enumerate(zip(['DRUMS','BASS','MELODY'],[(0,3,4,7,8,11,12,15),(0,2,4,8,10,12),(1,3,5,7,9,11,13,15)])):
        y=130+row*85
        marks += [text(28,y+25,label,size=15)]
        marks += [rect(110+i*35,y,28,50,colors[row] if row<n and i in active else '#344154',r=4) for i in range(16)]
    return plate('#18202f',*marks,*(text(120+i*140,91,f'BEAT {i+1}',size=15) for i in range(4)),text(28,401,'ONE BAR OF AN EIGHT-BAR ARRANGEMENT',size=16))


def synth(key):
    n = {'cover':3,'open':0,'filter':2,'pluck':3}.get(key,key)
    ink, trace = '#cabffe','#e2fb8b'
    signal=['M70 220L103 161V274L154 161V274L205 161V274L256 161V274L307 161V274L358 161V274L409 161V274L460 161V274L511 161V274L562 161V274L613 161V274L647 207',
            'M70 220Q99 107 128 220T186 220T244 220T302 220T360 220T418 220T476 220T534 220T592 220T650 220',
            'M70 220Q99 136 128 220T186 220T244 220T302 220T360 220T418 220T476 220T534 220T592 220T650 220',
            'M70 220Q90 92 115 220T157 220T200 220T235 220T264 220Q300 206 338 220T408 220T470 220H653'][n]
    return plate('#252044',grid(ink,29),path(signal,stroke=trace,sw=5),*(group(rect(x,341,143,51,'#39325d',ink,1,4),text(x+71,372,label,ink,15,'middle')) for x,label in zip([39,205,371,537],['OSCILLATOR','FILTER','ENVELOPE','OUTPUT'])),text(42,76,['BRIGHT SAW','SIGNAL PATH','LOW-PASS','SHORT PLUCK'][n],trace,22))


def comp(key):
    n = {'cover':3,'a':1,'b':2,'comp':3}.get(key,key)
    marks=[]
    for i,(label,color) in enumerate(zip(['TAKE A','TAKE B','COMP'],['#ff927f','#8bdfcf','#f6cd82'])):
        y=122+i*96
        marks += [text(35,y+32,label,size=16),rect(144,y,531,54,'#47342f',r=4)]
        if i<n:
            marks += [line(150+j*5,y+27-((j*(13+i*4))%27),150+j*5,y+27+((j*(13+i*4))%27),color if i!=2 else ('#8bdfcf' if j<52 else '#ff927f'),2) for j in range(104)]
    return plate('#2f2325',*marks,line(412,87,412,378,'#fff5d7',2,'4 6'),text(410,72,'EDIT POINT',size=16,align='middle'))


SITES = [
    edition('eight-bars','Eight Bars','Build up an eight-bar loop and hear what each track contributes.',('#192134','#f0f2fd','#93e6cf','#27354c','#18202f','#fff2e1','sans'),'poster','Listen to the arrangement assemble',beat,
    [('Count the grid','This eight-bar loop runs at 120 beats per minute, with four beats per bar.'),('Set the pulse','A kick marks the foundation while the other percussion fills the spaces between beats.'),('Anchor the harmony','Bass changes the sense of weight without needing to play on every subdivision.'),('Leave room for a hook','The melody lands between bass hits. Compare the full mix with one track in isolation.')],('Mix the loop','Press Play to start synthesized audio. Mute or solo any track while it runs. The radio controls compare the illustrated layers.','Arrangement diagram'),[('Drums','Percussion grid only.','drums'),('Drums + bass','The bass adds a second rhythmic line.','low'),('All three','Melody completes the illustrated arrangement.','all')],audio=dict(kind='beat',voices=['Drums','Bass','Melody']),method='Original, locally synthesized audio; playback requires a button press and stops after eight bars.'),
    edition('inside-the-synth','Inside the Synth','Follow one signal through a simple subtractive synthesizer.',('#eef0fc','#2b244a','#5e448f','#dcd6ef','#252044','#fff1e0','sans'),'split','From oscillator to output',synth,
    [('Give it a source','An oscillator produces a periodic waveform. A sawtooth starts with strong upper harmonics.'),('Follow the signal','The signal travels from the oscillator through shaping stages before reaching the speaker.'),('Close the filter','A low-pass filter reduces higher frequencies. The pitch remains while the timbre changes.'),('Shorten the note','A shorter gain envelope turns the same notes into a pluck-like phrase.')],('Audition three settings','Select a setting, then press Play to hear the same notes transformed.','Synth setting'),[('Open saw','Bright and harmonically rich.','open'),('Low-pass','Upper harmonics are attenuated.','filter'),('Short pluck','The quieter filter remains; notes now fade faster.','pluck')],audio=dict(kind='synth',voices=[])),
    edition('take-three','Take Three','Two performances give an editor choices that a single perfect take never could.',('#f5e4d7','#392829','#833f42','#e8c9b8','#2f2325','#fff3d6','serif'),'feature','A phrase, two takes, one comp',comp,
    [('Mark the phrase','Set the start, end, and a safe edit point. Reusing the same timing helps the takes line up.'),('Hear take A','Take A rises farther in its opening and finishes closer to the target ending.'),('Hear take B','Take B has a steadier opening and a lower landing.'),('Build the comp','Combine the first half of B with the second half of A. In a real vocal edit, listen for breath, room tone, and clicks at the transition.')],('Audition the edit','Select one of the voice-like synthesized takes and press Play.','Session playback'),[('Take A','Higher opening; the end comes from this take in the comp.','a'),('Take B','Steadier opening with a lower finish.','b'),('Final comp','First three notes from B, last three from A.','comp')],audio=dict(kind='comp',voices=[]),method='A synthesized teaching example, with no microphone input and no recording attributed to a vocalist.'),
]
