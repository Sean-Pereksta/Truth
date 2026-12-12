// Included inside Character. Broad areas of fixed colour live above the dyed
// skirt and cape, where the upper ranks remain visible in a dense formation.
static constexpr uint32_t rangerScarlet=0xed391e, rangerGarnet=0x7f1822, rangerPine=0x22593d,
    rangerMoss=0x91a344, rangerStraw=0xf9cc65, rangerSea=0x158982, rangerFoam=0x8fe6ce, rangerEmber=0xff7717;

bool marksmanCrest(V p,V f,V r,V up,double flow){
    auto at=[&](double x,double y,double z){return p+f*x+r*y+up*z;};
    if(regiment=="hill"){
        // Broad green bycocket with a single long red and white cock feather.
        pipe(at(0,0,4),at(-2,0,7),17,15,rangerPine,.86);
        pipe(at(-2,0,7),at(-5,0,17),13,6,rangerPine);
        pipe(at(-2,0,7),at(-2,0,10),13.7,12.1,leather);
        V root=at(3,-11,8),mid=at(-9,-15,26),tip=at(-28-flow,-16,30+flow);
        pipe(root,mid,2,6.8,rangerScarlet);
        pipe(mid,mix(mid,tip,.58),6.8,4,rangerScarlet);
        pipe(mix(mid,tip,.58),tip,4,0,ivory);
        rod(root,mid,1.1,gold);
        ball(root,3.4,3.4,3.4,gold);
    }else if(regiment=="reed"){
        // Layered rush hat, edged in straw. A low, exceptionally wide shape.
        pipe(at(0,0,3),at(0,0,18),23,3,rangerStraw,1,16);
        pipe(at(0,0,2),at(0,0,4),24,23,leather,1,16);
        pipe(at(0,0,4),at(0,0,6),23,20,rangerStraw,1,16);
        pipe(at(0,0,11),at(0,0,14),13,9,rangerPine,1,16);
        for(int j=-1;j<=1;j++)
            pipe(at(-2,1,16),at(-16+3*j-flow,8*j,24+4*j),3.4,0,j?rangerMoss:rangerPine);
    }else if(regiment=="river"){
        // Swept dorsal crest with a white cresting wave.
        for(int j=0;j<5;j++){
            V lo=at(5-j*3,0,8),hi=at(3-7*j,0,30-1.2*j*j);
            V band=mix(lo,hi,.66);
            pipe(lo,band,4.5,4.2,rangerSea);
            pipe(band,hi,4.2,.9,ivory);
        }
        for(int s:{-1,1}){
            V ear=at(-1,s*8,6);
            pipe(ear,at(-19,14*s,13),5.6,.15,rangerFoam);
            ball(ear+r*(s*2),3.7,3.7,3.7,brass);
        }
    }else if(regiment=="falcon"){
        // Tall swept pinions, layered gold bases and hooked mask.
        for(int s:{-1,1})for(int j=0;j<4;j++){
            V root=at(5-3*j,8*s,5),tip=at(-5-5*j,(23-2*j)*s,34-6*j);
            V mid=mix(root,tip,.43);
            pipe(root,mid,2.5,4.1,brass);
            pipe(mid,tip,4.1,.35,rim);
        }
        pipe(at(8,0,6),at(15,0,3),4.7,2.8,gold);
        pipe(at(15,0,3),at(13,0,-3),2.8,0,brass);
    }else if(regiment=="crossbow"){
        // A lion's transverse mane of gold blades on a red backing.
        for(int j=-5;j<=5;j++){
            double t=j*.28;
            V root=at(-3,7*sin(t),7+4*cos(t)),tip=at(-6,24*sin(t),5+25*cos(t));
            pipe(root,tip,4.2,3,j%2?gold:brass,1,5);
            pipe(tip,tip+(tip-root).unit()*4,3,0,gold,1,5);
            pipe(root-f*3,tip-f*4,4,3.3,rangerGarnet);
        }
        pipe(at(0,0,3),at(0,0,11),11,10,gold);
        ball(at(10,0,7),3,3,3,rangerScarlet);
    }else if(regiment=="skiff"){
        // Forked scarlet tail distinguishes sharpshooters from river bows.
        for(int s:{-1,1}){
            V root=at(-3,0,10),mid=at(-8,5*s,20),tip=at(-14,19*s,33);
            pipe(root,mid,5,4.5,brass);
            pipe(mid,tip,6,.2,rangerScarlet);
            face(mid,tip,at(-13,2*s,24),rangerGarnet);
            rod(mid,tip,1.05,rangerScarlet);
            pipe(at(0,8*s,6),at(-12,13*s,1),4.9,.5,rim);
        }
    }else if(regiment=="dart"){
        // Wrapped linen and a sun brooch with a long, free scarf end.
        for(int j=0;j<3;j++){
            V bias=(up+f*((j-1)*.24)+r*(j%2?.22:-.14)).unit();
            body(at(-2,0,7+j*4),f*(15-j),r*(14-j),bias*6.5,j==1?linen:ivory);
        }
        pipe(at(11,0,11),at(15,0,11),6,5,gold);
        ball(at(15,0,11),3.2,3.2,3.2,rangerScarlet);
        V knot=at(-9,-5,9),mid=at(-26,-22,14+flow*.5),end=at(-45-flow,-32,6+flow);
        for(int j=0;j<2;j++){
            V offset=up*(j*5);
            quad(knot+offset,mid+offset,mid+offset-up*5,knot+offset-up*5,j?ivory:rangerEmber);
            quad(mid+offset,end+offset-f*(j*5),end+offset-up*5,mid+offset-up*5,j?ivory:rangerEmber);
        }
    }else if(regiment=="pitch"){
        pipe(at(0,0,4),at(-3,0,17),12,7,coal);
        for(int s:{-1,1}){
            V root=at(-1,s*8,8),elbow=at(-11,s*14,20);
            pipe(root,elbow,5,3.9,rangerGarnet);
            pipe(elbow,at(-23,s*12,28),3.9,0,rangerEmber);
            rod(at(11,0,4),root,1.8,rangerEmber);
        }
        pipe(at(2,0,12),at(-5,0,26+flow*.5),5,0,rangerScarlet);
    }else if(regiment=="throwaxe"){
        // Heavy curved shell horns wrap down below the brow.
        pipe(at(0,0,4),at(-2,0,15),12,7,rangerSea);
        for(int s:{-1,1}){
            V root=at(-3,9*s,8),curl=at(-4,20*s,14),end=at(4,24*s,4);
            pipe(root,curl,6,5.4,brass);
            pipe(curl,end,5.4,4,rangerFoam);
            pipe(end,at(10,18*s,-5),4,.35,ivory);
            ring(root,curl,.66,6.2,gold,2.4);
        }
    }else return false; // The Tollhouse keeps its crenellated cap.
    return true;
}

