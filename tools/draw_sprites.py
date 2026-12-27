"""Rebuild the embedded pixel sprites with Python 3 and Pillow. No runtime dependency."""
from PIL import Image,ImageDraw
from pathlib import Path
import io, json, base64

ROOT = Path(__file__).resolve().parents[1]
images = {}

def save(key):
    buf = io.BytesIO()
    im.save(buf, 'PNG', optimize=True)
    images[key+'.png'] = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()

ink='#382951'; cream='#fff6df'; wood='#ae6260'; peach='#ffa762'; white='#fffdf5'
def canvas(w,h,c):
 global im,d
 im=Image.new('RGBA',(w,h),c); d=ImageDraw.Draw(im)
def r(x,y,w,h,c,b=None,a=0,t=1):d.rounded_rectangle((x,y,x+w-1,y+h-1),a,c,b,t)
def e(x,y,w,h,c,b=None,t=1):d.ellipse((x,y,x+w-1,y+h-1),c,b,t)
def p(coords,c):d.polygon(coords,c)
def star(x,y,c):r(x-2,y,5,1,c);r(x,y-2,1,5,c)
canvas(144,135,'#ffe2c0')
for x in range(0,144,9):
 r(x,0,3,94,'#ffdab8')
 for y in range(6,90,15): star(x+5,y+x%2*6,'#ffedc6')
r(0,88,144,47,'#df906e');r(0,88,144,5,wood);r(0,89,144,2,'#ffc186')
for y in range(94,135,9):
 r(0,y,144,1,'#ba7064');r(0,y+1,144,1,'#fcae7b')
 for x in range(y%4*13,144,52):r(x,y,1,9,'#ba7064');r(x+6,y+4,12,1,'#ef9c73')
# window
r(35,8,74,66,wood,ink,6);r(37,10,70,61,cream,None,5);r(40,13,64,55,'#82cce4',wood,3)
for y,c in [(26,'#99daeb'),(37,'#b3e6e9'),(48,'#dcf2df')]:r(41,y,62,67-y,c)
e(82,18,14,14,'#fff29a');
for x,y in [(43,28),(78,39),(56,20)]:
 for j in range(3):e(x+j*6,y-(j==1)*3,10,7,white)
for x,y in [(41,45),(53,51),(77,52),(90,44)]:e(x,y,13,19,'#79b695');r(x+5,y+8,2,14,'#508c81')
r(41,59,62,8,'#99ce87');r(70,12,4,56,cream);r(40,42,64,3,cream);r(30,68,84,6,'#ffb780',ink,2);r(32,69,80,2,cream)
for flip in [False,True]:
 def curtain(z,c):p([(143-x if flip else x,y) for x,y in z],c)
 curtain([(29,7),(55,7),(52,26),(44,42),(39,48),(44,64),(27,64),(30,48)],ink)
 curtain([(30,8),(54,8),(51,26),(43,42),(38,48),(42,63),(28,63),(31,48)],'#9b7ece')
 for x in [32,41,49]:curtain([(x,9),(x+3,9),(35,47),(33,47)],'#d7b8fa')
 r(29 if not flip else 103,46,12,4,'#ffdd76',wood,1)
