// Curtain segments share an exact 40-unit pitch. The gate leaves, ironwork
// and arch are separate solids so the open passage shows the road beneath.
namespace curtains {
double variation(int n){
    uint32_t v=uint32_t(n)*0x41c64e6du+0x3039u;
    return ((v^(v>>16))&255)/255.;
}

// Staggered ashlar with recessed mortar, warm quoins and a damp plinth.
void ashlar(double x,double w,double d,double bottom,double top){
    const int rows=max(1,int(round((top-bottom)/2.55)));
    const double dz=(top-bottom)/rows;
    block({x,0,(bottom+top)/2},w-.42,d-.52,top-bottom,tint(stone,.48));
    for(int j=0;j<rows;j++){
        const double z=bottom+dz*(j+.5),sun=.90+.27*j/rows;
        int n=j*109;
        for(double left=-w/2;left<w/2;){
            double width=min(w/2-left,(j%2&&left==-w/2)?2.4:4.8+variation(n));
            if(w/2-left-width<1.3)width=w/2-left;
            block({x+left+width/2,0,z},width-.17,d+variation(n)*.36,dz-.14,
                  tint(stone,(.9+.27*variation(n+7))*sun));
            left+=width;
            ++n;
        }
    }
}
void cap(double x,double w,double d,double deck){
    block({x,0,deck-1.8},w,d,1.5,tint(stone,.65));
    block({x,0,deck-.72},w+.64,d+.64,1.44,tint(stone,1.45));
    // Pale edge stones frame the darker, walked surface.
    block({x,0,deck-.06},w-1,d-2,.19,tint(stone,.85));
}
void merlon(double x,double y,double deck,double w,uint32_t coping){
    block({x,y,deck+2.5},w,2.6,5,tint(stone,1.11));
    block({x,y,deck+4.85},w+.44,3.05,.95,coping);
}
void pennon(double x,double y,double z,double w,int house){
    rod({x-w*.67,y,z},{x+w*.67,y,z},.35,brass);
    const V end{x,y+.08,z-1.7*w};
    for(double s:{-1.,1.}){
        V a{x+s*w*.5,y,z},b=a-Z*(w*1.32),ridge{x,y+.75,z};
        quad(a,b,end,ridge,tint(cloth,s<0?.72:1.16));
        rod(b,end,.3,gold);
        rod(a,b,.22,brass);
    }
    // Inlaid lozenge on the ridgeline.
    V center{x,y+.9,z-.72*w};
    quad(center+Z*(w*.37),center+X*(w*.2),center-Z*(w*.37),center-X*(w*.2),house==3?coal:ivory);
}
void stockade(int house,double deck,bool doubled,bool hurdle){
    const int n=hurdle?10:doubled?13:11;
    const double pitch=40./n,r=pitch*.51;
    const uint32_t lumber=tint(wood,1.5);
    for(int j=0;j<n;j++){
        const double x=(j+.5)*pitch-20,top=deck+1+variation(j)*2;
        V tip{x,0,top};
        pipe({x,0,0},tip,r,r*.96,tint(lumber,.77+variation(j+6)*.44),1,8);
        pipe(tip,tip+Z*(hurdle?2.5:4.),r,0,doubled?steel:0xe9af6b,1,8);
        if(doubled)rod({x,-4,0},{x,-4,deck-1},r,wood);
    }
    for(double z:{deck*.21,deck*.82}){
        block({0,r,z},40,1.8,hurdle?1.6:2.3,doubled?iron:oak);
        block({0,r+.6,z+.75},40,.64,.37,doubled?steel:0xe2a560);
        for(int i=0;i<n;i++)ball({(i+.5)*pitch-20,r+1,z},.44,.29,.44,doubled?gold:steel);
    }
    for(double x:{-13.,13.}){
        rod({x,6,0},{x,r,deck*.78},1.32,hurdle?oak:lumber);
        if(doubled){
            block({x,r+1,deck*.5},2.6,2.5,deck,wood);
            for(double z:{deck-1.5,deck*.26})block({x,r+1,z},3.2,3.04,1.7,iron);
        }
    }
    if(!hurdle){
        block({0,-4,deck-.65},40,7,1.3,lumber);
        for(int j=-19;j<20;j+=3)block({double(j),-4,deck},.21,6,.14,boot);
        if(doubled)pennon(0,r+1.21,deck-1.6,6,house);
    }
}
void curtain(int house,double deck,bool strong,bool inner){
    const double d=strong?14:inner?12:10;
    const uint32_t coping=house==0||house==15?rim:tint(stone,1.48);
    ashlar(0,40,d,0,deck-2);
    block({0,0,1.25},40,d+1.6,2.5,tint(stone,.86));
    for(double x:{-10.,10.}){
        block({x,d*.5+.3,deck*.55},1.42,1,5.3,coal);
        block({x,d*.5+.3,deck*.6},3.25,1,.96,coal);
        block({x,d*.5+.3,deck*.55-2.9},2.9,1.35,.8,coping);
    }
    if(strong){
        // A flared buttress, with a deep bracket supporting the fighting deck.
        for(int i=0;i<5;i++){
            double dz=(deck-3)/5;
            block({0,d/2,(i+.5)*dz},9.-.9*i,9-i,dz-.2,tint(stone,1.22-.045*i));
        }
        for(double x:{-16.,-8.,0.,8.,16.})
            block({x,d/2,deck-3.3},3.6,4,2.6,stone);
    }
    cap(0,39.36,d+2,deck);
    for(double side:{-1.,1.}){
        double y=side*d*.5;
        block({0,y,deck+.81},40,2.52,1.7,stone);
        for(int j=-16;j<=16;j+=8){
            merlon(j,y,deck,strong?5:4,coping);
            if(inner&&j%16==0)pipe({double(j),y,deck+5.3},{double(j),y,deck+8},1.52,0,brass);
        }
    }
    if(inner||strong)pennon(0,d/2+(inner?1.5:3),deck-2,strong?6.4:5.6,house);
}

// The turret roofs echo the silhouettes of their keep, even at field zoom.
void crown(int house,double x,double z){
    V p{x,0,z};
    const bool snow=house==0||house==15;
    if(house==3||house==8||house==13){
        for(double s:{-1.,1.})for(double t:{-1.,1.}){
            merlon(x+s*4,t*4,z,3,tint(stone,1.5));
            if(house==8)pipe(p+V{s*4,t*4,5},p+V{s*4,t*4,10},1.7,0,iron);
        }
        if(house==13){
            pipe(p,p+Z*4,2,3.9,brass);
            ball(p+Z*5,3,3,2,0xff9924);
            pipe(p+Z*5,p+Z*12,2.8,0,0xffe082);
        }
        return;
    }
    const bool dome=house==4||house==5,steep=house==1||house==7||house==2;
    const double height=steep?14:dome?8:9;
    const uint32_t bronze=house==2?iron:brass;
    pipe(p-Z*.3,p+Z*1.1,7.1,7.35,bronze,1,12);
    p=p+Z*1.1;
    auto radius=[&](double f){return 7.4*(dome?sqrt(1-f*f):1-f);};
    for(int j=0;j<6;j++){
        const double a=j/6.,b=(j+1)/6.;
        const uint32_t tile=snow&&j>2?rim:tint(roof,1.22+.28*a);
        pipe(p+Z*(a*height),p+Z*(b*height),radius(a)+.42,radius(b),tile,1,12);
    }
    if(!dome)for(int j=0;j<6;j++){
        const double a=j*pi/3;
        V e{cos(a),sin(a),0};
        rod(p+e*7.73,p+Z*height,.32,snow?ivory:bronze);
        if(house==6||house==2)pipe(p+e*7.15,p+e*9.2+Z*5,1.35,0,bronze);
    }
    pipe(p+Z*(height-.3),p+Z*(height+5),.89,0,bronze);
    ball(p+Z*height,1,1,1,gold);
}
void gate(int house,double deck,bool great,bool open){
    const double radius=10,spring=deck-14;
    // Voussoirs follow the entire curve on the near face. A narrow vault
    // keeps the raised teeth and the road readable from both tile axes.
    auto point=[&](int i,double r,double y){return V{r*cos(i*pi/13),y,spring+r*sin(i*pi/13)};};
    for(int i=0;i<13;i++){
        const double outer=i==6?13.8:12.7;
        V a=point(i,radius,4),b=point(i+1,radius,4);
        V u=point(i,outer,4),v=point(i+1,outer,4);
        quad(a,b,v,u,tint(stone,i==6?1.85:i%2?1.24:1.49));
        quad(a,b,b-Y*8,a-Y*8,tint(stone,.56));
        quad(a,b,{b.x,3.7,deck},{a.x,3.7,deck},stone);
    }
    if(!open){
        for(int i=-5;i<=5;i++){
            const double x=i*1.75,top=spring+sqrt(radius*radius-x*x)+1.2;
            block({x,1.5,top*.5},1.68,1.8,top,tint(wood,1+variation(i)*.48));
        }
        for(double z:{2.,spring*.66,spring+1.}){
            block({0,2.6,z},20,.95,1.6,coal);
            for(int i=-8;i<=8;i+=4)ball({double(i),3.3,z},.56,.44,.56,gold);
        }
        block({0,3.3,(spring+4)*.5},.68,.8,spring+4,iron);
        block({0,3.8,spring*.58},19,1.7,1.8,brass);
    }
    for(double x:{-7.,-3.5,0.,3.5,7.}){
        V top{x,3.1,spring+sqrt(radius*radius-x*x)+.35};
        pipe(top,top-Z*3.1,.89,0,iron);
    }
    cap(0,23,10,deck);
    for(double x:{-7.,0.,7.})merlon(x,4,deck,4,stone);
    for(double x:{-15.,15.}){
        ashlar(x,10,11,0,deck+1);
        block({x,0,1.9},11.3,12.7,3.8,tint(stone,1.27));
        block({x+5.2,0,deck*.54},1.1,1.45,6,coal);
        cap(x,11.5,13,deck+3);
        pennon(x,6,deck-.5,6,house);
        if(great)crown(house,x,deck+3);
        else for(double y:{-4.,4.})for(double dx:{-3.5,3.5})
            merlon(x+dx,y,deck+3,4.1,tint(stone,1.46));
    }
}
// A continuous canal runs along the wall axis. Raised and lowered
// drawbridges share the same inner hinge and stone abutments.
void canal(bool bridge,bool open){
    block({0,0,-.5},40,40,.9,0x1d525c);
    for(int i=0;i<16;i++){
        double y=(i-7.5)*2;
        block({0,y,-.04},40,2.04,.18,tint(0x3e8893,.78+.25*variation(i)));
        for(int j=0;j<3;j++){
            auto n=37*i+j;
            V p{variation(n)*32-16,y,.12};
            rod(p,p+(X-Y)*(.58+variation(n+1)*1.5),.14,j==0?0xb9dcca:0x659fac);
        }
    }
    for(double s:{-1.,1.}){
        for(int i=0;i<8;i++){
            V p{(i-3.5)*5,s*18.,.8};
            block(p,4.97,4.1,2.,tint(stone,.98+.3*variation(i)));
            block(p+Z*1.18,4.94,4.2,.45,tint(stone,1.4));
        }
        for(int i=0;i<6;i++){
            V p{s*14.2,s*(14-i*.55),.1};
            pipe(p,p+Z*(1.5+variation(i)*3)+X*sin(i),.54,.15,i%2?0x819355:0x616c34);
        }
    }
    if(!bridge)return;
    V hinge{0,-15,2.6};
    V span=open?Y*32:Y*6+Z*31.4,normal=V{0,-span.z,span.y}.unit();
    for(int i=0;i<12;i++){
        V a=hinge+span*(i/12.)-X*10.5,b=a+span*.079;
        quad(a,b,b+X*21,a+X*21,tint(wood,1.16+variation(i)*.45));
        rod(a,b,.54,boot);rod(a+X*21,b+X*21,.54,boot);
        rod(a,a+X*21,.26,linen);
    }
    for(double s:{-1.,1.}){
        V a=hinge+X*(10*s),b=a+span,post=hinge+X*(12*s);
        rod(a,b,1.1,iron);
        rod(post,post+Z*21,1.64,wood);
        pipe(post+Z*20,post+Z*24,2,.05,brass);
        rod(post+Z*19,b,.5,coal);
        for(int j=0;j<10;j++)ball(mix(post+Z*19,b,j*.1),.56,.55,.55,steel);
        for(int j=0;j<5;j++)ball(a+span*(j*.23)+normal*1.12,.52,.52,.52,brass);
    }
}
void build(const string& type,int house,bool open,double h){
    const double deck=h/.8879;
    if(type=="moat"||type=="drawbridge")canal(type=="drawbridge",open);
    else if(type=="gatehouse"||type=="great_gatehouse")gate(house,deck,type=="great_gatehouse",open);
    else if(type=="barricade"||type=="palisade"||type=="reinforced_palisade")
        stockade(house,deck,type=="reinforced_palisade",type=="barricade");
    else curtain(house,deck,type=="reinforced_wall",type=="inner_wall");
}
}