void marksmanMantle(V torso,V hips,V lateral,double a,bool run){
    V back=torso-X*16,trail=hips-X*(24+run*11)+Y*(a*4);
    for(int s:{-1,1}){
        V side=lateral*s,arm=torso+side*15,edge=back+side*12;
        if(regiment=="hill"){
            ball(arm,10,10,9,rangerPine);
            V collar=torso+side*6+Z*6;
            pipe(collar,arm+side*10-Z*6,7,4.7,rangerPine);
            rod(collar+X*5,arm+X*7-Z*5,1.6,rangerStraw);
            V tip=trail+side*18-Z*5;
            quad(back+Z*4,arm+Z*7,tip,trail+Z*9,rangerPine);
            rod(tip,trail+Z*9,1.8,rangerStraw);
        }else if(regiment=="reed"){
            for(int j=0;j<5;j++){
                V root=mix(arm+Z*6,back+Z*4,j*.25);
                V tip=mix(trail+side*12,arm+side*14,j*.25)-Z*(13+(j%2)*6);
                pipe(root,tip,6,.1,j%2?rangerPine:rangerMoss);
            }
        }else if(regiment=="river"||regiment=="falcon"){
            bool bird=regiment=="falcon";
            ball(arm,10,10,9,bird?rim:rangerFoam);
            for(int j=0;j<4;j++){
                V root=mix(arm,edge,j*.3)+Z*(6-j);
                V tip=trail+side*((bird?31:22)-j*4)-Z*(bird?j*6:11-j*7);
                V mid=mix(root,tip,.46);
                pipe(root,mid,5.2,5.6,bird?ivory:rangerSea);
                pipe(mid,tip,5.6,.15,bird?rim:rangerFoam);
            }
            ball(arm+X*8,4,4,4,bird?gold:ivory);
        }else if(regiment=="crossbow"){
            for(int j=0;j<4;j++){
                V root=mix(arm,edge,j*.33)+Z*6;
                V tip=root-X*7+side*(10-j*2)-Z*(14+j*4);
                pipe(root,tip,7.2,1.2,j%2?brass:gold,1,6);
            }
            ball(arm+X*6,6.8,7.5,7,gold);
            ball(arm+X*12,3,4.4,4.4,rangerGarnet);
        }else if(regiment=="skiff"){
            ball(arm,9.7,9.8,9,iron);
            for(int j=0;j<3;j++){
                V peak=arm+Z*(7-j*4)-X*(4*j);
                pipe(peak,peak-X*11+side*12-Z*5,5,.2,j==1?rangerGarnet:rim);
            }
            V start=back+side*8+Z*4-X*5,end=trail-X*15+side*20-Z*20;
            quad(start,back-X*5+Z*4,end-side*14+Z*13,end,rangerScarlet);
            rod(start,end,1.3,ivory);
        }else if(regiment=="gate"){
            // Twin light towers frame the arched gate on the original pavise.
            V top=back-X*6+Y*(16*s)+Z*18,base=trail-X*6+Y*(14*s);
            pipe(base,top,5.7,6,iron,1,8);
            for(double at:{.18,.76,.94})ring(base,top,at,7.2,rim,3.6);
            for(int j=0;j<4;j++){
                V peak=top+X*(4*cos(j*pi*.5))+Y*(4*sin(j*pi*.5));
                pipe(peak,peak+Z*6,2.6,2.6,ivory,1,4);
            }
            ball(arm,9.3,9.7,8.5,steel);
            rod(arm+X*7+Z*5,arm+X*7-Z*5,2,rim);
        }else if(regiment=="dart"){
            V root=torso+Z*7+side*5,tail=trail+side*25+Z*(9+a*4);
            pipe(root,arm+side*10-Z*4,7,5,ivory);
            quad(root,arm+side*9,tail,back+side*3-Z*9,ivory);
            rod(arm+side*9,tail,2,rangerEmber);
            ball(arm+X*8,4,4,4,brass);
        }else if(regiment=="pitch"){
            // Ribbed dragon wings, swept back when running.
            V root=back+side*5,peak=edge+side*18+Z*25-X*(run*5),hinge=arm+Z*2;
            pipe(root,peak,4.6,2.8,coal);
            pipe(peak,peak+Z*7+side*3,3,0,rangerEmber);
            face(hinge,root,peak,rangerScarlet);
            rod(hinge,peak,2.3,coal);
            for(int j=0;j<3;j++){
                V tip=trail+side*(31-10*j)-X*6-Z*(8*j-3);
                V notch=mix(root,tip,.53)+Z*5;
                face(peak,tip,notch,j%2?rangerScarlet:rangerGarnet);
                face(peak,notch,root,rangerEmber);
                rod(peak,tip,1.8,coal);
                rod(tip,notch,1.3,rangerEmber);
            }
            ball(arm,10,10,9,coal);
            ball(arm+X*8,4,4,4,rangerEmber);
        }else if(regiment=="throwaxe"){
            for(int j=0;j<3;j++){
                V root=arm-X*(j*6)+Z*(4-2*j);
                pipe(root,root+side*11-Z*(13+j*4),8,2,j==1?rangerSea:rangerFoam,1,6);
                ring(root,root+side*11-Z*(13+j*4),.33,6.8,brass,2);
            }
            V hook=trail+side*15-Z*7;
            pipe(edge,hook,8,4,rangerSea);
            pipe(hook,hook+side*6+Z*10,4,.1,rangerFoam);
        }
    }
}

// Follow the original flex and release exactly, including kneeling attacks.
void bowDetail(V left,V arrow,V curve,double span,bool firing){
    uint32_t accent=regiment=="hill"?rangerPine:regiment=="reed"?rangerMoss:regiment=="river"?rangerSea:
        regiment=="falcon"?rim:regiment=="crossbow"?gold:regiment=="skiff"?rangerScarlet:steel;
    for(int s:{-1,1}){
        V mid=left+curve*(s*(crossbow?15:22))-arrow*(span*.12);
        V end=left+curve*(s*(crossbow?25:39))-arrow*(4+span*.36);
        pipe(mix(left,mid,.23),mid,crossbow?3.5:2.9,2.3,accent);
        ring(left,mid,.82,2.9,brass,2.6);
        pipe(mid,end,2.35,1.4,regiment=="hill"?rangerStraw:regiment=="reed"?oak:rim);
        V tip=end+arrow*(firing?5:4)+curve*(s*(regiment=="hill"?8:4));
        pipe(end,tip,2,.2,accent);
        if(crossbow){
            V flare=mid+arrow*(regiment=="skiff"?13:8);
            face(mix(left,mid,.44),flare,end,accent);
            rod(mid,flare,1.4,brass);
        }
    }
}