r(25,5,94,3,'#96525a',ink);e(23,4,5,5,peach,ink);e(116,4,5,5,peach,ink)
# books and plant
r(111,62,39,34,'#945462',ink,2);r(109,60,38,5,peach,ink,1);r(114,68,28,23,'#603f52')
for x,h,c in [(115,17,'#80c1be'),(121,21,'#f99278'),(127,14,'#f8cc69'),(133,18,'#bca2d5')]:r(x,91-h,5,h,c);r(x,94-h,5,1,cream)
for x,y in [(112,40),(121,32),(130,38),(116,44),(127,42)]:e(x,y,10,13,'#70ad72','#426860');r(x+4,y+3,2,5,'#b7d879')
r(118,49,16,11,'#ed8463',ink,3);r(116,48,20,4,'#ffbd83',ink,1)
r(5,17,18,22,wood,ink,1);r(7,19,14,18,cream);e(10,23,8,8,'#ffa363');r(13,31,2,5,'#659475')
r(-6,76,39,23,'#df777d',ink,5);r(-5,65,32,21,'#ffa895',ink,5);r(1,69,19,14,'#fff0bd',wood,4);r(-6,82,38,8,'#ffc08f',ink,3);r(23,78,12,21,'#f99387',ink,4)
for w,h,c in [(108,30,'#b06560'),(108,28,'#fff0bf'),(100,24,'#a388e2'),(96,22,'#fff0bf'),(88,19,'#e4c9ff'),(56,10,'#bc91d8')]:e(72-w//2,110-h//2,w,h,c)
for x,y in [(56,108),(52,111),(56,114),(91,111),(87,108),(87,114)]:
    r(x,y,2,2,cream)
save('room')
# A second scene with its own sky, crescent and warm lights.
for y in range(13,59):
    for x in range(41,103):
        if im.getpixel((x,y))[:3] in [(130,204,228),(153,218,235),(179,230,233),(220,242,223),(255,253,245),(255,242,154)]:
            d.point((x,y),['#535097','#7367b4','#8d77c4','#b394df'][min(3,(y-13)//12)])
e(79,19,15,15,'#fff5ac');e(84,17,13,13,'#535097')
for x,y in [(55,19),(63,29),(50,36),(95,38),(78,49),(61,47),(76,16)]:star(x,y,'#fff4c4')
im=Image.blend(im,Image.new('RGBA',im.size,'#332375'),.30);d=ImageDraw.Draw(im)
for x,y in [(13,8),(26,12),(39,14),(53,12),(68,8),(81,13),(95,16),(110,14),(125,10)]:
    e(x-2,y-2,5,5,'#efb47c');star(x,y,'#fff7b4')
save('night')

# Each species has a shared anchor for hats, neckwear and ground contact.
fur={'cat':'#ffac66','dog':'#edb178','fox':'#f88349','duck':'#ffda62',
     'bunny':'#fff3ee','hamster':'#ffc58a','panda':'#fffaf0','snow_leopard':'#d0d6ed'}
pink='#fa8e9d'; dark='#56436c'; milk='#fff5df'; gold='#ffce4d'
def animal(kind,sleep):
    canvas(80,86,None)
    c=fur[kind];shade={'dog':'#ab624e','fox':'#a54e3b','cat':'#de713e','snow_leopard':'#8282a8'}.get(kind,dark)
    y=34 if sleep else 21
    # tail and seated or curled body
    if kind in ['cat','snow_leopard','dog']:
        for col,w in [(ink,12),(c,8)]:
            d.line([(52,71),(69,68),(73,61),(72,55)],col,w,'curve');e(72-w//2,55-w//2,w,w,col)
        r(69,58,7,3,shade);r(66,65,6,3,shade)
    if kind=='fox':
        e(52,43,27,32,c,ink,2);p([(55,52),(76,37),(78,56)],ink);p([(59,52),(74,41),(76,54)],milk)
    r(15,45 if not sleep else 53,50,34 if not sleep else 26,c,ink,15,2)
    e(25,53,30,24,milk)
    for x in (17,46): r(x,71,17,10,'#ff9850' if kind=='duck' else milk,ink,5,2)
    if kind=='panda':r(17,54,46,13,dark,None,5)
    if kind=='duck':
        p([(32,y+3),(29,y-8),(39,y-5),(44,y-10),(45,y+4)],ink)
        p([(34,y+3),(32,y-5),(40,y-2),(42,y-5),(43,y+4)],c)
    for flip in [0,1]:
        def ear(points,col): p([(79-x if flip else x,y+v) for x,v in points],col)
        if kind in ['cat','fox']:
            top=-16 if kind=='fox' else -11
            ear([(9,17),(11,top),(15,top),(34,4)],ink)
            ear([(11,14),(13,top+3),(15,top+3),(31,5)],c)
            ear([(15,9),(16,top+6),(25,4)],pink)
        if kind in ['hamster','snow_leopard','panda']:
            x=51 if flip else 9
            e(x,y-7,20,21,dark if kind=='panda' else c,ink,2);e(x+4,y-3,12,13,pink if kind!='panda' else ink)
        if kind=='bunny':
            x=46 if flip else 18
            r(x,y-21,16,32,c,ink,8,2);r(x+5,y-16,6,20,'#ffadbb',None,3)
    r(9,y,62,41,c,ink,17,2)
    if kind in ['cat','fox']:
        for x in [12,55]:r(x,y+1,13,9,c);p([(x+4,y+6),(x+5,y-3),(x+10,y+4)],pink)
        for x in [32,38,44]:r(x,y+2,4,5+(x==38)*3,shade,None,2)
    if kind=='dog':
        for x in [3,61]:r(x,y+1,16,28,shade,ink,8,2)
        e(43,y+7,17,20,shade)
    if kind=='snow_leopard':
        for x,v in [(30,5),(37,9),(44,4),(17,10),(58,10),(13,22),(62,22)]:e(x,y+v,5,4,shade)
    if kind=='panda':
        for x in [16,45]:e(x,y+9,19,22,dark)
    if kind in ['fox','hamster']:
        for x in [12,42]:e(x,y+21,26,15,milk)
    if kind!='duck':r(21,y+22,38,17,milk,None,8)
    for x in [23,50]:
        if sleep:
            d.arc((x-2,y+13,x+9,y+22),0,180,ink if kind!='panda' else white,2)
        else:
            r(x,y+13,7,10,ink,None,3);r(x+1,y+14,3,3,white);r(x+4,y+20,2,2,'#ad83be')
        e(x-2,y+24,10,4,pink)
    if kind=='duck':
        r(29,y+21,22,11,'#ff993a',ink,5,2);r(31,y+26,18,1,'#c96739')
    else:
        for x in [34,39]:d.arc((x,y+24,x+6,y+30),0,180,ink,2)
        p([(36,y+22),(43,y+22),(40,y+26)],ink)
        if kind=='hamster':r(38,y+30,5,4,white,ink)
    if not sleep:
        for x in [18,51]:r(x,59,11,13,dark if kind=='panda' else c,ink,5,2)
        r(28,61,24,4,'#56bdab',ink,2);e(36,62,9,9,gold,ink);r(39,67,3,1,ink)
    key='pet' + ('' if kind=='cat' and not sleep else '_'+kind) + ('_sleep' if sleep else '')
    save(key)
    if not sleep:
        for x in [23,50]:
            r(x,y+13,7,10,ink,None,3);r(x+1,y+14,3,3,white)
            e(x+1,y+20,5,5,'#63c8ec');r(x+2,y+21,2,2,white)
        save(key+'_sad')
for kind in fur:
    for asleep in [False,True]:animal(kind,asleep)
canvas(44,52,None)
e(4,2,36,48,cream,ink,2)
for x,y in [(12,15),(26,20),(9,30),(21,38)]:e(x,y,8,7,'#e5a4bc')
star(16,10,white);save('egg')
# Props and supplies
for lvl in (1,2,3):
    col=['','#ef9678','#68cfc4','#b28ae8'][lvl]
    canvas(32,22,None)
    r(2,7,28,14,col,ink,5,2);e(2,3,28,10,cream,ink,2);e(6,6,20,5,'#ab614d')
    for x in range(lvl):star(16+x*6-(lvl-1)*3,16,gold)
    save('room/bowl_'+str(lvl))
    canvas(44,29,None)
    r(1,5,42,23,col,ink,6,2);r(5,9,34,15,cream,ink,5);r(8,6,14,10,white,ink,4);r(21,10,18,13,col,ink,3)
    for x in range(lvl):star(24+5*x,16,gold)
    r(2,20,40,6,col,ink,2);save('room/bed_'+str(lvl))
    canvas(34,38,None)
    r(1,31,32,6,col,ink,2);r(8,10,8,22,cream,ink,2)
    for y in range(12,31,4):r(10,y,4,2,peach)
    r(3,5,25,7,col,ink,3,2);r(23,11,2,10,ink);e(19,17,10,10,pink,ink,2)
    if lvl>1:e(14,25,10,9,gold,ink)
    if lvl>2:e(23,25,10,9,col,ink)
    save('room/zone_'+str(lvl))
    if lvl<3:
        canvas(36,52,None);r(15,18,7,27,wood,ink,2);r(8,39,21,12,col,ink,3,2)
        for x,y in [(1,11),(14,9),(8,1)]:e(x,y,21,22,'#6ace95',ink,2)
        e(6,9,24,19,'#6ace95');e(10,5,11,6,'#a3e77e')
        for x,y in [(6,16),(16,8),(20,19),(11,24)][:2*lvl]:e(x,y,8,8,gold,ink);r(x+3,y+2,2,4,cream)
        save('room/tree_'+str(lvl))
for kind in ['apple','yarn','potion','cake','fish','coin','bow','hat','scarf','crown','ring','heart','wash','moon','bomb','gem']:
    canvas(28,28,None)
    if kind=='apple':
        r(2,6,24,21,'#ff5960',ink,9,2);r(12,2,3,10,ink);e(14,0,12,8,'#83cf71',ink,2);e(6,11,4,6,white)
    if kind=='yarn':
        e(1,2,23,23,'#ef82ad',ink,2)
        for x in (3,7,11):d.line((x,9,x+10,19),'#aa436d',2)
        for x in (10,14):d.line((x,11,x+6,5),'#ffd9df',2)
        d.line([(15,23),(19,26),(26,26),(26,21)],ink,2)
    if kind=='potion':
        e(3,7,22,20,'#e8ffff',ink,2);r(9,1,10,9,peach,ink,2,2);e(6,12,16,12,pink);star(12,17,white)
    if kind=='cake':
        r(2,10,24,15,cream,ink,3,2);r(4,17,20,3,pink);e(3,6,22,9,'#ffaac4',ink);e(11,1,8,8,'#ed4b4f',ink)
    if kind=='fish':
        p([(0,5),(12,14),(0,23)],ink);e(5,5,23,18,'#76c9ec',ink,2);e(19,10,4,5,ink);r(10,16,7,2,white)
    if kind in ['coin','ring']:
        e(2,2,24,24,gold,ink,2);e(6,6,16,16,'#ffc030' if kind=='coin' else (0,0,0,0),'#d57c38',2);r(12,9,4,10,cream) if kind=='coin' else e(9,0,10,9,'#56cee3',ink,2)
    if kind=='bow':
        for x in [1,14]:r(x,5,13,18,'#f3638b',ink,4,2);r(x+3,8,6,2,'#ffd1dc')
        r(9,9,10,10,'#ffa2bf',ink,3,2)
    if kind=='hat':r(5,2,18,21,dark,ink,3,2);r(7,14,14,6,pink);r(0,19,28,6,dark,ink,3,2)
    if kind=='scarf':r(16,8,9,19,'#e66548',ink,2,2);r(0,3,28,11,'#ef7054',ink,4,2);r(5,5,3,7,cream);r(11,5,3,7,cream)
    if kind=='crown':
        pts=[(1,4),(8,11),(14,2),(20,11),(26,4),(24,23),(3,23)]
        p(pts,gold);d.line(pts+[pts[0]],ink,2);e(11,13,6,6,pink,ink)
    if kind=='heart':
        for x in [1,12]:e(x,3,15,16,'#ff749b',ink,2)
        p([(2,13),(14,26),(26,13)],ink);p([(4,12),(14,23),(24,12)],'#ff749b');r(6,7,4,3,white)
    if kind=='wash':
        for x,y in [(2,1),(11,4),(18,0)]:e(x,y,9,10,white,ink)
        r(3,12,22,14,'#76c7fa',ink,6,2);r(0,10,28,6,'#ecfcff',ink,2,2);r(6,17,9,2,white)
    if kind=='moon':
        e(1,1,25,26,gold,ink,2);e(10,-4,21,22,(0,0,0,0),ink,2);star(21,7,'#8750bb')
    if kind=='bomb':
        e(2,6,21,21,dark,ink,2);r(9,4,8,4,ink);r(14,2,8,2,wood);star(22,3,'#ff7843');e(6,10,5,5,white)
    if kind=='gem':
        pts=[(1,10),(7,3),(20,3),(26,10),(14,25)];p(pts,'#49baf4');d.line(pts+[pts[0]],ink,2);p([(8,10),(14,4),(20,10),(14,21)],'#a3efff');r(3,10,22,2,'#3483cd')
    save(kind)
(ROOT/'webapp/art.json').write_text(json.dumps(images,indent=2)+'\n')
