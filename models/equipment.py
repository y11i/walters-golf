# Dimensions in yards, with the embroidered pocket facing +Z.
pine='105547'; mint='2E8970'; ink='122B31'; trim='FFCA38'
ivory='FFF1CF'; steel='C3D5DD'; rubber='20262D'; saddle='BD6436'

def rounded(p,size,radius,col):
    # Rounded rectangular cross-section with bevelled top and bottom edges.
    x,y,z=p
    w,h,d=[v/2 for v in size]
    r=min(radius,w*.95,d*.95)
    b=min(r*.45,h*.6)
    prev=[]
    for dy,inset,f in [(-h,b,.65),(-h+b,0,.94),(h-b,0,1),(h,b,1.08)]:
        row=[]
        for j,(u,v) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for i in range(4):
                a=(j+i/3)*pi/2
                row.append(vertex((x+u*(w-r)+(r-inset)*cos(a),y+dy,
                                   z+v*(d-r)+(r-inset)*sin(a)),tint(col,f)))
        if prev:
            for i in range(len(row)):face([prev[i-1],row[i-1],row[i],prev[i]],True)
        else:face(row)
        prev=row
    face(row[::-1])

def monogram(x,y,z,size,col):
    for j,line in enumerate(['1000001','1000001','1001001','1001001','1010101','1100011','0100010']):
        for i,bit in enumerate(line):
            if bit=='1':box((x+(i-3)*size,y+(3-j)*size,z),(size,size,.006),col)

def staff_bag():
    rings([(0,y,0,w,w*.91,f) for y,w,f in [
        (.02,.21,.6),(.15,.215,1),(.34,.19,1),(.87,.215,1),(1.05,.232,.8)]],32,pine)
    for y,w,h,c in [(.05,.226,.10,ink),(.116,.219,.032,trim),(.81,.218,.04,ivory),
                    (.855,.22,.018,trim),(.994,.237,.08,saddle),(1.054,.249,.05,ivory),
                    (1.082,.219,.015,ink)]:
        rod((0,y-h/2,0),(0,y+h/2,0),w,c,32)
    for x in [-.09,.09]:box((x,1.094,0),(.021,.023,.37),pine)
    box((0,1.095,0),(.42,.026,.024),pine)
    # Gusseted side compartments, piping, strap and folding kickstand.
    for k in [-1,1]:
        rounded((k*.17,.44,0),(.165,.54,.28),.076,ivory)
        rounded((k*.18,.45,0),(.17,.49,.253),.075,mint)
        rod((k*.18,.815,-.07),(k*.355,.018,-.32),.012,ink)
        oval((k*.355,.02,-.32),(.032,.02,.045),rubber)
    # A continuous flat leather strap with contrasting edge stitching.
    for i in range(25):
        t=i/24
        x=-.201-.162*sin(t*pi)
        y=.19+.79*t
        row=[vertex((x+u,y,v),saddle) for u,v in
             [(-.014,-.05),(-.014,.05),(.014,.05),(.014,-.05)]]
        if i:
            for j in range(4):face([prev[j-1],row[j-1],row[j],prev[j]],True)
            if i%2:rod((px,py,.051),(x,y,.051),.002,ivory,5)
        prev=row
        px,py=x,y
    rounded((0,.468,.172),(.354,.61,.22),.09,ivory)
    rounded((0,.467,.19),(.328,.578,.218),.08,pine)
    rounded((0,.38,.266),(.286,.337,.126),.055,ink)
    rounded((0,.375,.275),(.279,.312,.13),.05,ivory)
    for i in range(13):box(((i-6)*.018,.505,.341),(.01,.004,.004),saddle)
    box((.11,.481,.346),(.014,.063,.009),trim)
    monogram(0,.37,.343,.026,pine)
    for y in [.625,.71]:box((0,y,.301),(.26,.018,.009),trim)
    # Stagger the two knitted wood covers behind a fan of bare irons.
    for k in [-1,1]:
        x=.186*k
        y=1.57+.064*k
        rod((.09*k,.98,-.066),(x,y,-.142),.014,steel,12)
        rings([(x,y+dy,-.142,w,w*.85,f) for dy,w,f in [
            (-.19,.054,.76),(-.08,.06,.97),(-.045,.106,1),(.06,.114,1),(.117,.086,1),(.134,.035,1)]],
            20,pine if k<0 else 'C33B27')
        for dy,w,c in [(-.13,.06,ivory),(-.018,.112,trim),(.015,.115,ivory)]:
            rod((x,y+dy,-.142),(x,y+dy+.021,-.142),w,c,20)
        oval((x,y+.161,-.142),(.052,.053,.052),ivory,12)
    for i in range(5):
        x=(i-2)*.132
        y=1.31+.052*(i%3)
        z=.13+.063*(i%2)
        rod((x*.41,.99,.054),(x,y,z),.012,steel,10)
        k=1 if i>=2 else -1
        box((x+.044*k,y,z),(.121,.048,.045),steel,.34*k)
        box((x+.06*k,y+.004,z+.024),(.079,.018,.005),ink,.34*k)
