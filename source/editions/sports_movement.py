from art import *
from model import edition


def stick(points, color, skin='#f5c38e'):
    hx, hy, sx, sy, hipx, hipy, handx, handy, footx, footy = points
    return group(circle(hx,hy,13,skin),path(f'M{sx} {sy}L{hipx} {hipy}L{footx} {footy}M{sx} {sy}L{handx} {handy}',stroke=color,sw=11),circle(handx,handy,5,skin),circle(footx,footy,5,skin))


def dive(key):
    n = {'cover':2,'takeoff':0,'tuck':2,'entry':3}.get(key,key)
    poses=[(147,171,142,190,137,229,174,144,111,286),(292,99,286,119,263,147,269,79,232,166),(428,173,410,181,397,207,446,209,442,227),(565,259,565,238,565,197,565,293,566,167)]
    return plate('#132c43',path('M128 231Q279 -24 475 126Q555 172 565 269',stroke='#97cddd',sw=2,dash='7 8'),rect(0,303,720,137,'#215578'),rect(0,286,181,12,'#c0e2db'),line(0,304,720,304,'#b7e2df',3),stick(poses[n],'#f49e76'),text(36,395,['TAKEOFF','RISE','TUCK','ENTRY'][n],size=22))


def dance(key):
    n = {'cover':2,'feet':1,'body':2,'end':3}.get(key,key)
    feet=[(210,321),(270,321),(288,246),(379,225),(459,284),(518,304),(430,361),(365,322)]
    poses=[(347,98,347,122,345,174,381,135,318,232),(335,101,337,123,343,174,265,157,400,232),(394,107,378,131,353,165,443,76,298,221),(370,91,368,113,368,168,432,135,377,225)]
    return plate('#372443',grid('#d7b1c5',42),*(group(ellipse(x,y-20,21,31,'#cf8595' if i//2<=n else '#633f5f'),text(x,y-14,i+1,'#fff1d7',15,'middle'),transform=f'rotate({i*11-22} {x} {y-20})') for i,(x,y) in enumerate(feet)),stick(poses[n],'#edd39b') if key!='feet' else '',text(42,67,['COUNTS 1–2','COUNTS 3–4','COUNTS 5–6','COUNTS 7–8'][n],size=19))


def serve(key):
    n = {'cover':2,'ahead':2,'behind':4,'finish':3}.get(key,key)
    poses=[(280,165,290,189,308,250,344,127,283,325),(280,155,278,183,297,252,242,126,290,325),(339,147,320,169,292,250,383,104,280,324),(352,171,331,189,302,251,220,220,309,323),(311,154,304,177,293,249,279,93,279,324)]
    bx,by=[(392,96),(367,55),(401,63),(546,140),(262,55)][n]
    return plate('#29453b',poly([(0,440),(720,440),(590,305),(125,305)],'#7f9b76'),line(65,378,660,378,'#efead5',3),line(362,378,362,437,'#efead5',2),stick(poses[n],'#edab84'),circle(bx,by,11,'#edf17e'),ellipse(poses[n][6]+10,poses[n][7]-22,16,26,'none','#f2ebbd',4),text(38,63,['TOSS','LOAD','CONTACT','FOLLOW THROUGH','CONTACT BEHIND'][n],size=19))


SITES=[
    edition('from-board-to-water','From Board to Water','A compact shape changes the way a diver rotates between takeoff and entry.',('#192e45','#f0f5f5','#a9dcde','#245170','#132c43','#fff2d7','sans'),'poster','Flight, shape, and entry',dive,
            [('Leave the board','The board and diver interact before takeoff. Once airborne the diver cannot push off again.'),('Rise','The center of mass follows a projectile path. Shape changes affect the rotation around it.'),('Pull into a tuck','A compact shape has less moment of inertia and rotates faster for the same angular momentum.'),('Open for entry','Extending increases moment of inertia and slows rotation. The sketch is a timing study.')],('Scrub the flight','Select three key poses for comparison.','Dive pose'),[('Takeoff','Contact ends as the diver leaves the board.','takeoff'),('Tuck','Limbs come closer to the center; rotation speeds up.','tuck'),('Entry','The extended pose lines up with the water.','entry')],method='Original biomechanics diagram, not training advice; no height, timing, or pool depth is represented.'),
    edition('count-of-eight','Count of Eight','Read the same dance phrase in its footprints and the shape of its upper body.',('#f5e8e5','#372443','#823f67','#e6cad9','#372443','#fff1dc','serif'),'feature','Eight counts across the floor',dance,
            [('Counts 1–2 / Set','Start with weight centered. The first step establishes the direction of the phrase.'),('Counts 3–4 / Travel','Shift the weight along a diagonal; each printed mark indicates the next contact.'),('Counts 5–6 / Turn','The body turns over the supporting foot as the free foot changes the line.'),('Counts 7–8 / Finish','Return the weight to a steady base, leaving the next direction open.')],('Change notation','Compare marks alone, an upper-body cue, and the closing pose.','Dance view'),[('Footprints','The floor pattern isolates order and direction.','feet'),('Full body','The upper-body cue shows the turn that footprints cannot show.','body'),('Closing pose','The final count returns the weight to a stable base.','end')]),
    edition('the-serve-slowed-down','The Serve, Slowed Down','Freeze the swing at its most revealing moment: contact.',('#ecedd9','#29453b','#8b432d','#d8e0bf','#29453b','#fff3d5','sans'),'split','Track the ball and the body',serve,
            [('Toss','The toss places the ball in the intended hitting area. Its position matters more than the drawn parabola.'),('Load','Legs and torso organize before the upward swing; the exact stance varies among players.'),('Contact','The racket meets the toss. Contact a little in front of the body is common on a first serve.'),('Follow-through','The arm and body continue after the ball has left. This motion is a result of the swing, not an extra hit.')],('Compare contact points','See how the pose changes as the illustrated contact point moves.','Serve view'),[('Contact ahead','The hitting arm reaches toward an in-front toss.','ahead'),('Contact behind','A ball behind the body changes the reach and posture.','behind'),('Follow-through','Freeze after the ball has already left the strings.','finish')],method='A 2D timing illustration; actual toss and contact vary with player, serve type, and camera angle.'),
]
