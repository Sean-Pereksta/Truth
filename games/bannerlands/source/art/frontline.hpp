// Character members for foot troops. The upper silhouette carries the role
// when another rank hides the legs, shield or lowered pole. Use big changes
// of value as well as hue. Keep the central cloth panels in the team dye.
static constexpr uint32_t oxblood=0x991931, ruby=0xff3441, pitchBlack=0x201c28,
    frost=0xe7faff, pine=0x195937, jade=0x68bd63, deepSea=0x104147, copper=0xe58542;

void frontlineCrest(V p,V f,V r,V up,double flow){
    auto at=[&](double x,double y,double z){return p+f*x+r*y+up*z;};
    if(regiment=="engineer"){
        pipe(at(0,0,3),at(-2,0,6),16,13,brass);
        body(at(-2,0,7),f*12,r*11,up*10,copper);
        for(int s:{-1,1}){
            V q=at(10,s*5,7);
            pipe(q,q+f*3,5,5,iron);pipe(q+f*3,q+f*4,3.5,3.5,deepSea);
        }
    }else if(regiment=="escort"){
        pipe(at(0,0,3),at(0,0,15),11,9,iron,1,8);
        pipe(at(0,0,4),at(0,0,7),12,11.7,brass,1,8);
        for(int s:{-1,1})pipe(at(0,s*6,11),at(-17,s*9,21),4.6,1,ivory);
    }else if(regiment=="guard"||regiment=="maul"){
        // A silver wolf's long muzzle and high ears, or a broad brown bear.
        bool wolf=regiment=="guard";
        uint32_t coat=wolf?steel:hair;
        body(at(-2,0,10),f*15,r*(wolf?13:17),up*13,coat);
        body(at(11,0,10),f*(wolf?11:8),r*8,up*6,wolf?frost:linen);
        body(at(wolf?21:18,0,12),f*3,r*5,up*3,coal);
        for(int s:{-1,1}){
            V ear=at(-6,s*10,18);
            if(wolf){
                pipe(ear,at(-10,s*15,34),6.3,.2,steel);
                pipe(ear+f*3,at(-8,s*15,31),3.8,.1,coal);
            }else{
                ball(ear,7.4,8,8,boot);
                ball(ear+f*4,3.8,5.3,5,leather);
            }
            ball(at(10,s*7,15),3,2.8,2.4,coal);
            ball(at(12,s*7,15),1.6,1.5,1.4,gold);
            pipe(at(14,s*5,7),at(15,s*6,-2),2.2,.1,ivory);
            for(int j=0;j<3;j++)
                pipe(at(5-j*6,s*9,10),at(-4-j*7,s*(15+j),-11-j*3),6,.2,wolf?(j%2?rim:frost):(j%2?boot:leather));
        }
    }else if(regiment=="tower"){
        // A leonine face flanked by a high, red horsehair brush.
        body(at(0,0,7),f*11,r*12,up*10,brass);
        for(int j=-4;j<=4;j++){
            V base=at(j*2.6,0,10),crown=at(j*5-5,0,36-abs(j)*2);
            pipe(base,crown,3.4,6,j%2?oxblood:ruby);
            rod(base,mix(base,crown,.4),4.4,gold);
        }
        for(int s:{-1,1}){
            for(int j=0;j<4;j++)pipe(at(6-j*5,s*9,9),at(3-j*7,s*16,-6-j*3),5.5,.2,j%2?gold:brass);
            ball(at(9,s*5,6),3.4,3.8,3.2,gold);
        }
        pipe(at(10,0,8),at(13,0,-3),3.5,1.4,brass);
    }else if(regiment=="winter"){
        // A white fluted sallet, with one swept-back ice ridge.
        body(at(-1,0,6),f*11,r*11,up*10,frost);
        for(int j=0;j<4;j++){
            V top=at(-4-10*j,0,37-6*j);
            pipe(at(5-4*j,0,9),top,7,.2,j%2?steel:frost,1,5);
        }
        for(int s:{-1,1})pipe(at(0,8*s,4),at(-22,13*s,6),5,.3,rim);
    }else if(regiment=="thorn"){
        // Red bloom seen from above, with curled green sepals behind.
        for(int s:{-1,1}){
            pipe(at(3,8*s,6),at(-17,s*20,30),6,.1,pine);
            pipe(at(5,9*s,6),at(-21,s*19,13),4,.1,jade);
        }
        rosette(at(0,0,15),r,(up-f).unit(),(up+f).unit(),17);
        rosette(at(-7,0,16),r,(up+f).unit(),(up-f).unit(),14);
    }else if(regiment=="pike"){
        // A black and scarlet divided crown with an open centre.
        pipe(at(0,0,3),at(0,0,13),13,10,coal,1,8);
        for(int s:{-1,1}){
            V base=at(2,s*7,5),peak=at(-7,s*23,36),knee=at(-13,s*17,19);
            pipe(base,peak,6.6,.15,pitchBlack,1,4);
            face(base,peak,knee,ruby);
            rod(knee,peak,1.25,steel);
            rod(at(10,0,-6),at(6,8*s,9),2.25,oxblood);
        }
    }else if(regiment=="warden"){
        // Squared bridge helm with a pronounced horizontal white lintel.
        pipe(at(0,0,1),at(0,0,15),12,12,iron,1,8);
        pipe(at(0,0,6),at(0,0,11),17,17,rim,1,8);
        for(int s:{-1,1}){
            V q=at(-3,s*12,11);
            pipe(q,q+up*13,6.6,6.6,steel,1,4);
            pipe(q+up*10,q+up*15,8,8,ivory,1,4);
            rod(q+f*6,q+f*6+up*8,1.7,coal);
        }
    }else if(regiment=="spear"){
        // Broad frog hood, spotted brow and quilted throat.
        body(at(-2,0,7),f*15,r*17,up*11,pine);
        pipe(at(0,0,2),at(0,0,6),17,17,jade);
        for(int s:{-1,1}){
            ball(at(4,s*10,14),7.7,7.6,7.8,jade);
            ball(at(9,s*10,15),4.5,5,5,gold);
            body(at(13,s*10,15),f*1.2,r*2,up*4,coal);
        }
    }else if(regiment=="glaive"){
        // A long swept feather on one side of the sallet.
        pipe(at(0,0,4),at(-12,0,12),13,11,iron);
        for(int j=0;j<3;j++){
            V base=at(-1,-7,8),mid=at(-9-6*j,-14-j*3,31-j*3),tip=at(-25-7*j-flow,-21-j*4,45-j*12+flow);
            pipe(base,mid,2.8,6.1,j==1?0xffb532:0xf05019);
            pipe(mid,tip,6.1,.2,j==1?ivory:0xf07521);
        }
        ball(at(2,-11,7),4.1,4,4,gold);
    }else if(regiment=="thunder"){
        body(at(0,0,6),f*11,r*11,up*10,coal);
        for(int s:{-1,1}){
            V root=at(1,8*s,7),knee=at(0,25*s,18),tip=at(-13,30*s,35);
            pipe(root,knee,4.2,3.8,gold);pipe(knee,tip,4,.6,brass);
            pipe(knee,at(7,25*s,33),3.5,.3,gold);
            pipe(mix(root,knee,.55),at(5,15*s,24),3,.2,gold);
        }
        rod(at(11,0,0),at(6,0,14),2,gold);
    }else if(regiment=="axes"){
        // Dark ridged sea helm and a pair of curled, copper-tipped horns.
        body(at(0,0,6),f*11,r*11,up*12,deepSea);
        pipe(at(0,0,3),at(0,0,7),12,12,copper);
        for(int s:{-1,1}){
            V a=at(-1,8*s,8),b=at(-8,21*s,13),c=at(-6,26*s,25);
            pipe(a,b,6,5.4,deepSea);pipe(b,c,5.4,3.7,copper);
            pipe(c,at(5,19*s,29),3.8,.2,ivory);
            pipe(at(5,7*s,4),at(12,9*s,-13),4.7,.6,deepSea);
        }
    }else if(regiment=="axe"){
        // A skull mask beneath a fiery, uneven mane.
        for(int j=-2;j<=3;j++){
            V root=at(-j*3,0,6),tip=at(-8-j*7-flow,2*sin(j),37-j*j*2.4+flow);
            pipe(root,tip,7.1,.5,j%2?0xe53214:0xff7822);
        }
        body(at(7,0,6),f*6,r*11,up*10,ivory);
        for(int s:{-1,1}){
            ball(at(11.5,4.5*s,4.8),2.7,3.4,3.3,coal);
            pipe(at(10,4*s,2),at(11,4*s,-7),3.1,2,ivory);
        }
    }else if(giant){
        // Oversized topknot, beard and stone bands.
        body(at(-2,0,6),f*14,r*13,up*11,hair);
        pipe(at(-5,0,12),at(-7,0,19),8,6,brass);
        ball(at(-9,0,22),9.2,9.4,7.4,boot);
        for(int s:{-1,1}){
            V chin=at(7,s*5,-6),end=at(12,s*7,-29);
            pipe(chin,end,6.7,3,hair);
            ring(chin,end,.76,4.2,brass,4);
            rod(at(8,0,5),at(6,s*10,7),2.6,boot);
        }
    }
}

