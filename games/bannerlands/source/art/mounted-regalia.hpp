// Character members. The large shapes sit above a rank of riders and on the
// horse's flanks, so at least one is visible even with a lowered lance.
// Blue cloth remains dyeable. Fur, enamel and feathers keep their own colour.
static constexpr uint32_t scarlet=0xf42644, wine=0x89152f, leaf=0x247047,
                          saffron=0xffaa24, vermilion=0xe94716, down=0xfff9e6;

void rosette(V centre,V along,V up,V out,double radius){
    for(int j=0;j<5;j++){
        double t=j*2*pi/5;
        V ray=along*sin(t)+up*cos(t),side=along*cos(t)-up*sin(t);
        body(centre+ray*(radius*.53),ray*(radius*.59),side*(radius*.49),out*(radius*.32),j%2?scarlet:0xff5261);
    }
    pipe(centre,centre+out*(radius*.43),radius*.47,radius*.31,wine);
    ball(centre+out*(radius*.45),radius*.24,radius*.24,radius*.24,gold);
}

// Broad overlapping feathers with raised, light-catching shafts.
void pinion(V root,V end,V halfWidth,V ridge){
    V c=mix(root,end,.38),keel=c+ridge;
    quad(root,c-halfWidth,end,keel,rim);
    quad(root,keel,end,c+halfWidth,down);
    face(c-halfWidth,c+halfWidth,end,down);
    face(c-halfWidth,c+halfWidth,root,ivory);
    pipe(root,keel,1.65,1.25,brass);
    pipe(keel,end,1.25,.15,ivory);
}

bool mountedCrest(V p,V f,V r,V up,double flow){
    auto at=[&](double x,double y,double z){return p+f*x+r*y+up*z;};
    if(stag()){
        // A tall open rack. Tines fan sideways as well as backwards.
        body(at(-1,0,5),f*11,r*10,up*10,coal);
        for(int s:{-1,1}){
            V base=at(2,s*8,7),elbow=at(-3,s*21,19),crown=at(-14,s*25,28);
            pipe(base,elbow,4.6,3.7,brass);
            pipe(elbow,crown,3.8,2.9,gold);
            pipe(crown,at(-20,s*28,40),3.1,.15,ivory);
            pipe(crown,at(-5,s*26,41),2.7,.1,gold);
            pipe(elbow,at(7,s*19,35),3.1,.1,gold);
            pipe(mix(base,elbow,.43),at(11,s*12,22),2.6,.1,ivory);
            rod(at(10,0,4),base,1.9,gold);
        }
    }else if(rose()){
        // Crimson horsehair spills behind the rider in a curved high comb.
        for(int j=-1;j<=1;j++){
            V root=at(-1,4*j,10),tuft=at(-11,j*7,35-abs(j)*8);
            V bend=at(-30-flow,j*8,30-abs(j)*7);
            pipe(root,tuft,3.3,7,j?scarlet:0xff6272);
            ball(tuft,7,7,7,j?scarlet:0xff6272);
            pipe(tuft,bend,7,5.5,j?scarlet:0xff6272);
            ball(bend,5.5,5.5,5.5,j?scarlet:0xff6272);
            pipe(bend,at(-38-flow*2,j*10,7+flow*2),5.5,.2,j?wine:scarlet);
        }
        for(int s:{-1,1}){
            V base=at(0,10*s,8);
            pipe(base,at(-17,18*s,19),4.8,.1,leaf);
            rosette(base,f,up,r*s,8.7);
        }
    }else if(regiment=="knightcrown"){
        // Rounded ears, pale muzzle and swept cheek fur on a bearskin hood.
        body(at(-2,0,10),f*15,r*15,up*12,boot);
        body(at(10,0,10),f*8,r*8,up*5.5,linen);
        body(at(17,0,12),f*3,r*5,up*3.1,coal);
        for(int s:{-1,1}){
            ball(at(-6,s*11,18),5.8,6.2,6.2,hair);
            ball(at(-2,s*12,19),3.3,3.3,3.3,leather);
            ball(at(10,s*6,15),2,2,1.7,gold);
            pipe(at(10,s*6,8),at(11,s*7,-2),2.2,.1,ivory);
            for(int j=0;j<3;j++)
                pipe(at(4-j*6,s*10,9),at(-3-j*8,s*14,-11-j*3),6,.1,j==1?hair:leather);
        }
        pipe(at(0,0,17),at(0,0,22),11,10,brass);
        for(int j=0;j<5;j++){
            V radial=f*cos(j*2*pi/5)+r*sin(j*2*pi/5);
            pipe(at(0,0,21)+radial*7,at(0,0,30)+radial*10,4,.3,gold,1,4);
        }
    }else if(regiment=="knightfalcon"){
        body(at(0,0,6),f*10,r*10,up*9,rim);
        for(int s:{-1,1}){
            for(int j=0;j<3;j++)
                pinion(at(2-j*3,s*8,7),at(-9-j*10,s*(18-j*2),34-j*9),f*4+up*2,r*(3*s));
            rod(at(10,0,5),at(1,s*10,4),1.8,brass);
        }
        pipe(at(9,0,6),at(17,0,2),4,2.9,gold);
        pipe(at(17,0,2),at(16,0,-3),2.9,0,brass);
    }else if(regiment=="knightsun"){
        // The side fins keep the solar fan legible in profile.
        V centre=at(-9,0,12);
        pipe(centre-f*4,centre+f*4,17,17,brass);
        for(int s:{-1,1}){
            pipe(centre+f*(4*s),centre+f*(5*s),14,14,gold);
            body(centre+f*(5*s),r*10,up*10,f*4,vermilion);
            pipe(at(5,s*7,5),at(-20,s*14,20),4.6,.15,gold);
        }
        for(int j=-4;j<=4;j++){
            double t=j*pi/8;
            V ray=r*sin(t)+up*cos(t),edge=r*cos(t)-up*sin(t);
            V base=centre+ray*14,tip=centre+ray*(j%2?25:33);
            for(int s:{-1,1}){
                V ridge=base+f*(s*4);
                face(base-edge*5,ridge,tip,gold);
                face(base+edge*5,ridge,tip,saffron);
            }
        }
    }else{ // Sun Horse Archer
        for(int j=0;j<3;j++)
            body(at(-1,0,5+j*4),f*(13-j),r*(14-j),up*5,j==1?saffron:down);
        body(at(7,0,-4),f*3,r*8.3,up*5,vermilion);
        ball(at(11,0,9),2.8,3,3.3,brass);
        for(int j=0;j<2;j++){
            V base=at(-3,3,14),bend=at(-14,4,23-j*5);
            pipe(base,bend,2,4,j?team:vermilion);
            pipe(bend,at(-26-flow,6,25-j*9+flow),4,.1,j?team:saffron);
        }
    }
    return true;
}

