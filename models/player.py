# Compact golf avatar. The head, shirt and grip are independent rigid shapes.
# Bind space is in yards, +X faces the ball, +Z faces the tee camera.
cream='F7F8F3'; navy='22354E'; red='DD362E'
jersey='E55526'; pants='222527'
def shell(rows,col,n=24):
    rings([(x,y,rest[0] if rest else 0,w,d,f) for y,x,w,d,f,*rest in rows],n,col)
def patch(points,c):
    face([vertex(p,c) for p in points])

# One uninterrupted flared shirt and matching round hands. During play the
# hands come together on the handle and use just one visible mesh.
shell([(-.307,0,.186,.208,.72),(-.294,0,.216,.235,.91),
       (-.26,0,.222,.239,1),(-.07,0,.204,.222,1),
       (.177,0,.165,.184,1),(.238,0,.148,.163,1.03),
       (.269,0,.12,.134,1.05),(.286,0,.072,.084,1)],jersey)
save('WalterPolo')
oval((0,0,0),(.116,.116,.116),'F3783F',24)
save('WalterGrip')

# Slim, bent knees, high-waisted dark trousers and low round-toed shoes.
shell([(.627,-1.428,.116,.155,.73),(.659,-1.42,.169,.202,.86),
       (.712,-1.416,.206,.227,1),(.802,-1.397,.196,.223,1),
       (.854,-1.383,.161,.186,.88)],pants)
for k in [-1,1]:
    z=.193*k
    shell([(.097,-1.35,.066,.065,.92,z),(.185,-1.35,.066,.064,1,z),
           (.406,-1.32,.068,.068,1,z*.95),(.459,-1.321,.072,.07,1,z*.91),
           (.504,-1.333,.076,.072,1,z*.86),(.644,-1.402,.078,.074,1,z*.68),
           (.747,-1.425,.08,.076,1,z*.58)],pants,16)
    shell([(.008,-1.263,.182,.097,.58,z),(.023,-1.261,.207,.111,.72,z),
           (.058,-1.26,.215,.115,.95,z),(.104,-1.264,.203,.11,1,z),
           (.143,-1.283,.172,.096,1,z),(.163,-1.31,.124,.082,1,z),
           (.175,-1.338,.074,.065,.9,z)],'303132',20)
save('WalterLegs')
# All club heads share the exact hosel socket at the local origin.
# -Z is the striking face, +Z the cavity back facing the tee camera.
def blade(loop,depth,front,rail,back):
    rows=[]
    for dz,factor,shade in [(-depth,.94,front),(-depth*.68,1,rail),(depth*.72,1,rail),(depth,.91,back)]:
        row=[vertex((.105+(x-.105)*factor,y*factor,dz+.32*y),shade) for x,y in loop]
        if rows:
            for i in range(len(loop)):face([rows[-1][i-1],rows[-1][i],row[i],row[i-1]])
        rows.append(row)
    face(rows[0][::-1]);face(rows[-1])
for name in ['Iron','Putter','Wood']:
    if name=='Iron':
        blade([(-.003,-.011),(.015,-.032),(.126,-.038),(.167,-.032),(.181,-.014),(.18,.027),(.166,.042),(.121,.038),(.056,.014),(.014,.008)],.022,'99AFBF','E3F0F7','607485')
        patch([(.048,-.016,.019),(.138,-.024,.016),(.164,-.012,.021),(.16,.024,.032),(.111,.018,.031)],'26394A')
        # Raised perimeter weighting and a brass cavity insert.
        rod((.025,-.022,.018),(.154,-.022,.018),.013,steel,12)
        rod((.154,-.022,.018),(.168,.024,.032),.011,steel,12)
        rod((.055,.008,.028),(.161,.024,.034),.006,ivory)
        rod((.076,-.009,.027),(.144,.004,.034),.005,trim)
        for i in range(5):rod((.058,-.021+.007*i,-.03+.0022*i),(.16,-.021+.007*i,-.03+.0022*i),.0009,'364857',5)
    elif name=='Wood':
        # Pear-shaped crown, contrasting sole and milled face.
        rings([(.09,y,z,w,d,f) for y,z,w,d,f in [
            (-.043,.026,.085,.063,.68),(-.028,.041,.111,.089,.91),
            (.008,.043,.117,.092,1),(.039,.038,.105,.081,1),
            (.056,.023,.079,.056,1),(.064,.016,.034,.025,1)]],28,pine)
        rounded((.09,0,-.037),(.195,.074,.026),.012,steel)
        for i in range(6):box((.09,-.024+i*.009,-.051),(.151,.002,.002),ink)
        rod((.09,.056,-.016),(.09,.065,.031),.0035,ivory)
        rings([(.09,-.033,.04,.107,.086,.7),(.09,-.022,.044,.115,.092,1)],28,trim)
        oval((.09,-.037,.058),(.073,.013,.061),ink,20)
    else:
        # Twin weighted rails with a central sight line.
        rounded((.099,0,0),(.205,.048,.048),.012,steel)
        rounded((.099,-.011,.053),(.18,.024,.089),.025,ink)
        for x in [.025,.173]:
            rounded((x,.002,.052),(.043,.037,.107),.017,pine)
            rod((x,.019,.08),(x,.023,.08),.013,trim,12)
        box((.099,.003,.055),(.008,.005,.076),ivory)
        box((.099,0,-.025),(.144,.029,.003),ink)
    rod((.012,0,0),(-.029,.047,0),.015,'B0BFCA',12,.011)
    rod((-.029,.047,0),(-.045,.065,0),.012,'172630',12,.011)
    rod((-.032,.05,0),(-.036,.055,0),.0125,trim,12)
    save(name)