// The cloth has different cuts and contrasting linings when seen from behind.
double hemLength(int j)const{
    int edge=abs(j-4);
    if(giant||regiment=="axe"||regiment=="maul")return 33+6*(j%2)-2*edge;
    if(regiment=="axes"||regiment=="thunder")return 60-5*abs(edge-3);
    if(regiment=="spear")return 41-2*edge;
    if(regiment=="pike")return 57-19*(j%2)-edge;
    if(regiment=="thorn"||regiment=="winter")return 64-edge*5-8*(j%2);
    if(regiment=="tower"||regiment=="warden")return 58;
    return 61-2*edge;
}
uint32_t mantleDye(int j,uint32_t dye)const{
    if(j>1&&j<6)return dye;
    if(regiment=="guard"||regiment=="winter")return j%2?rim:steel;
    if(regiment=="pike"||regiment=="tower")return j%2?oxblood:ruby;
    if(regiment=="glaive")return j%2?oxblood:leather;
    if(regiment=="axes")return deepSea;
    if(regiment=="thorn"||regiment=="spear")return pine;
    if(regiment=="warden")return j%2?rim:iron;
    return coal;
}

void frontlineMantle(V torso,V hips,V lateral,double a,bool run){
    const V nape=torso-X*12+Z*5,tail=hips-X*(28+run*12)+Y*(a*4);
    bool bear=regiment=="maul",wolf=regiment=="guard",snow=regiment=="winter";
    if(regiment=="engineer"){
        // A copper work cap, square tool pack and rolled canvas.
        V box=torso-X*24-Z*10;
        pipe(box-Z*14,box+Z*14,17,17,leather,.72,4);
        for(int s:{1,-1}){
            V belt=box+Y*(6*s)-X*12;
            rod(belt+Z*13,belt-Z*13,2,boot);
            ball(belt,2.7,2.7,2.7,gold);
        }
        V roll=box+Z*18;
        pipe(roll-Y*21,roll+Y*21,5.5,5.5,linen);
        for(double t:{.02,.22,.73,.94})ring(roll-Y*21,roll+Y*21,t,5.9,boot,1.8);
    }
    for(int s:{-1,1}){
        V side=lateral*s,arm=torso+side*15,back=nape+side*10;
        if(wolf||snow||bear||giant||kit=="axe"){
            uint32_t fur=wolf?frost:snow?steel:bear?leather:giant?iron:0x652c22;
            uint32_t shadow=wolf?steel:snow?rim:bear?boot:giant?coal:hair;
            ball(arm,bear||giant?16:12,bear||giant?14:11,11,fur);
            for(int j=0;j<=6;j++){
                V root=mix(arm+X*5+Z*6,nape,j/6.);
                V end=mix(arm+side*(giant?19:13),tail+Z*11,j/6.)-Z*(8+j%3*4);
                pipe(root,end,(giant||bear?9:7),.2,j%2?shadow:fur,1,6);
            }
            if(giant){
                V root=arm+X*7+side*6;
                V bend=root+side*12+X*4+Z*6;
                pipe(root,bend,7,5.3,linen);
                pipe(bend,bend+Z*18-X*6+side*4,5.4,.1,ivory);
                ring(root,bend,.29,7.1,brass,3.3);
                pipe(arm-X*5,arm-X*11+Z*17+side*8,8,.2,steel,1,5);
            }else if(bear){
                for(int j=-1;j<=1;j++){
                    V root=arm+X*11+side*(j*6);
                    pipe(root,root+X*6-Z*15,3.5,.2,ivory);
                }
            }else if(snow){
                for(int j=0;j<3;j++){
                    V root=arm-X*(5*j);
                    pipe(root,root+side*(15-j)-X*9+Z*(17-5*j),5,.1,frost,1,4);
                }
            }else if(!wolf){
                for(int j=0;j<3;j++){
                    V root=arm+X*8+side*(j*5)-Z*(4*j);
                    pipe(root,root+side*9+Z*10,4,.15,ivory);
                }
            }
        }else if(regiment=="spear"||regiment=="thorn"){
            bool rose=regiment=="thorn";
            for(int j=0;j<5;j++){
                V root=mix(arm+Z*6,nape,j*.25),edge=root+side*(16-2*j)-X*(5+j*3)-Z*(rose?7+5*j:14+2*j);
                V mid=mix(root,edge,.43)+Z*6;
                pipe(root,mid,6.7,6,j%2?pine:jade);
                pipe(mid,edge,6,.1,j%2?pine:jade);
                rod(root+Z*4,mid+Z*5,1.25,rose?gold:linen);
            }
            if(rose)rosette(arm+X*5+side*7+Z*6,(X-side).unit(),Z,(side+X).unit(),9);
            else for(int j=0;j<3;j++){
                V q=back-X*(5+j*3);
                pipe(q-Z*18,q+Z*(16-j*4),1.6,.9,0xd6b653);
                ball(q+Z*(16-j*4),2.6,2.6,5,boot);
            }
        }else if(regiment=="axes"){
            for(int j=0;j<4;j++){
                V root=mix(arm+Z*3,back,j/3.),knee=root+side*(9-j*2)-X*8-Z*(12+j*4);
                pipe(root,knee,8.4,4,deepSea);
                ring(root,knee,.64,6,copper,2.5);
                pipe(knee,knee-X*10+side*7+Z*4,4,.25,0x41b69c);
            }
            ball(arm+X*6,7,8,8,copper);
            ball(arm+X*11,4,4,4,deepSea);
        }else if(regiment=="pike"){
            ball(arm,11,10,9,pitchBlack);
            for(int j=0;j<3;j++){
                V root=arm-X*(6*j);
                pipe(root,root+side*(21-3*j)-X*6+Z*(18-6*j),6,.1,j==1?oxblood:iron,1,4);
            }
            // Crossed crimson straps on black leather at the back.
            V upper=back-X*7,lower=tail-side*13-X*6-Z*14;
            rod(upper,lower,3.7,oxblood);
            rod(upper-X*3,lower-X*3,1.55,ruby);
        }else if(regiment=="tower"){
            ball(arm,14,13,12,brass);
            for(int j=0;j<4;j++){
                V root=arm+X*(9-6*j)+side*4;
                pipe(root+Z*9,root+side*13-Z*(11+j*2),5.4,.7,j%2?gold:brass,1,5);
            }
            ball(arm+X*11,4.8,6,6,oxblood);
        }else if(regiment=="thunder"){
            ball(arm,13,12,11,coal);
            for(int j=0;j<3;j++){
                V top=arm+Z*(8-j*5)+X*4;
                V tip=top-X*19+side*(20-j*3)+Z*(4-j*3);
                pipe(top,tip,6,.1,j%2?coal:gold,1,4);
            }
            V bolt=back-X*7;
            face(bolt+side*6,bolt-Z*23,bolt-Z*11-side*6,gold);
            face(bolt-Z*15+side*6,bolt-Z*34-X*6,bolt-Z*20-side*6,gold);
        }else{
            bool wall=regiment=="warden",craft=regiment=="engineer",escort=regiment=="escort";
            for(int j=0;j<3;j++){
                V edge=arm+side*(2+2*j)-Z*(j*4);
                pipe(edge,edge+Z*7,11-j,10-j,craft?leather:escort?iron:wall?rim:0x89382a,1,8);
                ring(edge,edge+Z*7,.04,11.3-j,wall?steel:brass,1.8);
            }
            if(wall||escort){
                V base=nape-X*6,point=tail-X*7-Z*15;
                quad(base,base+side*12,point+side*14+Z*7,point,wall?steel:fold);
                rod(base+side*12,point+side*14+Z*7,2,wall?rim:brass);
            }else if(!craft){
                V knot=arm+side*7+Z*3,tip=tail+side*17-Z*13;
                quad(knot,knot-side*9,tip-side*10+Z*7,tip,oxblood);
                rod(knot,tip,1.5,0xffac39);
            }
        }
    }
}

