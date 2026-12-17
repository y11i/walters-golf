# Alpine resort landmarks. Each mesh can be instanced independently.
# Gored balloon envelope, wicker basket, four suspension cables and burner.
for panel in range(16):
    cloth=['F33922','FFCF17','FFF3CC','138BCE'][panel%4]
    last=None
    for j,(y,radial) in enumerate([(2.7,1),(3.36,1.23),(4.36,1.84),(5.8,3.1),(7.3,4.14),(8.7,4.78),(10,5.08),(11.2,5.13),(12.5,4.9),(13.7,4.4),(14.72,3.64),(15.6,2.52),(16.2,1.39),(16.4,.12)]):
        row=[]
        for i in range(6):
            a=(panel+i/5)*tau/16
            q=radial*(1+.032*sin(i*pi/5))
            row.append(vertex((q*cos(a),y,q*sin(a)),tint(cloth if j not in (0,1,3,12) else 'FCEFDA',(.66+.33*sin(i*pi/5))*(.51+.49*min(1,j/7)))))
        if last:
            for i in range(1,6):face([last[i-1],row[i-1],row[i],last[i]],True)
        last=row
box((0,.5,0),(1.47,1.12,1.47),'99643A')
for j in range(6):box((0,.14+j*.16,0),(1.5,.05,1.5),'C48B55')
box((0,1.05,0),(1.61,.18,1.61),'5D3D32')
for i in [-1,1]:
    for k in [-1,1]:rod((i*.65,1,k*.65),(i*.92,3.7,k*.92),.054,'71482D')
rod((0,1.94,0),(0,2.24,0),.46,'383B4C')
save('Balloon')
# Two filled, cambered sails on a varnished sloop.
for k in [-1,1]:
    rows=[]
    for i in range(9):
        y=i/8
        row=[]
        for j in range(10):
            f=j/9
            col=('FF4432' if k==1 else 'FFB312') if i in [1,2,6] else 'FFF9DC'
            row.append(vertex((k*(.18+f*(1-y)*(3.4 if k==1 else 4.21)),1.31+y*(9 if k==1 else 7)+f*.48,sin(f*pi)*(1-y)*1.29),col))
        if rows:
            for m in range(1,10):face([rows[-1][m-1],rows[-1][m],row[m],row[m-1]],True)
        rows.append(row)
rod((0,.41,0),(0,10.8,0),.071,'825E4B')
shell([(-.22,0,2.7,.82,.48),(.21,0,4.1,1.14,.81),(.75,0,4.86,1.35,1)],'FFFFF6',32)
shell([(.38,0,4.49,1.23,.9),(.59,0,4.78,1.34,1)],navy,32)
box((-.36,1.12,0),(2.34,.71,1.36),cream)
box((-.37,1.23,.69),(1.88,.42,.08),'255485')
save('Sloop')
# Two-seat electric cart with seat cushions, canopy and a wheel at each corner.
for k in [-1,1]:
    for i in [-1,1]:
        x=i*.79
        rod((x,.31,k*.45),(x,.31,k*.73),.31,'222B39',24)
        rod((x,.31,k*.73),(x,.31,k*.76),.175,'CFDCE0',20)
        rod((x,.31,k*.76),(x,.31,k*.78),.068,'64728A',12)
        rod((i*.95,.59,k*.56),(i*.68,1.86,k*.56),.034,'283442')
    box((k*.84,.657,0),(.78,.39,1.33),'F9F6E3')
box((0,.412,0),(2.44,.19,1.29),'24484D')
box((-.34,.868,0),(.77,.19,1.25),'283B42')
box((-.659,1.077,0),(.144,.51,1.24),'284C46',.12)
box((0,1.894,0),(2.11,.123,1.47),'FFF9E8')
box((0,1.817,0),(2.05,.066,1.405),'26714A')
rod((.819,.65,.29),(.45,1.189,.29),.031,navy)
rod((.45,1.189,.29),(.426,1.23,.29),.186,navy,24)
for k in [-1,1]:box((1.24,.7,k*.42),(.058,.167,.29),'FFFFA2')
save('Cart')
# Cable car with panoramic windows.
shell([(-1.53,0,1.27,.91,.75),(-1.32,0,1.73,1.25,.94),(-.66,0,1.93,1.37,1)],red,12)
shell([(-.67,0,1.94,1.38,.66),(.59,0,1.86,1.34,1),(.88,0,1.51,1.31,1)],'39728E',12)
shell([(.79,0,1.83,1.39,1),(1.01,0,1.53,1.31,1)],cream,12)
for i in range(8):
    a=tau*i/8;rod((1.91*cos(a),-.77,1.39*sin(a)),(1.68*cos(a),.85,1.35*sin(a)),.062,navy)
rod((0,1,0),(0,3,0),.118,navy);rod((-.67,3,0),(.67,3,0),.17,navy)
save('Gondola')
# Rounded granite outcrops with veins of differently coloured stone.
for j in range(3):
    dx,dz,w,h=[(0,0,1,.94),(.65,.13,.45,.57),(-.57,.26,.54,.48)][j]
    last=[]
    for y,radius,light in [(-.47,.68,.46),(-.06,.98,.61),(.42,.93,.8),(.78,.69,1),(.94,.25,1.18)]:
        row=[]
        for i in range(9):
            a=i*tau/9+j*.63
            width=radius*w*(.84+r()*.22)
            row.append(vertex((dx+width*cos(a)+.13*y,h*(y+.21*r()),dz+width*.89*sin(a)),tint('F4F1EC',light*(.87+.12*r()))))
        if last:
            for i in range(9):face([last[i-1],row[i-1],row[i],last[i]],True)
        last=row
    face(last[::-1])
save('Granite')

for i in range(5):
    a=i*tau/5
    petal=[vertex((cos(a+da)*rr,y,sin(a+da)*rr),'FFFEFE') for da,rr,y in [(0,0,0),(-.49,.59,.22),(-.19,1,.49),(.21,1,.4),(.49,.64,.18)]]
    face(petal[::-1])
oval((0,.29,0),(.34,.23,.34),'FFF399',6)
save('Bloom')
