// Each fortification has its own silhouette. The top of a garrisoned
// platform stays at the walkable height, independent of the roof behind it.
namespace bastions {
V radial(double a){return {cos(a),sin(a),0};}
const V front=(X+Y).unit(),right=(X-Y).unit();
void ashlar(V p,double r,double height,int sides){
    const int rows=max(1,int(round(height/2.35)));
    const double dh=height/rows;
    pipe(p,p+Z*height,r-.18,r-.18,tint(stone,.58),1,sides);
    for(int j=0;j<rows;j++){
        const V lo=p+Z*(dh*j+.03);
        for(int i=0;i<sides;i++){
            const double a=2*pi*(i+.5*(j%2))/sides;
            const double R=r+.08*sin(13.*i+j*29.);
            const V a1=radial(a+.009),a2=radial(a+2*pi/sides-.009);
            const V u=lo+a1*R,v=lo+a2*R,w=Z*(dh-.17);
            const auto mat=tint(stone,(.89+.17*(j+1)/rows+.135*cos(i*2.4+j*1.7)));
            quad(u,v,v+w,u+w,mat);
            quad(u+w,v+w,v+w-a2*.35,u+w-a1*.35,tint(mat,1.36));
        }
    }
}
void course(V base,double radius,double h,uint32_t mat){
    pipe(base,base+Z*h,radius,radius,mat,1,20);
}
void lantern(V p,V out,double w,double h,bool lit){
    const V side=V{out.y,-out.x,0}*w;
    p=p+out*.2;
    const V l=p-side,r=p+side,t=p+Z*h;
    quad(l,r,r+Z*h,l+Z*h,coal);
    for(int i=0;i<6;i++){
        auto rim=[&](int k){return t+side*cos(pi*k/6)+Z*w*sin(pi*k/6);};
        face(t,rim(i),rim(i+1),coal);
        rod(rim(i),rim(i+1),.33,i%2?linen:ivory);
    }
    rod(l,r,.48,linen);rod(l,l+Z*h,.29,linen);rod(r,r+Z*h,.29,linen);
    if(lit){
        rod(p+out*.15+Z*.6,t+out*.15,w*.55,0xff9c29);
        rod(p+out*.38+Z*.9,t+out*.38,w*.26,0xffed89);
    }
}
void pennon(V p,V facing,double w,double h){
    V side=V{facing.y,-facing.x,0}*w;
    V l=p-side,r=p+side,tip=p-Z*h,mid=tip+Z*w;
    quad(l,r,mid+side,mid-side,cloth);
    face(mid+side,mid-side,tip,cloth);
    rod(l,r,.43,brass);rod(l,mid-side,.21,ivory);rod(r,mid+side,.21,ivory);
    rod(mid-side,tip,.25,gold);rod(mid+side,tip,.25,gold);
    auto c=p+facing*.1-Z*(h*.43);
    for(int s:{-1,1})face(c+side*(s*.74),c+Z*w,c-Z*w,ivory);
}
void roofCap(V p,double r,double h,int house){
    bool dome=house==4||house==5||house==13;
    bool snow=house==0||house==15;
    bool spikes=house==2||house==8;
    bool north=house==6||house==10||house==12||house==14;
    int n=north?4:12;
    if(house==7||house==1)h*=1.34;
    auto peak=p+Z*h;
    course(p-Z*.6,r,.7,wood);
    if(dome){
        ball(p,r,r,h*.78,roof);
        // Gilt ribs, cupola and a ball finial.
        for(int i=0;i<10;i++){
            auto pt=[&](double v){return p+radial(i*pi/5)*(r*cos(v))+Z*(h*.78*sin(v));};
            for(int j=0;j<5;j++)rod(pt(j*pi/10),pt((j+1)*pi/10),.19,gold);
        }
        course(p,r*1.02,.75,brass);peak=p+Z*(h*.78);
    }else{
        for(int layer=0;layer<6;layer++){
            const double t=layer/6.,u=(layer+1)/6.;
            uint32_t shade=tint(roof,.85+.23*t+.15*(layer%2));
            if(snow&&(layer==0||layer>=4))shade=0xe6eef5;
            pipe(p+Z*(h*t),p+Z*(h*u),r*(1-t)+.36,r*(1-u),shade,1,n);
        }
        for(int i=0;i<n;i+=n>6?2:1){
            V a=p+radial(2*pi*i/n)*r;
            rod(a,peak,.2,north?linen:brass);
            if(spikes||house==6)pipe(a,a+radial(2*pi*i/n)*1.7+Z*(h*.54),.85,0,spikes?iron:gold);
        }
    }
    rod(peak,peak+Z*2,.27,brass);ball(peak+Z*2,.64,.64,.72,gold);
}
void crown(V p,double r,bool royal){
    course(p-Z*3.65,r-.65,3,stone);
    course(p-Z*1.1,r+.25,.86,royal?brass:linen);
    course(p-Z*.3,r+.2,.38,tint(stone,1.23));
    for(int j=0;j<12;j++){
        V d=radial(j*pi/6);
        V foot=p+d*(r-.86);
        pipe(foot-Z*4.5,foot-Z*1.2,.63,1.25,tint(stone,1.2),1,5);
        pipe(foot,foot+Z*2.66,1.56,1.48,tint(stone,1.+.13*(j%2)),1,5);
        course(foot+Z*2.6,1.55,.48,royal?gold:ivory);
    }
}
void timber(V p,double r,double h,int house){
    const double span=r*.65;
    for(int s:{-1,1}){
        for(int j:{-1,1}){
            V a=p+X*(s*span)+Y*(j*span);
            rod(a,a+Z*h,1.05,wood);
            pipe(a,a+Z*4,2,1.35,stone,1,6);
        }
        for(int i=0;i<2;i++){
            V a=p+Y*span+X*(s*span)+Z*(i*h*.46);
            rod(a,a-X*(2*s*span)+Z*(h*.46),.7,oak);
            rod(a,a-Y*(2*span)+Z*(h*.46),.7,oak);
        }
    }
    for(double t:{.45,.86,1.})block(p+Z*(h*t),span*2.62,span*2.62,1.5,wood);
    for(int j=0;j<8;j++){
        V v=radial(j*pi/4);
        rod(p+v*r+Z*(h-.5),p+v*r+Z*(h+5),.6,wood);
        rod(p+v*r+Z*(h+4.4),p+radial((j+1)*pi/4)*r+Z*(h+4.4),.62,oak);
    }
    pennon(p+front*(r+.6)+Z*h,front,2.8,9);
    roofCap(p+Z*(h+5),r*1.25,r*.91,house);
}
void build(const string& type,int house,double deck){
    const bool keep=type=="inner_keep",yard=type=="outpost",watch=type=="watch",signal=type=="signal_tower"||type=="beacon";
    const bool royal=type=="guard_tower"||keep||yard;
    double h=deck/.8879;
    double r=watch||type=="beacon"?6:yard?12:keep?10:signal?8:11;
    if(type=="fort_watchtower"||watch){timber({},r,h,house);return;}
    if(keep||yard){
        for(int s:{-1,1}){
            V p=right*(r*1.19*s)-front*2;
            double height=h*(yard?.56:.82);
            ashlar(p,5.2,height,10);
            course(p+Z*(height-1),5.65,1,linen);
            lantern(p+front*5.1,front,.86,3,true);
            roofCap(p+Z*height,6.3,8,house);
        }
    }
    course({},r+1.55,1.55,tint(stone,.7));
    pipe(Z*1.55,Z*5,r+1.47,r,stone,1,16);
    ashlar(Z*4,r,h-5,16);
    course(Z*4,r+.47,1.1,linen);
    course(Z*(h*.58),r+.38,.85,royal?brass:linen);
    for(int s:{-1,1}){
        V dir=radial(pi/4+s*.86);
        lantern(dir*(r+.12)+Z*(h*.23),dir,1.03,h*.16,s==1||keep);
        pennon(dir*(r+.56)+Z*(h-4),dir,r*.22,h*.31);
    }
    lantern(front*(r+.84)+Z*.42,front,2.25,6.35,false);
    lantern(front*(r+.22)+Z*(h*.65),front,r*.105,h*.13,true);
    if(yard){
        // Twin flanking guardrooms leave the central door clear.
        for(int s:{-1,1}){
            auto a=front*8+right*(s*10.);
            for(int j=0;j<4;j++)course(a+Z*(j*2.),4.6+(j%2)*.33,2,tint(stone,.85+.12*j));
            roofCap(a+Z*8,5.5,5.8,house);
        }
        // Region-specific high points are visible even at command zoom.
        if(house==3||house==9||house==8){
            crown(Z*h,r+1.5,true);
            if(house==9)for(int s:{-1,1}){
                V a=Z*h+right*(s*8.);
                ashlar(a,4.5,9,10);roofCap(a+Z*9,5.3,5.4,house);
            }
            if(house==8)for(int i=0;i<8;i++){
                V base=Z*(h+2)+radial(i*pi/4)*r;
                pipe(base,base+Z*9,1.2,.06,iron);
            }
        }else{
            if(house==6||house==12||house==10){
                for(int j=0;j<12;j++){
                    V a=Z*5+radial(j*pi/6)*(r+.5);
                    rod(a,a+Z*(h-5),.75,wood);
                }
                roofCap(Z*(h-1),r+3.,10,house);
                roofCap(Z*(h+5),r*.8,9,house);
            }else roofCap(Z*(h-1),r+1.,house==7?18:13,house);
            if(house==13){
                V base=Z*(h+9);
                pipe(base,base+Z*3,3,5,brass);
                for(int i=0;i<8;i++){
                    V p=base+Z*3+radial(i*pi/4)*2.35;
                    pipe(p,base+Z*(9.+3.*(i%2)),1.7,0,i%2?0xff982c:0xffdc69);
                }
            }
            if(house==15)for(int s:{-1,1}){
                V a=front*10+right*(s*13.)+Z*8;
                pipe(a,a+Z*19-right*(s*2.),1.62,.82,ivory);
                pipe(a+Z*19-right*(s*2.),a+Z*26-right*(s*6.),.86,0,ivory);
            }
        }
        pennon(front*(r+1.2)+Z*(h-3),front,2.88,10);
    }else if(signal){
        pipe(Z*(h-4),Z*h,r+1.,r-.6,iron);
        course(Z*h,r,1,brass);
        pipe(Z*(h+1),Z*(h+4),r*.45,r*.82,coal);
        course(Z*(h+3.75),r*.88,1,brass);
        ball(Z*(h+5),r*.65,r*.65,1.25,0xff8d26);
        for(int j=0;j<8;j++){
            V p=Z*(h+4)+radial(j*pi/4)*(r*.8);
            pipe(p,p+Z*3,.73,0,iron);
        }
    }else{
        crown(Z*h,r+1.8,royal);
        if(type=="archer_tower"||keep||type=="guardhouse"){
            auto p=Z*h-front*4;
            ashlar(p,6,6,10);
            roofCap(p+Z*6,8,keep?10:6,house);
        }else if(royal){
            for(int s:{-1,1}){
                auto p=Z*h+right*(s*9.)-front*3;
                course(p,3.4,4,stone);roofCap(p+Z*4,4.2,6.4,house);
            }
        }
    }
}
}