// The shield itself, including the raised motif and inside rim, turns with
// the forearm during blocking. World-space decals would float during a fall.
void houseShield(V p,V f){
    V side={-f.y,f.x,0};
    bool round=regiment=="guard",tower=regiment=="tower",escort=regiment=="escort";
    const double w=round?23:tower?23:escort?16:19,h=round?23:tower?34:escort?23:26;
    auto at=[&](double y,double z){return p+side*(w*y)+Z*(z*h)-f*(y*y*4);};
    vector<V> edge;
    if(round){
        for(int i=0;i<20;i++)edge.push_back(at(cos(i*pi/10),sin(i*pi/10)));
    }else if(tower||escort){
        edge={at(-1,.77),at(-.55,1),at(.55,1),at(1,.77),at(.96,-.7),at(0,-1),at(-.96,-.7)};
    }else{
        edge={at(-1,1),at(-.55,1),at(-.55,.78),at(.55,.78),at(.55,1),at(1,1),at(1,-.85),at(0,-1),at(-1,-.85)};
    }
    uint32_t trim=tower?gold:escort?brass:rim;
    V centre=p+f*3;
    for(unsigned i=0;i<edge.size();i++){
        V a=edge[i],b=edge[(i+1)%edge.size()];
        face(centre,a,b,i%2?team:fold);face(p-f*2,a-f*3,b-f*3,boot);
        quad(a,b,b-f*3,a-f*3,iron);
        rod(a,b,2.05,trim);rod(mix(a,centre,.16),mix(b,centre,.16),1.1,tower?oxblood:iron);
        ball(mix(a,centre,.07)+f,1.2,1.2,1.2,gold);
    }
    V q=centre+f*1.3;
    for(int s:{1,-1}){
        V outward=side*s;
        if(round){
            face(q+Z*7,q+outward*12+Z*13,q+outward*9-Z*4,ivory);
            face(q+outward*12+Z*2,q-Z*15,q+Z*7,frost);
            rod(q+outward*7+Z*4+f,q+outward*3+Z+f,1.7,coal);
        }else if(tower){
            for(int j=-3;j<=3;j++){
                double t=j*pi/8;
                V ray=outward*cos(t)+Z*sin(t);
                pipe(q+ray*6,q+ray*(17+3*(j%2==0)),4.7,.2,j%2?gold:brass);
            }
            ball(q+outward*6+Z*7+f,4,4,4,gold);
            ball(q+outward*4+Z*2+f*6,1.6,1.6,1.6,coal);
        }else if(escort){
            for(int j:{-6,6})rod(q+Z*j,q+outward*10+Z*(j+6),2.3,ivory);
        }else{
            V pillar=q+outward*9;
            pipe(pillar-Z*14,pillar+Z*12,4.2,4.2,ivory,1,6);
            pipe(pillar+Z*9,pillar+Z*14,5.4,5.4,rim,1,6);
            rod(q+Z*4,pillar,3,ivory);
        }
    }
    if(tower){
        body(q,side*9,Z*11,f*6,brass);
        ball(q-Z*3+f*7,4,4,4,gold);
    }else if(round)ball(q-Z*10+f,3,3,3,iron);
}