void mountedMantle(V torso,V hips,V lateral,double a,bool run){
    for(int s:{-1,1}){
        V out=lateral*s,arm=torso+out*14;
        if(regiment=="knightfalcon"){
            // Swept wings rooted in the shoulder guards, clear of the hands.
            for(int j=0;j<5;j++){
                V base=arm-X*(4+j*2)+Z*(6-j*3);
                V end=arm-X*(23+j*7)+out*(19-j*3)+Z*(31-j*11+a*2+run*3);
                pinion(base,end,X*3+Z*5,out*3);
            }
        }else if(regiment=="knightcrown"){
            V pad=arm+out*3;
            ball(pad,14,13,11,boot);
            body(pad+Z*7,X*13,Y*12,Z*4,brass);
            for(int j=-2;j<=2;j++){
                V claw=pad+X*(j*5)+out*(10-j*j)-Z*3;
                pipe(pad+X*(j*4)+Z*6,claw,6,4,j%2?leather:hair);
                pipe(claw,claw+out*4-Z*(14-j*j*2),3.2,.2,ivory);
            }
        }else if(regiment=="horsebow"){
            // Two lengths of silk stream with the gait, even seen from behind.
            auto silk=[&](double t,double edge){
                double ripple=sin(8*t+a)*t;
                return torso-X*(7+t*(48+run*11))+out*(8+t*(13+a*4)+edge*6)
                    +Z*(3-t*(26-18*run+s*7)+ripple*7+edge*4);
            };
            for(int j=0;j<8;j++){
                double u=j/8.,v=(j+1)/8.;
                quad(silk(u,-1),silk(u,1),silk(v,1),silk(v,-1),s>0?saffron:vermilion);
                rod(silk(u,1),silk(v,1),.95,ivory);
            }
        }else if(rose()){
            ball(arm,10,10,9,leaf);
            rosette(arm+out*8,X,Z,out,10);
        }else{
            uint32_t plate=stag()?coal:brass;
            ball(arm,11,11,10,plate);
            for(int j=0;j<3;j++){
                V root=arm-X*(j*6)+Z*(6-j*4);
                pipe(root,root+out*(11-j)+Z*6-X*9,5.5,.2,j==1?plate:gold);
            }
        }
        rod(arm+X*8,mix(hips,torso,.45)+X*13,2.4,gold);
    }
}

