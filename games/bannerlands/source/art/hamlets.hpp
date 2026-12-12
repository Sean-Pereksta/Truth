// Civic and trade buildings for the city atlas. All work is done at bake time.
// +Y faces the street. The chimney mouths meet the existing smoke emitters.
namespace hamlets {

constexpr uint32_t lamp=0xffb039, beam=0x543322, recess=0x261d20;

void window(V p,V across,V normal,double width,double height,bool hot=false){
    auto panel=[&](double w,double h,double depth,uint32_t mat){
        V q=p+normal*depth,u=across*w*.5,v=Z*h*.5;
        quad(q-u-v,q+u-v,q+u+v,q-u+v,mat);
    };
    panel(width+1.5,height+1.5,.1,beam);
    panel(width+.65,height+.7,.2,recess);
    panel(width,height,.3,hot?0xff6326:lamp);
    V q=p+normal*.46;
    rod(q-Z*(height*.5),q+Z*(height*.5),.25,beam);
    rod(q-across*(width*.55),q+across*(width*.55),.24,beam);
    q=q-Z*(height*.5+.56);
    rod(q-across*(width*.5+1),q+across*(width*.5+1),.48,linen);
}

// Fitted masonry with irregular courses, or the rounded ends of hewn logs.
void shell(double w,double d,double base,double h,bool logs){
    block({0,0,base+h*.5},w,d,h,tint(logs?wood:stone,.54));
    int rows=ceil(h/(logs?1.85:2.4));
    double step=h/rows;
    for(int j=0;j<rows;j++){
        double z=base+step*(j+.5);
        if(logs){
            rod({-w*.5-1,d*.5,z},{w*.5+1,d*.5,z},step*.54,tint(wood,j%2?1.2:.95));
            rod({w*.5,-d*.5-1,z},{w*.5,d*.5+1,z},step*.54,tint(wood,j%3?.86:1.13));
        }else{
            for(int side:{0,1}){
                double t=side?d:w,dx=t/(side?5:4);
                for(double a=-t*.5;a<t*.5-.01;){
                    double b=min(t*.5,a+(j%2&&a==-t*.5?.5:1)*dx);
                    uint32_t mat=tint(stone,.92+.067*((int(a)+35+7*j)%6));
                    if(side)block({w*.5,(a+b)*.5,z},.58,b-a-.14,step-.17,mat);
                    else block({(a+b)*.5,d*.5,z},b-a-.14,.58,step-.17,mat);
                    a=b;
                }
            }
        }
    }
    for(double x:{-w*.5,w*.5})for(double y:{-d*.5,d*.5}){
        block({x,y,base+h*.5},1.45,1.45,h,wood);
        block({x,y,base+1.4},1.82,1.82,2.8,tint(stone,1.22));
    }
    block({0,0,base+.4},w+1.2,d+1.2,.95,tint(stone,.86));
    block({0,0,base+h-.6},w+1.6,d+1.6,1.25,beam);
    block({0,0,base+h},w+1.8,d+1.8,.54,tint(wood,1.45));
}

void gable(double w,double d,double top,double rise,int house){
    bool snow=house==0||house==15,reed=house==12,spike=house==2||house==8;
    double a=w*.5+1.5,b=d*.5+1.4;
    V apex={0,b,top+rise};
    for(int sign:{-1,1}){
        V foot={a*sign,b,top};
        face(foot,apex,{0,b,top},tint(wood,1.24));
        rod(foot,apex,.88,beam);
        rod(foot+Y*.45,apex+Y*.45,.44,tint(wood,1.72));
        rod(foot,{0,b,top},.77,beam);
        rod(foot,mix(apex,{0,b,top},.42),.6,beam);
        quad(foot,apex,apex-Y*(2*b),foot-Y*(2*b),tint(roof,.52));
        if(sign<0)continue;
        // Overlapping tiles with offset butt joints. Gaps expose dark felt.
        int rows=ceil(rise/1.65);
        double tile=b/4;
        for(int j=0;j<rows;j++){
            V lo=mix(foot,apex,double(j)/rows)+Z*.34;
            V hi=mix(foot,apex,double(j+1)/rows)+Z*.16;
            for(double y=0;y<2*b-.01;){
                double end=min(2*b,y+(!y&&j%2?.5:1)*tile);
                int seed=(int(y*4.1)+j*7+house*3)%11;
                uint32_t color=tint(snow&&((j+1)*2>rows||seed<3)?0xdce8ee:roof,.95+seed*.049);
                V p=lo-Y*y,q=lo-Y*(end-.1),r=hi-Y*(end-.1),s=hi-Y*y;
                quad(p,q,r,s,color);
                rod(p,q,.14,tint(color,1.4));
                if(reed)rod(p,s,.27,0xd9ac4b);
                y=end;
            }
        }
        rod(foot,foot-Y*(2*b),.63,wood);
    }
    rod({0,b,top},apex,.79,beam);
    rod(apex,apex-Y*(2*b),.72,snow?ivory:brass);
    if(rise>8)window({0,b+.75,top+rise*.34},X,Y,2.4,2.8);
    for(int sign:{-1,1}){
        V p={0,b*sign,top+rise};
        if(house==6){
            // Upturned longhouse finials.
            V neck=p+Y*(3*sign)+Z*4;
            pipe(p-Z,neck,1.32,.76,wood);
            ball(neck,1.04,1.1,.93,brass);
            pipe(neck,neck-Y*(2.2*sign)-Z*.6,.9,.1,gold);
        }else if(snow||house==10||house==14){
            for(int side:{-1,1})pipe(p-X*(side*2.4)-Z*3,p+X*(side*2.8)+Z*3,.86,.2,house==15?ivory:wood);
        }else if(spike){
            for(int i=0;i<3;i++){
                V q=p-Y*(sign*i*3.2);
                pipe(q,q+Z*(5-i)+Y*(sign*1.3),1.25,0,iron);
            }
        }else if(house==1||house==7||house==13){
            pipe(p,p+Z*5,1.55,.25,brass);ball(p+Z*5, .68,.68,.78,gold);
        }
    }
}

void terrace(double w,double d,double top,int house){
    block({0,0,top+.5},w+1.5,d+1.5,1,tint(stone,1.25));
    for(int s:{-1,1})for(int i=-2;i<=2;i++){
        block({s*w*.5,i*d*.25,top+1.65},1.5,2.22,2.5,stone);
        block({i*w*.25,s*d*.5,top+1.65},2.22,1.5,2.5,stone);
    }
    double radius=min(w,d)*.45;
    V p={0,0,top+1};
    if(house==3){
        // Stag parapets and a recessed timber lantern.
        block(p+Z*2,w*.55,d*.56,4,wood);
        window(p+Y*(d*.28)+Z*2,X,Y,3,2);
        block(p+Z*4.3,w*.64,d*.6,.8,brass);
        for(int s:{-1,1})
            face(p+V{s*w*.34,d*.33,4.5},p+V{s*w*.34,-d*.33,4.5},p+Z*8,roof);
        for(int s:{-1,1})
            face(p+V{w*.34,s*d*.33,4.5},p+V{-w*.34,s*d*.33,4.5},p+Z*8,roof);
        return;
    }
    pipe(p,p+Z*3,radius,radius,stone);
    pipe(p+Z*2.7,p+Z*3.5,radius+.3,radius+.3,brass);
    p=p+Z*3.5;
    ball(p,radius,radius,radius,roof);
    for(int j=0;j<10;j++){
        V u=X*cos(j*pi*.2)+Y*sin(j*pi*.2);
        V a=p+u*radius;
        for(int i=1;i<=5;i++){
            V b=p+u*(radius*cos(i*pi*.1))+Z*(radius*sin(i*pi*.1));
            rod(a,b,.23,gold);a=b;
        }
    }
    V crown=p+Z*radius;
    pipe(crown,crown+Z*4,1,0,brass);
    ball(crown+Z*2,1,1,1,gold);
}

void portal(V p,double width,bool fire,uint32_t lintel){
    double h=fire?4.6:6.5;
    V a=p+Z*h;
    block(p+Z*(h*.5),width+.8,.9,h,recess);
    for(int i=0;i<8;i++){
        auto arch=[&](int k,double r){return a+Y*.47+(X*cos(k*pi/8)+Z*sin(k*pi/8))*r;};
        face(a+Y*.47,arch(i,width*.5),arch(i+1,width*.5),fire?0x922d15:beam);
        quad(arch(i,width*.5),arch(i+1,width*.5),arch(i+1,width*.5+1.2),arch(i,width*.5+1.2),tint(lintel,i%2?1.3:1));
    }
    for(int s:{-1,1})block(p+X*(s*(width*.5+.58))+Z*(h*.5),1.2,1.5,h,lintel);
    if(fire){
        for(int i=0;i<7;i++){
            V ember=p+Y*.8+X*((i-3)*width/9)+Z*1.35;
            pipe(ember,ember+Z*(2.8+sin(8*i)*1.5),1.3,.04,0xff5b0b);
            pipe(ember+Y*.35,ember+Y*.5+Z*(2.2+sin(8*i)),1,.08,0xffd947);
        }
        block(p+Y*1.4+Z*.6,width+2,3,1.2,iron);
    }else{
        for(int i=0;i<6;i++)block(p+X*((i-2.5)*width/6)+Y*.56+Z*(h*.5),width/6-.15,.32,h-.1,tint(wood,i%2?1.1:.9));
        for(int i:{1,5})block(p+Z*i+Y*.83,width,.35,.66,iron);
        ball(p+V{.68,1,3},.44,.42,.42,gold);
    }
}

void workshop(bool yard){
    // Screen x=8, y=-20 (forge) or -23 (yard).
    double h=(yard?23:20)/.8879;
    V foot={5.66,-5.66,0};
    block(foot+Z*(h*.5),4,4,h,beam);
    for(int j=0;j<13;j++){
        double z=h*(j+.5)/13;
        block(foot+Z*z,4.3,4.3,h/13-.15,j%2?0xb96742:0x8d4930);
    }
    block(foot+Z*(h-1),5,5,1.5,tint(stone,1.25));
    block(foot+Z*h,3.65,3.65,.55,coal);
    if(yard){
        // A wheelwright's sheer legs and slung wheel.
        V hub={13,3,5};
        for(double y:{-1.,7.}){
            rod({13,y,0},{13,y,14},.68,wood);
            rod({18,y,0},{13,y,9},.56,wood);
        }
        rod({13,-2,14},{13,8,14},.84,oak);
        rod(hub,{13,3,14},.28,linen);
        for(int i=0;i<12;i++){
            auto rim=[&](int j){return hub+Y*(4*cos(j*pi/6))+Z*(4*sin(j*pi/6));};
            rod(hub,rim(i),.28,oak);
            rod(rim(i),rim(i+1),.62,iron);
        }
        ball(hub,1,1,1,brass);
    }else{
        V base={7,9,0};
        pipe(base,base+Z*3.6,2.1,1.6,wood);
        block(base+Z*4.2,3.8,2.2,1,iron);
        block(base+Z*5.45,5.6,2.55,.85,steel);
        pipe(base+Z*5.45+X*2.7,base+Z*5.45+X*4.35,.91,.06,steel);
    }
}

void build(const string& type,int house){
    bool hall=type=="hall",store=type=="storehouse",yard=type=="repair_yard",forge=type=="forge"||yard;
    bool logs=house==0||house==6||house==10||house==12||house==14||house==15;
    double w=hall?20:store?22:forge?13:15,d=hall?24:store?21:forge?15:18;
    double base=house==12?3.5:0,h=hall?20:store?15:forge?11.8:13,top=base+h;
    double rise=(hall?13:store?10:forge?7:9)*(house==1||house==7||house==13?1.25:1);
    if(base){
        for(int i=-1;i<=1;i++)for(int j:{-1,1})
            rod({w*i*.45,d*j*.44,0},{w*i*.45,d*j*.44,base},.85,wood);
    }
    shell(w,d,base,h,logs);
    double y=d*.5+.42;
    portal({0,y,base},store?10:hall?7:5.2,forge,stone);
    if(!forge)for(int j=0;j<3;j++)
        block({0,y+j*1.13+1,(base+1.6)*(3-j)/6},store?12.:8.,1.29,(base+1.6)*(3-j)/3,tint(stone,1.15));
    for(double offset:{-.23,.23})window({w*.5+.45,d*offset,base+6.6},Y,X,3.1,4.15,forge);
    block({w*.5+.5,0,base+h*.5},1.15,1.15,h,wood);
    if(hall){
        block({0,0,base+11},w+1.8,d+1.8,1,tint(wood,1.1));
        for(int j=-1;j<=1;j++){
            window({w*.5+.45,d*j*.31,base+15},Y,X,2.75,4.3);
            if(j)window({w*j*.32,y,base+15},X,Y,2.75,4.3);
        }
        V p={0,y+.7,base+18.7};
        rod(p-X*3,p+X*3,.38,brass);
        quad(p-X*2.5,p+X*2.5,p+X*2.5-Z*5,p-X*2.5-Z*5,cloth);
        face(p-X*2.5-Z*5,p+X*2.5-Z*5,p-Z*7,cloth);
        p=p+Y*.12;
        face(p-Z,p-X*1.35-Z*3,p+X*1.35-Z*3,gold);
        face(p-Z*5,p-X*1.35-Z*3,p+X*1.35-Z*3,gold);
    }
    if(!forge&&(house==3||house==4||house==5))terrace(w,d,top,house);
    else gable(w,d,top,rise,house);
    // Keep civic halls recognizable by their roof lanterns and carved bays.
    if(hall&&(house==1||house==7||house==13)){
        V p={0,-3,top+rise+.7};
        block(p,6,6,8,stone);
        window(p+Y*3.2+Z*1.9,X,Y,2.6,2.6);
        window(p+X*3.2+Z*1.9,Y,X,2.6,2.6);
        block(p+Z*4,7.3,7.3,.74,brass);
        if(house==13){
            pipe(p+Z*4,p+Z*5.6,2.3,3.3,iron);
            ball(p+Z*6.4,2.38,2.38,2.44,lamp);
            pipe(p+Z*6,p+Z*10,2,.2,gold);
        }else{
            pipe(p+Z*4,p+Z*11,4.4,.38,house==1?brass:roof,1,8);
            ball(p+Z*11,.84,.84,.84,gold);
        }
    }else if(hall&&house!=3&&house!=4&&house!=5){
        for(double side:{-6.,6.}){
            V p={7.2,side,top+4.3};
            block(p,5.6,5.3,7,wood);
            window(p+X*2.84+Z*.4,Y,X,2.6,3.3);
            for(int j:{-1,1}){
                V a=p+X*3.5+Y*(j*3.3)+Z*3,b=p+X*3.5+Z*6.6;
                face(a,b,p+X*3.5+Z*3,wood);
                quad(a,b,b-X*7,a-X*7,house==0||house==15?ivory:roof);
                rod(a,b,.46,brass);
            }
        }
    }
    if(house==4&&!forge){
        for(int i=0;i<9;i++){
            V p={-w*.5, d*.5,base+1.5+i*(h-2)/9};
            ball(p,1.8,1.8,1.55,i%2?0x376239:0x59783d);
            ball(p+Y*1.45+X*sin(i*2),.74,.74,.74,i%2?0xec5961:0xffafb2);
        }
    }
    if(forge)workshop(yard);
    if(store){
        V hoist={0,y+6,top-.3};
        rod(hoist,hoist-Y*7,.82,wood);
        rod(hoist,hoist-Y*5-Z*3,.52,oak);
        ball(hoist,1,1,1,iron);
        rod(hoist,hoist-Z*5,.28,linen);
        pipe(hoist-Z*7,hoist-Z*4.8,1.9,1.8,tint(wood,1.5));
        for(int i=0;i<3;i++){
            V p={13.,(i-1)*5.,0};
            pipe(p,p+Z*5,2.16,2.05,tint(wood,1.4));
            for(double z:{.8,4.2})pipe(p+Z*z,p+Z*(z+.48),2.29,2.29,iron);
        }
        for(int i=0;i<3;i++){
            V p={i==1?11.:6.,13.,i==2?7.2:2.4};
            block(p,4.8,4.8,4.8,tint(wood,1.32));
            for(double z:{-2.,2.})block(p+Z*z,5.1,5.1,.65,beam);
            rod(p+V{2.3,2.5,-2},p+V{-2.3,2.5,2},.49,wood);
        }
    }
}
}