// Broad profile and bright edging keep these props legible edge-on and
// during the attack poses. The contact frame and hand paths are unchanged.
bool polearmDetail(V tip,V d,V e,V axis){
    if(regiment=="thunder"){
        pipe(tip-e*16,tip+e*16,9.7,9.7,coal,1,4);
        for(int s:{-1,1}){
            pipe(tip+e*(10*s),tip+e*(16*s),10,11,gold,1,4);
            pipe(tip+e*(16*s),tip+e*(19*s),11,9,steel,1,4);
            rod(tip+axis*(9*s)-e*8,tip+axis*(9*s)+e*8,2.4,brass);
        }
        ball(tip+d*9,4,4,4,gold);
    }else if(regiment=="maul"){
        pipe(tip-e*17,tip+e*17,9.5,10,oak,1,8);
        for(int s:{-1,1}){
            V outer=tip+e*(s*18);
            pipe(tip+e*(s*10),outer,11,11,iron,1,8);
            ring(tip,outer,.56,11.5,brass,3);
            for(int j=-1;j<=1;j++)pipe(outer+axis*(j*6),outer+axis*(j*6)+e*(8*s),2.9,.2,ivory);
        }
    }else if(regiment=="glaive"||kit=="axe"||kit=="axes"||kit=="throwaxe"){
        bool two=kit=="axe",tall=kit=="glaive";
        double reach=two?20:tall?18:kit=="axes"?15:12;
        for(int s:{-1,1}){
            if(s==1&&!two)break;
            V shoulder=tip+e*(s*reach*.78),lower=shoulder-d*(tall?20:14),upper=shoulder+d*12;
            V mid=shoulder+e*(s*reach*.26);
            for(int faceSide:{-1,1}){
                V rib=shoulder+axis*(faceSide*3);
                quad(tip-d*4,lower,mid,rib,steel);
                quad(tip+d*4,upper,mid,rib,iron);
                face(tip+d*4,tip-d*4,rib,kit=="axes"?copper:brass);
            }
            rod(lower,mid,1.9,rim);rod(upper,mid,1.9,rim);
        }
        if(tall)pipe(tip,tip+d*20,4,.2,rim);
        else if(!two)pipe(tip,tip+e*9,4,0,steel);
        ball(tip,4,4,4,brass);
    }else if(pole||kit=="dart"){
        uint32_t accent=regiment=="thorn"?ruby:regiment=="pike"?oxblood:regiment=="spear"?jade:
            regiment=="winter"?frost:regiment=="dart"?0xff8326:steel;
        V base=tip-d*13;
        pipe(base,tip-d*5,2,4.5,steel,1,5);
        pipe(tip-d*5,tip+d*10,4.5,.15,rim,1,5);
        ring(base,tip,.12,3.4,brass,3);
        for(int s:{-1,1}){
            V side=axis*s;
            if(regiment=="spear"){
                V fork=base+side*7+d*4;
                pipe(base,fork,2.7,2,brass);pipe(fork,fork+d*12,2.4,.1,rim);
            }else if(regiment=="pike"||regiment=="thorn"){
                V barb=base+side*8;
                pipe(tip-d*4,barb,3,2.5,iron);
                pipe(barb,barb-d*10,2.6,.1,regiment=="thorn"?gold:rim);
            }
        }
        V tail=base-X*13-Z*12;
        face(base,base-d*12,tail,accent);
        rod(base,tail,1.05,accent);
    }else return false;
    return true;
}