void barding(V rump,V shoulder,V spine,V neck,V nose,double a,double b,bool run){
    const bool bear=regiment=="knightcrown",falcon=regiment=="knightfalcon";
    // Tie the brow and breast to separate joints. Neither slides when rearing.
    for(int s:{-1,1}){
        V out=Y*s,cheek=neck+out*10+X*3,side=shoulder+out*16;
        V flank=mix(rump,spine,.22)+out*20;
        if(stag()){
            V tine=neck+out*14-X*6+Z*22;
            pipe(neck+out*6+Z*5,tine,4,2.5,brass);
            pipe(tine,tine-X*11+Z*12,2.5,.1,gold);
            pipe(tine,tine+X*6+Z*12,2.4,.1,ivory);
            body(side,X*16,Y*6,Z*19,coal);
            V bolt=side+out*6;
            face(bolt+X*9+Z*17,bolt-X*9-Z*3,bolt+X*3,gold);
            face(bolt-X*7-Z*16,bolt+X*9+Z*3,bolt-X*3,ivory);
        }else if(rose()){
            V root=neck+out*6+Z*7;
            pipe(root,root-X*18+Z*20,5,.1,leaf);
            rosette(cheek,X,Z,out,8);
            body(side,X*15,Y*5,Z*17,leaf);
            rosette(side+out*4,X,Z,out,13);
            rosette(flank+out*2,X,Z,out,10);
        }else if(bear){
            ball(neck-X*3+out*8+Z*12,5,5,6,hair);
            ball(side,15,7,17,boot);
            for(int j=-1;j<=1;j++){
                V root=side+X*(j*9)+out*4;
                V tip=root-X*(3+b*2)-Z*(21-abs(j)*5);
                pipe(root+Z*8,tip,6,3,leather);
                pipe(tip,tip-X*3-Z*10,3.2,0,ivory);
            }
        }else if(falcon){
            for(int j=0;j<3;j++){
                pinion(cheek-X*4-Z*(3*j),neck-X*(15+j*6)+out*14+Z*(25-j*10),X*3+Z*3,out*3);
                pinion(flank+Z*(8-j*6),flank-X*(24+run*6-j*4)+Z*(14-j*14+a*2),Z*6,out*5);
            }
        }else{
            V brooch=side+out*5;
            pipe(side,brooch,13,12,brass);
            ball(brooch,8,3,8,vermilion);
            for(int j=-2;j<=2;j++){
                V end=flank+V{j*6.,0,-18.+abs(j)*3};
                rod(end+Z*20,end,1.8,gold);
                pipe(end,end-X*(3+run*6+a*2)-Z*13,2,4,j%2?saffron:vermilion);
            }
            if(regiment=="knightsun"){
                for(int j=0;j<5;j++){
                    V root=mix(neck,shoulder,j*.17)+out*(7+j);
                    pipe(root,root-X*(11+j*3)+Z*(26-j*2),6,.1,j%2?gold:vermilion);
                }
            }else{
                V tuft=neck+Z*22+out*4;
                pipe(neck+out*5+Z*7,tuft,2.5,5.5,saffron);
                pipe(tuft,tuft-X*(13+run*4)-Z*5,5.5,.1,vermilion);
            }
        }
        V brow=neck+X*11+Z*8;
        V end=nose+X*6+Z*5;
        quad(brow,cheek+Z*4,end+out*4,end,bear?iron:falcon?rim:stag()?coal:brass);
        rod(cheek+Z*4,end+out*4,1.45,gold);
    }
}

void lanceColours(V h,V d,V tip){
    // The cloth streams backwards at rest and hangs below a lowered lance.
    V high=tip-d*12,low=tip-d*28;
    V trail=(X*(-d.z)-Z*abs(d.x)+Y*.68).unit();
    V corner=low+trail*19-d*4;
    V centre=mix(high,corner,.5)+Y*3;
    uint32_t field=stag()?coal:rose()?scarlet:regiment=="knightfalcon"?down:
                   regiment=="knightsun"?vermilion:0x542a1d;
    face(high,low,centre,team);
    face(low,corner,centre,field);
    face(high,high+trail*17,centre,field);
    face(high+trail*17,corner,centre,team);
    if(rose()||regiment=="knightfalcon"){
        face(high+trail*17,centre,high+trail*36-d*6,field);
        face(corner,centre,low+trail*31-d*6,field);
    }else{
        face(high+trail*17,corner,high+trail*31-d*11,field);
    }
    rod(high,high+trail*17,1.1,gold);
    ring(h,tip,.65,2.4,gold,3);
}