staff_bag()
save('GolfBag')

def buggy():
    rounded((0,.39,0),(2.54,.21,1.3),.14,ink)
    rounded((0,.503,0),(2.44,.04,1.28),.095,rubber)
    for k in [-1,1]:
        for x in [-.82,.82]:
            def hub(a,b,w,c):rod((x,.314,k*a),(x,.314,k*b),w,c,28)
            hub(.458,.747,.304,rubber)
            hub(.745,.765,.205,ink)
            hub(.765,.776,.16,ivory)
            hub(.776,.795,.072,steel)
            for i in range(20):
                a=tau*i/20
                box((x+.304*cos(a),.314+.304*sin(a),k*.6),(.021,.054,.253),'333E43',a)
                if i%4==0:
                    u=x+.114*cos(a);v=.314+.114*sin(a)
                    rod((u,v,k*.775),(u,v,k*.782),.025,ink)
        rounded((k*.887,.677,0),(.762,.42,1.4),.158,pine)
        rounded((k*.887,.789,0),(.769,.048,1.414),.156,trim)
        rounded((k*.887,.88,0),(.775,.119,1.417),.17,ivory)
        rod((.996,.85,k*.587),(.7,1.897,k*.587),.036,ink)
        rod((-.823,.88,k*.587),(-.823,1.897,k*.587),.038,ink)
        rounded((-.22,.84,k*.301),(.656,.194,.59),.087,saddle)
        rounded((-.22,.908,k*.301),(.66,.115,.598),.08,ivory)
        rounded((-.569,1.131,k*.301),(.157,.491,.59),.073,ivory)
        for i in range(-2,3):
            box((-.49,1.141,k*.301+i*.096),(.003,.375,.008),'D0AF80')
        for x in [-.51,.014]:
            rod((x,.82,k*.615),(x,1.065,k*.615),.025,ink)
        rod((-.51,1.065,k*.615),(.014,1.065,k*.615),.033,saddle)
        rounded((1.255,.677,k*.436),(.068,.143,.31),.032,cream)
        rounded((-1.253,.672,k*.46),(.071,.132,.234),.03,red)
        rounded((-.113,.408,k*.71),(.749,.072,.208),.032,steel)
    rounded((-.05,1.852,0),(2.234,.078,1.492),.17,pine)
    rounded((-.05,1.941,0),(2.314,.143,1.562),.175,ivory)
    rounded((-.05,1.904,0),(2.32,.032,1.566),.175,trim)
    rounded((.65,.985,0),(.29,.15,1.19),.067,ink)
    for i in range(3):box((1.271,.591+.06*i,0),(.025,.024,.43),ink)
    rod((.68,.895,.29),(.391,1.213,.29),.034,ink)
    def rim(a):return (.391+.13*cos(a),1.213+.117*cos(a),.29+.175*sin(a))
    for i in range(24):
        rod(rim(i*tau/24),rim((i+1)*tau/24),.018,rubber)
        if i%8==0:rod((.391,1.213,.29),rim(i*tau/24),.013,steel)
    # Rear carrier and a scaled copy of the staff bag.
    rounded((-1.412,.428,0),(.556,.104,1.03),.071,ink)
    start=len(verts)
    staff_bag()
    for j in range(start,len(verts)):
        x,z,y=verts[j]
        verts[j]=(-1.472+.8*x,.8*z,.479+.8*y)
    rod((-1.39,.968,0),(-1.2,.772,0),.043,ink)
