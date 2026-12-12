// Offline, orthographic sprite baker. The browser only draws finished frames.
// Run source/art/bake.sh in the game directory (C++17 and libwebp).
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <iostream>
#include <vector>
#include <string>
using namespace std;
extern "C" size_t WebPEncodeRGBA(const uint8_t*,int,int,int,float,uint8_t**);
extern "C" void WebPFree(void*);
constexpr double pi=M_PI;
struct V {
    double x=0,y=0,z=0;
    V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    V operator*(double f)const{return {x*f,y*f,z*f};}
    double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
    V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    V unit()const{return *this*(1/sqrt(dot(*this)+.000001));}
    V rotate(double a)const{return {x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a)};}
    V roll(double a)const{return {x,y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)};}
};
V mix(V a,V b,double t){return a*(1-t)+b*t;}
V X={1,0,0},Y={0,1,0},Z={0,0,1};
constexpr int SS=3, N=368*SS;
struct Pixel{float z,r,g,b;};
Pixel paint[N*N];
int lx,rx,ty,by;
double heading,fall,sideFall,lift,scale;
V pivot;
V rotate(V p){
    p=p.rotate(fall).roll(sideFall);
    double x=p.x*cos(heading)-p.y*sin(heading),y=p.y*cos(heading)+p.x*sin(heading);
    return {x,.46*y-.8879*p.z,.8879*y+.46*p.z};
}
V project(V p){
    V q=rotate(p-pivot)+V{0,-.8879*lift,.46*lift};
    return {N/2+q.x*SS*scale,N/2+q.y*SS*scale,q.z};
}
constexpr uint32_t steel=0xa3acb4,rim=0xe1ebed,iron=0x54535b,dark=0x332b2e,coal=0x232027,
  brass=0xd49144,gold=0xffcf78,ivory=0xffedcb,oak=0xa66032,boot=0x4a3128,linen=0xd1ae90,
  leather=0x875132,team=0x1545ce,fold=0x112d85,velvet=0x092065,hair=0x562f22;
V light(V normal,uint32_t c){
    V n=rotate(normal);
    const bool metal=c==steel||c==rim||c==iron||c==brass||c==gold;
    double q=n.dot({-.49,-.73,.475});
    double v=.47+.48*max(q,0.)+.16*max(0.,-n.y)-.14*max(0.,n.y);
    double shine=0.;
    if(metal){
        v+=.21*sin(-n.y*5.8+.3)+.09*sin(n.x*7);
        shine=155*pow(max(n.dot({-.36,-.38,.852}),0.),18.)+60*pow(max(n.dot({.8,-.08,.59}),0.),8.);
    }
    double edge=clamp((.35-abs(n.z))*1.9,0.,1.)*max(.15,-n.y);
    return V{double(c>>16),double((c>>8)&255),double(c&255)}*v+
      V{1,.95,.82}*shine+V{.75,.85,1}*(8+edge*(metal?130:50))+V{1,.44,.1}*(max(q,0.)*12);
}
struct Vertex {V p,c;};
void tri(Vertex a,Vertex b,Vertex c){
    V l=b.p-a.p,r=c.p-a.p;
    double area=l.x*r.y-l.y*r.x;
    if(abs(area)<.001)return;
    int x0=floor(min({a.p.x,b.p.x,c.p.x})),x1=ceil(max({a.p.x,b.p.x,c.p.x}));
    int y0=floor(min({a.p.y,b.p.y,c.p.y})),y1=ceil(max({a.p.y,b.p.y,c.p.y}));
    lx=min(lx,x0);rx=max(rx,x1);ty=min(ty,y0);by=max(by,y1);
    if(lx<6||ty<6||rx>=N-6||by>=N-6){cerr<<"Frame outside canvas\n";exit(1);}
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
        double u=((x-a.p.x)*r.y-(y-a.p.y)*r.x)/area;
        double v=((y-a.p.y)*l.x-(x-a.p.x)*l.y)/area;
        if(u<0||v<0||u+v>1)continue;
        auto& px=paint[y*N+x];
        double z=a.p.z+u*l.z+v*r.z;
        if(px.z>=z)continue;
        V col=a.c*(1-u-v)+b.c*u+c.c*v;
        px={float(z),float(col.x),float(col.y),float(col.z)};
    }
}
void face(V a,V b,V c,uint32_t color){
    V n=(b-a).cross(c-a).unit();
    if(rotate(n).z<0)n=n*(-1);
    V s=light(n,color);
    tri({project(a),s},{project(b),s},{project(c),s});
}
void quad(V a,V b,V c,V d,uint32_t mat){face(a,b,c,mat);face(a,c,d,mat);}
void body(V p,V u,V v,V w,uint32_t color){
    int m=u.dot(u)+v.dot(v)+w.dot(w)>62?12:8;
    Vertex prev[14],row[14];
    for(int i=0;i<=m/2;i++){
        double h=sin(pi*i/(m/2)-pi/2),rad=cos(pi*i/(m/2)-pi/2);
        for(int j=0;j<=m;j++){
            double a=2*pi*j/m,x=rad*cos(a),y=rad*sin(a);
            V n=(u*(x/u.dot(u))+v*(y/v.dot(v))+w*(h/w.dot(w))).unit();
            row[j]={project(p+u*x+v*y+w*h),light(n,color)};
            if(i&&j){tri(prev[j-1],prev[j],row[j]);tri(prev[j-1],row[j],row[j-1]);}
        }
        copy_n(row,m+1,prev);
    }
}
void ball(V p,double x,double y,double z,uint32_t m){body(p,X*x,Y*y,Z*z,m);}
void pipe(V a,V b,double r,double t,uint32_t color,double oval=1,int m=10){
    V w=(b-a).unit(),u=w.cross(abs(w.y)<.9?Y:X).unit(),v=w.cross(u);
    Vertex l,h;V A=project(a),B=project(b),ca=light(w*(-1),color),cb=light(w,color);
    for(int j=0;j<=m;j++){
        double angle=2*pi*j/m;
        V dir=u*cos(angle)+v*(oval*sin(angle));
        V n=light((dir+w*((r-t)/max(1.,sqrt((b-a).dot(b-a))))).unit(),color);
        Vertex x{project(a+dir*r),n},y{project(b+dir*t),n};
        if(j){
            tri(l,h,x);tri(x,h,y);
            if(r)tri({A,ca},l,x);
            if(t)tri({B,cb},h,y);
        }
        l=x;h=y;
    }
}
void rod(V a,V b,double r,uint32_t c){pipe(a,b,r,r,c,1,6);}
void ring(V a,V b,double where,double radius,uint32_t color,double len=1.3){
    V p=mix(a,b,where),v=(b-a).unit()*len;
    pipe(p,p+v,radius,radius,color);
}
void buckler(V p,V forward,double height,int style,bool worn){
    V lateral={-forward.y,forward.x,0};
    auto corner=[&](double y,double z){return p+Z*(z*height)+lateral*(y*height*.71)-forward*(1.9*y*y);};
    vector<V> outline;
    if(style==0){
        for(int k=0;k<16;k++)outline.push_back(corner(cos(k*pi/8),sin(k*pi/8)*.73));
    }else{
        outline={corner(-1,.86),corner(0,1),corner(1,.86),corner(.95,-.22),
        corner(.72,style==2?-.86:-.59),corner(0,-1),corner(-.72,style==2?-.86:-.59),corner(-.95,-.22)};
    }
    V boss=p+forward*2;
    for(unsigned k=0;k<outline.size();k++){
        V a=outline[k],b=outline[(k+1)%outline.size()];
        face(boss,a,b,k%2==0?team:fold);
        quad(a,b,b-forward*2,a-forward*2,oak);
        face(p-forward*2,a-forward*2,b-forward*2,boot);
        rod(a,b,1.32,worn?iron:brass);
        rod(mix(a,boss,.14),mix(b,boss,.14),.49,ivory);
        ball(mix(a,boss,.09)+forward*.5,.75,.75,.75,gold);
    }
    for(int k=0;k<4;k++){
        double t=k*pi*.5;
        V d=Z*cos(t)+lateral*sin(t),e=Z*sin(t)-lateral*cos(t),c=boss+forward;
        face(c-e*2,c+d*(k%2?6:10),c+e*2,ivory);
    }
    ball(boss+forward,3.6,3.6,3.6,brass);ball(boss+forward*2,3,3,3,steel);
    if(worn){
        for(int k=0;k<3;k++)rod(corner(-1+.22*k,.65)+forward*1.8,corner(-.58+.2*k,.28)+forward*2.6,.7,dark);
    }
}

struct Pose {
    string name;
    int stride=-1,attack=-1,step=0,death=-1;
    bool run=false;
};
vector<Pose> sequence(){
    vector<Pose> poses;
    for(string s:{"idle","breath","look","guard","brace","block","hit","recover","tired","cheer","order","lower","load","seat","raise"})poses.push_back({s});
    for(int i=0;i<2;i++)for(int j=0;j<8;j++)poses.push_back({(i?"run":"walk")+to_string(j),j,-1,0,-1,i>0});
    for(int i=0;i<3;i++)for(int j=0;j<5;j++)poses.push_back({"cut"+to_string(i)+to_string(j),-1,i,j});
    for(int i=0;i<3;i++)for(int j=0;j<3;j++)poses.push_back({"fall"+to_string(i)+to_string(j),-1,-1,j,i});
    return poses;
}
struct Character{
    // Shape of the equipment follows the role. Dress and mounts follow
    // the regiment, so an archer keeps the same silhouette in every pose.
    string kit,regiment;
    int style;
    bool heavy,shield,mounted,archer,crossbow,pole,throwing,axe,giant;
    Character(string k,int s):regiment(k),style(s){
        if(k=="knightstorm"||k=="knightrose"||k=="knightcrown")k="knight";
        if(k=="hill"||k=="reed"||k=="river")k="bow";
        if(k=="falcon"||k=="skiff"||k=="gate")k="crossbow";
        if(k=="winter"||k=="thorn")k="pike";
        if(k=="thunder")k="maul";
        kit=k;
        mounted=k=="knight"||k=="horsebow";
        crossbow=k=="crossbow";
        archer=k=="bow"||k=="horsebow"||crossbow;
        heavy=k=="tower"||mounted||k=="pike"||k=="maul"||k=="guard";
        shield=k=="blade"||k=="tower"||k=="guard"||k=="warden"||k=="knight";
        pole=k=="warden"||k=="pike"||k=="glaive"||k=="spear"||k=="knight";
        throwing=k=="dart"||k=="pitch"||k=="throwaxe";
        axe=k=="axes"||k=="axe"||k=="maul"||k=="glaive"||k=="throwaxe";
        giant=k=="club";
    }
    bool rose()const{return regiment=="thorn"||regiment=="knightrose";}
    bool stag()const{return regiment=="thunder"||regiment=="knightstorm";}
    bool pelt()const{return regiment=="winter"||regiment=="maul";}
    bool specialist()const{return regiment!=kit||kit=="crossbow"||kit=="maul"||kit=="pike";}

    // Crests are rigidly attached to the helmet axes, while feather tips
    // and pennons trail the motion of the wearer.
    void crest(V p,V f,V r,V up,double flow){
        auto at=[&](double x,double y,double z){return p+f*x+r*y+up*z;};
        if(stag()){
            for(int s:{-1,1}){
                V tine=at(-1,s*13,17);
                pipe(at(0,s*6,7),tine,2.6,1.9,brass);
                pipe(tine,at(-8,18*s,28),2.2,.1,gold);
                pipe(mix(tine,at(-8,18*s,28),.42),at(2,16*s,27),1.5,.1,ivory);
                pipe(mix(at(0,s*6,7),tine,.71),at(6,12*s,21),1.7,.1,gold);
            }
            ball(at(8,0,6),2,2.5,2.7,brass);
        }else if(rose()){
            for(int s:{-1,1}){
                V root=at(0,s*8,5);
                for(int j=-2;j<=2;j++){
                    double a=j*.64;
                    V tip=root+f*(5*cos(a))+up*(5*sin(a))+r*(1.7*s);
                    ball(tip,2.95,2.95,3.2,j%2?gold:brass);
                }
                ball(root+r*(3.*s),3,3,3,0xc33b44);
                V tip=at(-13,11*s,17),stem=at(-5,9*s,9);
                pipe(root,stem,2,1.8,gold);pipe(stem,tip,2.5,.15,ivory);
            }
            for(int j=-1;j<=1;j++){
                V a=at(-2,0,11),b=at(-8,5*j,24-3*abs(j)),c=at(-18-flow,7*j,19+flow-5*abs(j));
                pipe(a,b,1.5,3.6,j?team:ivory);pipe(b,c,3.6,.2,j?fold:ivory);
            }
        }else if(pelt()){
            bool wolf=regiment=="winter";
            for(int s:{-1,1}){
                V root=at(-3,7*s,9);
                if(wolf){
                    pipe(root,at(-7,11*s,19),4.7,.2,iron);
                    pipe(root+f*2,at(-6,11*s,17),2.8,.1,linen);
                }else ball(root,4.5,5,5.1,boot);
                for(int j=0;j<4;j++){
                    V top=at(-4+j*2.75,s*7,5-j);
                    pipe(top,top+r*(4*s)-up*(13+(j%2)*4),4.6,.2,
                         wolf?(j%2?ivory:steel):(j%2?hair:leather));
                }
            }
            body(at(5,0,8),f*7.6,r*6.5,up*4.5,wolf?steel:leather);
            ball(at(12,0,8),2.2,2.85,2,coal);
        }else if(regiment=="gate"){
            // A squared and crenellated guard's cap.
            pipe(at(0,0,6),at(0,0,14),10,11,iron,1,8);
            pipe(at(0,0,13),at(0,0,15),11.7,11.7,rim,1,8);
            for(int j=0;j<8;j++){
                double t=j*pi/4;
                V q=at(9*cos(t),9*sin(t),14);
                pipe(q,q+up*5,2.45,2.4,steel,1,4);
            }
        }else if(regiment=="falcon"){
            for(int s:{-1,1})for(int j=0;j<4;j++){
                V a=at(4-3*j,s*7,5),b=at(-6-j*4,s*(20-j*2),26-j*5);
                pipe(a,mix(a,b,.45),1.6,3.1,brass);
                pipe(mix(a,b,.45),b,3.1,.1,ivory);
            }
            pipe(at(8,0,6),at(14,0,.6),3,.1,gold);
        }else if(regiment=="reed"){
            // Marsh grass sewn around the hood and trailing along its peak.
            for(int j=-4;j<=4;j++){
                V a=at(-3,2*j,9-.22*j*j);
                pipe(a,at(-16-j%3*4-2*flow,2.9*j,17+j%3*4),2.7,0,j%2?0x979451:0x727440);
            }
            pipe(at(0,0,-7),at(2,0,-1),7,7.8,fold);
        }else if(regiment=="hill"){
            pipe(at(0,0,3),at(0,0,6),14,10,leather);
            pipe(at(0,0,6),at(0,0,13),10,6.7,boot);
            for(int j=0;j<2;j++){
                V root=at(1,9,6),mid=at(-5-j*4,11,16-j*4);
                pipe(root,mid,1,3.6,j?team:ivory);
                pipe(mid,at(-17-j*4-flow,12,24-j*9+flow),3.6,.2,j?fold:ivory);
            }
        }else if(regiment=="river"||regiment=="skiff"){
            for(int j=0;j<4;j++){
                V tip=at(1-6*j,0,21-j*j*1.3);
                face(at(6,0,8),tip,at(-5-4*j,0,17-j*j),j%2?team:ivory);
                rod(at(6,0,8),tip,.9,brass);
            }
            if(regiment=="skiff")for(int s:{-1,1})
                pipe(at(-1,6*s,9),at(-7,12*s,18),3.3,.1,steel);
        }else if(regiment=="pike"){
            for(int j=-2;j<=2;j++)
                pipe(at(-3,4*j,9),at(-12+abs(j)*5,9*j,25-3*abs(j)),3.5,.05,iron);
            for(int s:{-1,1})face(at(8,s*2,4),at(5,s*8,6),at(7,s*6,-9),0x772a33);
        }else if(regiment=="knightcrown"||regiment=="crossbow"){
            pipe(at(0,0,8),at(0,0,13),9,10,brass);
            for(int j=0;j<6;j++){
                V radial=f*cos(j*pi/3)+r*sin(j*pi/3),base=at(0,0,11)+radial*8;
                V tip=base+up*(9-j%2*3)+radial*3;
                pipe(base,tip,3.8,.6,gold,1,4);
                ball(tip,1.6,1.6,1.6,ivory);
            }
            if(mounted)for(int s:{-1,1}){
                V a=at(-3,s*3,14),b=at(-9,s*6,25);
                pipe(a,b,2,4.6,team);pipe(b,at(-24-flow,8*s,14+flow),4.6,0,fold);
            }
        }
    }
    void head(V p,double turn,double pitch,double flow){
        V f=X*cos(turn)+Y*sin(turn),r=Y*cos(turn)-X*sin(turn),up=Z*cos(pitch)+f*sin(pitch);
        f=f*cos(pitch)-Z*sin(pitch);
        auto at=[&](double x,double y,double z){return p+f*x+r*y+up*z;};
        uint32_t skin=style==0?0xe59769:style==1?0xad674b:0xebac77;
        uint32_t beard=style==0?0x874226:style==1?0x352725:0x654334;
        body(p,f*7,r*6.5,up*9.8,skin);
        body(at(-2,0,-2),f*6,r*8.4,up*10.5,archer?velvet:iron);
        body(at(4.3,0,-5.3),f*4,r*5,up*(giant?10:5.7),beard);
        for(int side:{-1,1}){
            body(at(6,side*3,1.5),r*2.45,up*.97,f*1,dark);
            ball(at(7,side*2.8,1.1),.55,.55,.5,ivory);
        }
        body(at(7.1,0,-.7),f*1.9,r*1.45,up*2.3,skin);
        if(giant||kit=="axes"||kit=="axe"){
            body(at(-1,0,5),f*9,r*8,up*6,beard);
            for(int i=-2;i<=2;i++)pipe(at(-5,i*3,5),at(-9,i*4,-12+abs(i)*3),3.8,.4,beard);
            return;
        }
        bool hood=archer&&style!=2&&regiment!="gate";
        if(specialist())crest(p,f,r,up,flow);
        body(at(-.9,0,4),f*9.2,r*9,up*8.4,hood?team:steel);
        if(hood){
            pipe(at(-3,0,6),at(-12,0,12),7,1,fold);
            for(int s:{-1,1})pipe(at(1,s*6.5,4),at(-3,s*8,-11),3.9,4,fold);
            rod(at(8,-5,4),at(8,5,4),.86,brass);
            return;
        }
        pipe(at(0,0,3),at(0,0,4.8),style==1?12:9.7,9,style==1?iron:brass);
        if(style==1)pipe(at(0,0,2.2),at(0,0,3),12.2,12.2,rim);
        if(heavy||style==2){
            pipe(at(.7,0,-7),at(1,0,.2),6.8,8.7,steel);
            for(int t=-2;t<=2;t++)rod(at(9.3-.26*t*t,t*1.55,-1),at(8.65-.26*t*t,t*1.55,-4.5),.54,dark);
            for(int s:{-1,1})rod(at(8,0,1.4),at(6,s*6,1.4),1.32,coal);
        }
        if(style!=1)rod(at(9.4,0,3.8),at(8.7,0,-3.1),1,brass);
        if(style==0||heavy){
            rod(at(-7,0,10),at(0,0,12.6),.95,gold);
            rod(at(0,0,12.6),at(7,0,8.3),.95,brass);
            rod(at(7,0,8.3),at(8,0,4.4),.95,gold);
        }
        if(!specialist()&&(heavy||style==2)){
            rod(at(0,0,10),at(.3,0,16),1.8,brass);
            for(int j=-1;j<=1;j++){
                V a=at(0,0,16),b=at(-8,j*1.7,21+j),c=at(-16-flow,j*2,11+flow+j*2);
                pipe(a,b,1.4,3.3,j?team:fold);pipe(b,c,3.4,.1,j?fold:team);
            }
        }
    }
    void weapon(V h,V d,bool left=false){
        V e=(abs(d.y)<.85?Y.cross(d):X.cross(d)).unit();
        if(e.z<0)e=e*(-1);
        V axis=d.cross(e);
        if(kit=="pitch"){
            ball(h+Z*6,6,6,7,coal);
            ball(h+Z*10,5,5,5,0xff5d0c);pipe(h+Z*11,h+Z*22,4,.4,0xffcf5c);
            return;
        }
        double len=mounted?86:kit=="pike"?88:pole?61:giant?52:kit=="maul"?44:axe?32:throwing?50:41;
        V tip=h+d*len,butt=h-d*(mounted?30:pole?37:axe?13:9);
        rod(butt,(pole||axe||giant||throwing)?tip:h+d*5,pole?1.55:axe?2.2:1.4,oak);
        ring(butt,tip,0,2.6,brass,3);ring(butt,tip,.8,2,brass,2);
        if(giant){
            pipe(h+d*10,tip,4.5,8.5,oak);
            for(int j:{12,24,32,48})ring(h,tip,j/len,5.2+j*.09,iron,2.9);
            return;
        }
        if(axe){
            if(kit=="maul"){
                pipe(tip-e*10,tip+e*10,6.9,6.9,iron,1.25,5);
                for(int s:{-1,1})pipe(tip+e*s*7,tip+e*s*12,6.8,8.4,steel,1.25,5);
                ball(tip+d*5,3.5,3.5,3.5,gold);
            }else{
                V edge=tip-e*12;
                quad(tip+d*4,tip-d*2,edge-d*10,edge+d*7,steel);
                quad(edge-d*10,edge+d*7,edge+d*8-e*2,edge-d*11-e*2,rim);
                pipe(tip,tip+e*8,3,.2,steel);
                ball(tip,3.6,3.6,3.6,brass);
                if(kit=="glaive")pipe(tip,tip+d*16,3,0,rim);
            }
        }else if(pole||throwing){
            pipe(tip-d*11,tip-d*6,1.6,3,steel);
            pipe(tip-d*6,tip+d*6,3,0,rim);
            if(mounted){
                pipe(h,h+d*18,4,2.7,brass);
                pipe(h+d*3,h+d*5,6,4,steel);
                face(tip-d*17,tip-d*24,tip-d*37-Z*11,team);
            }
        }else{
            V blade=h+d*5;
            rod(blade-e*8,blade+e*8,1.25,brass);
            for(int s:{1,-1}){
                V p=blade+e*(3.15*s),q=tip-d*6+e*(2.05*s);
                quad(blade+axis,tip,q,p,s>0?rim:steel);
                quad(blade-axis,tip,q,p,s>0?steel:rim);
                rod(p,q,.88,rim);rod(blade+axis,tip,.76,ivory);
            }
            ball(butt,2.55,2.55,2.55,gold);
        }
    }
    void horse(double a,double b,double stride,bool run,double jump,double stagger,double liftY){
        uint32_t coat=style==0?0x925539:style==1?0x473434:0xd1ad88;
        if(stag())coat=0x282637;
        if(rose())coat=0xe1d9c6;
        if(regiment=="knightcrown")coat=0x803927;
        V rump={-29,0,58+b*2},shoulder={24,0,61+liftY};
        for(int side:{-1,1})for(int front:{-1,1}){
            V hip=(front==1?shoulder:rump)+Y*(side*9);
            double cycle=stride+(side>0?pi:0)+(front>0?pi:0);
            if(run)cycle=stride+(side>0?1.15:0)+(front>0?pi:0);
            double move=a||b?cos(cycle):0,up=a||b?max(0.,sin(cycle)):0;
            V ankle={hip.x+move*(run?28:17)+front*3,hip.y,5+up*(run?21:13)+jump*(front>0?24:0)};
            V knee=mix(hip,ankle,.57)+X*(front*(up*12+5)+front*2);
            ball(hip,14,8.7,14,coat);
            pipe(hip,knee,9.8,4.3,coat);
            ball(knee,5,4.2,5,coat);
            pipe(knee,ankle,3.7,2.8,coat);
            pipe(mix(knee,ankle,.63),ankle,3.35,3,style==0?ivory:dark);
            pipe(ankle,ankle-Z*4+X*1.5,3.6,4.65,coal);
        }
        V spine=mix(rump,shoulder,.5);
        body(spine,(shoulder-rump)*.86,Y*18,Z*20,coat);
        ball(rump,20,16,20,coat);
        ball(shoulder,18,16,21,coat);
        for(int k=-2;k<3;k++){
            V start=rump-X*15+Z*9+Y*(k*2),mid=start-X*(10+5*run)+Y*(k*.73)-Z*12,end=mid-X*(9+17*run+2*k)+Y*(a*8)-Z*(29-10*run+b*6+k*2);
            pipe(start,mid,3.2,4.1,k%2?dark:boot);pipe(mid,end,4.1,.2,k%2?dark:boot);
        }
        V neck=shoulder+V{16+run*6-stagger*10,0,30+stagger*8+a*3-run*5};
        pipe(shoulder,neck,16,10,coat,.86);
        for(int i=0;i<8;i++){
            V p=mix(shoulder,neck,i/8.)+V{-8,0,7};
            pipe(p,p+V{-10,a*2,-3},4.5,.1,boot);
        }
        V nose=neck+V{19+5*stagger,0,-17+stagger*12};
        ball(neck,13.5,9,12,coat);
        pipe(neck,nose,10,7,coat,.88);
        ball(nose,7,6.5,6,boot);
        ring(neck,nose,.76,8.5,leather,3.2);
        ring(neck,nose,.81,8.9,brass);
        for(int s:{-1,1}){
            pipe(neck+V{0,s*5.,7},neck+V{3,s*7.,20},3.5,0,coat);
            V eye=neck+V{6,s*8.,-2};
            ball(eye,1.9,1.1,1.65,coal);ball(eye+V{1,s*.9,.8},.55,.55,.55,ivory);
            V bit=nose+Y*(s*7)-X*4;
            rod(bit,neck+V{0,s*11.,8},1.5,boot);
            rod(bit,spine+V{14,s*5.,32},1,leather);
            ball(bit,2.35,2.35,2.35,brass);
            rod(neck+V{1,s*10.,6},neck+V{11,s*6.,4},1.3,brass);
            V buckle=shoulder+V{15,10.*s,-4};
            rod(buckle,shoulder+V{9,16.*s,12},2.5,leather);
            rod(buckle,shoulder+V{17,0,-11},2.3,brass);
            ball(buckle,3.6,3.6,3.6,gold);
            if(style==2){
                rod(neck+V{11,s*6.,4},nose+V{5,s*3.,4},1.45,brass);
                face(neck+V{11,s*6.,4},nose+V{5,s*3.,4},neck+V{14,0,5},iron);
            }
            if(specialist()){
                bool champion=regiment=="knightcrown";
                for(int j=0;j<(champion?5:3);j++){
                    V a=mix(shoulder,neck,.22+.16*j)+Y*(s*(15.-1.33*j));
                    V upper=a+V{-11,-3.*s,9},lower=a+V{6,0,-10};
                    quad(upper,a+V{6,0,7},lower,upper-Z*16,rose()?team:champion?steel:iron);
                    rod(upper-Z*16,lower,1.4,champion?gold:brass);
                }
                V front=neck+V{10,s*4.,6};
                face(front,neck+V{12,0,9},nose+V{6,0,4},champion?gold:steel);
                if(stag())pipe(neck+V{-5,6.*s,8},neck+V{-11,13.*s,25},3.5,.1,brass);
            }
            V t=spine+V{0,18.*s,10};
            V c=t+X*25-Z*35,d=t-X*29-Z*32;
            if(specialist()){
                d.x-=6+(run?7.:2.)+a*2;d.z+=stag()?10:-5;c.z-=rose()?7:2;
                if(regiment=="knightcrown")d.z-=5;
            }
            quad(t+X*25,t-X*26,d,c,fold);
            for(int j=0;j<5;j++){
                V lo=mix(c,d,j/5.),hi=mix(c,d,(j+1)/5.),pt=mix(lo,hi,.5)-Z*6+Y*s;
                face(lo,hi,pt,team);
                rod(lo,pt,1.1,brass);rod(pt,hi,1.1,brass);
                V pleat=mix(lo,hi,.5)+Y*s,top=pleat+Z*29;
                quad(lo,pleat,top,lo+Z*29,team);
                if(specialist()){
                    V badge=pleat+Y*(s*2)+Z*11;
                    if(rose()){
                        for(int k=0;k<5;k++)ball(badge+X*(3.5*cos(k*2*pi/5))+Z*(3.5*sin(k*2*pi/5)),2,2,2,ivory);
                        ball(badge+Y*(1.5*s),2.3,2,2.3,brass);
                    }else if(stag()){
                        rod(badge+Z*6-X*4,badge,1.7,ivory);
                        rod(badge,badge+X*4+Z*7,1.7,ivory);rod(badge,badge-Z*6,1.7,ivory);
                    }else{
                        pipe(badge-Z*6,badge+Z*4,4.9,5.35,j%2?gold:steel,1,5);
                        ball(badge+Y*(s*5),1.6,1.6,1.6,ivory);
                    }
                }
            }
        }
        ball(spine+Z*18,23,19,7,boot);
    }
    void soldier(Pose pose){
        string n=pose.name;
        const bool moving=pose.stride>=0,run=pose.run;
        const double stride=pose.stride*pi*.25;
        double a=moving?sin(stride):0,b=moving?cos(stride):0;
        bool attacking=pose.attack>=0,guard=n=="guard"||n=="brace"||n=="block";
        bool hit=n=="hit",tired=n=="tired",cheer=n=="cheer",order=n=="order",rest=n=="breath";
        bool down=pose.death>=0,ready=n=="raise";
        double bend=(n=="lower"||n=="load")?1:n=="seat"?.63:0;
        int step=pose.step,kind=pose.attack;
        double strike=attacking?(step==0?-.35:step==1?-.5:step==2?1:step==3?.77:.2):0;
        double lunge=attacking?strike*(kind==2?1.4:1):0;
        if(archer)lunge=0;
        double kneel=(archer&&kind==1&&!mounted&&attacking)?(step==4?.45:1):0;
        double retreat=hit||n=="block"||n=="recover"?.65:0;
        double bob=moving?abs(b)*(run?5:2.7):0;
        double sink=guard*4+tired*3+abs(strike)*3+down*8+9*bend+23*kneel;
        double lean=(run?8:0)+lunge*8-retreat*15+guard*5+10*tired+17*bend+3*kneel;
        if(down){
            double k=step==0?.36:step==1?1.01:1.56;
            fall=pose.death==0?k:pose.death==1?-k:0;sideFall=pose.death==2?k:0;
            pivot=Z*(mounted?64:44);
            lift=(mounted?64:44)*cos(k)+sin(k)*(mounted?23:13);
        }
        V hips={lunge*6-retreat*3,0,48+bob-sink+rest*.8};
        if(mounted){
            double jump=hit||cheer?1:0,horseLift=bob+14*jump;
            horse(a,b,stride,run,jump,retreat,horseLift);
            hips={-3+lunge*3,0,89+bob+5*jump};lean+=run*5+jump*(-6);
        }
        V torso=hips+V{lean,0,27-lean*lean*.009+rest*1.4};
        double twist=attacking?(.28-strike*.49):a*.15;
        V lateral=Y*cos(twist)+X*sin(-twist);
        for(int s:{-1,1}){
            V hip=hips+Y*(s*6.3);
            double swing=moving?a*s:0,raise=moving?max(0.,s*b):0;
            V foot={swing*(run?19:14)+s*(4-lunge*9+guard*5),s*(9.+guard*2),5+raise*(run?17:9)};
            V knee=mix(hip,foot,.52)+X*(5+raise*7+guard*4+4*bend);
            if(kneel>0){
                foot=mix(foot,V{s>0?-22.:21.,double(10*s),4},kneel);
                knee=mix(knee,V{s>0?-3.:19.,double(10*s),s>0?5.:26.},kneel);
            }
            if(mounted){
                knee=hips+V{10,20.*s,-18};
                foot=hips+V{1,21.*s,-36};
                rod(knee,foot,2,boot);
                rod(foot-Z*4,foot-Z*4+X*9,1.7,brass);
            }
            pipe(hip,knee,7,5.3,iron);
            ball(knee,5.8,5.8,6,heavy?steel:dark);
            pipe(knee,foot,5.3,3.4,archer?leather:boot);
            ring(knee,foot,.13,5.8,leather,2.9);
            ring(knee,foot,.28,5.52,brass,1);
            if(!archer)pipe(mix(knee,foot,.3)+X*1.3,foot+X*1.3,4.6,3.1,heavy?steel:iron);
            ring(knee,foot,.84,4.4,dark,2.6);
            ball(foot+X*2-Z,8,4.15,4.25,boot);
            ball(foot+X*3-Z*3,7.8,4.3,1.73,coal);
        }
        // A folded tabard cut into separate panels, each following a thigh.
        for(int j=0;j<18;j++){
            auto cloth=[&](int k,double drops){
                double t=k*pi/9,rf=1.8*(k%2);
                return hips+V{(10+5*drops+rf)*cos(t)+a*sin(t)*drops*6-drops*run*5,(12+5*drops+rf)*sin(t),5-drops*(mounted?14:22+2*cos(2*t))};
            };
            quad(cloth(j,0),cloth(j+1,0),cloth(j+1,1),cloth(j,1),j%2?team:fold);
            rod(cloth(j,1),cloth(j+1,1),1,heavy?gold:brass);
        }
        V spine=torso-hips;
        V chest=mix(hips,torso,.68);
        bool mail=giant||kit=="axes"||kit=="axe";
        pipe(hips,torso,9.8,13,mail?leather:archer?fold:iron,1.24);
        body(chest,X*12,lateral*15.2,Z*12,mail?boot:archer?team:steel);
        for(int k=0;k<3;k++){
            pipe(hips+spine*(.19+.13*k),hips+spine*(.34+.13*k),11.4+.44*k,10.7+.44*k,archer?fold:iron,1.26);
        }
        pipe(hips,hips+spine*.2,11,11.4,boot,1.35);
        ring(hips,torso,.16,12,brass);
        ball(hips+X*11+Z*3,1.6,3,2.65,brass);
        for(int s:{-1,1}){
            V shoulder=torso+lateral*(s*13.8);
            rod(shoulder,mix(hips,torso,.15)+X*10+Y*(s*7),2.2,boot);
            ball(shoulder+X*6,2.5,2.5,2.5,gold);
            ball(hips+V{-3,s*14.,-2},5.2,3,5.7,leather);
            ball(hips+V{-3,s*17.,-1},.97,.97,.97,gold);
        }
        // Cape and embroidered hems.
        V cape=torso-X*14;
        auto hem=[&](int j,double t){
            double h=sin(j*2.73);
            double length=heavy?59:archer?37:51;
            if(stag())length-=abs(j-4)<=1?20:2;
            if(rose())length-=10*abs(cos(j*pi*.5));
            if(regiment=="pike"||regiment=="reed")length-=abs(h*12);
            if(regiment=="falcon"||regiment=="river")length+=18-abs(j-4)*4;
            if(regiment=="hill")length+=13;
            return cape+V{h*1.6-t*(13+lean+run*12+b*4), (j-4)*(3.8+.75*t)+a*4*t,3-t*length+t*(h*2+run*6)};
        };
        for(int j=0;j<8;j++){
            quad(hem(j,0),hem(j+1,0),hem(j+1,1),hem(j,1),j%3==0?fold:team);
            rod(hem(j,1),hem(j+1,1),1.17,brass);
            if(j==0||j==7)rod(hem(j==0?0:8,0),hem(j==0?0:8,1),1.12,brass);
        }
        if(archer){
            V q=torso+V{-17,12,8},bottom=hips+V{-24,-9,1};
            pipe(bottom,q,4.5,6.3,leather);
            ring(bottom,q,.9,6.55,brass);
            for(int j=0;j<5;j++){
                V p=q+V{(j%2)*4.-2,(j/2)*2.-2,0},end=p+V{-2,8,8.+(j%3)*2.};
                rod(p,end,.8,oak);rod(mix(p,end,.63),end,1.55,ivory);
            }
        }
        if(regiment=="gate"){
            // A back board with two tower motifs and an arched gate.
            V lo=hem(4,1.16)-X*5,top=hem(4,-.15)-X*7;
            for(int s:{-1,1}){
                V side=Y*(13.*s);
                quad(top,top+side,lo+side*.86,lo,fold);
                rod(top+side,lo+side*.86,1.55,brass);
                rod(top,top+side,1.55,brass);
                V c=mix(top,lo,.3)+side*.49-X*2;
                pipe(c,c-Z*17,4,3.6,ivory,1,6);
                ring(c,c-Z*17,0,5,brass,4);
                rod(c-Z*7,c-Z*7-side*.49,1.7,ivory);
            }
        }
        // Embroidered heraldry follows the cape as it lifts during a gallop.
        V badge=hem(4,.38)-X*2;
        for(int s:{-1,1}){
            V top=hem(4,.18)-X*2,edge=hem(4+s*1.7,.36)-X*3,bottom=hem(4,.61)-X*2.4;
            rod(top,edge,1.25,gold);rod(edge,bottom,1.25,gold);
            face(edge,mix(top,badge,.65),mix(bottom,badge,.27),style==0?ivory:brass);
            if(style==1)rod(edge,edge+Y*(4*s)+Z*3,1.2,gold);
        }
        if(style==2)rod(badge+Z*7,badge-Z*10,1.17,ivory);
        ball(torso+Z*2,11.5,14,6,team);
        head(torso+Z*13+X*(2+lean*.24),n=="look"?.74:.15*a,lean*.016+(cheer?-.46:0),b*2+(run?4:0));
        V right=torso+V{11-a*6,17,-22+rest*2.5},left=torso+V{11+a*6,-15,-21.+rest};
        V dir={.77,.25,run?.39:-.53};
        if(axe||pole||throwing)dir={.38,.05,.93};
        if(pole)right=torso+V{3,17,-18+b*2};
        if(guard){
            left=torso+V{21,-6,n=="block"?3.:-6.};
            right=torso+V{4,17,-14};
            dir=pole?V{1,-.06,.16}:V{.4,.18,.89};
        }
        if(run){
            right=torso+V{15-a*3,16,-15+3*b};
            dir=pole?V{1,0,.12}:V{.94,.19,.32};
        }
        if(attacking){
            static const V arcs[3][5]={
              {{1,19,4},{-5,18,19},{29,10,4},{28,9,-9},{17,14,-16}},
              {{8,26,-6},{-2,38,3},{27,12,-5},{23,-10,-8},{14,1,-12}},
              {{8,13,-12},{-4,15,-10},{30,10,-10},{28,11,-9},{15,11,-11}}
            };
            static const V points[3][5]={
              {{.35,.23,.96},{-.58,.21,.85},{1,0,-.09},{.79,.05,-.61},{.89,.14,-.13}},
              {{.32,.84,.28},{-.53,.87,.02},{.91,.41,-.14},{.53,-.84,-.11},{.31,-.92,.14}},
              {{.97,.05,.21},{.95,.19,.06},{1,-.09,.08},{1,-.08,.1},{.88,.15,.27}}
            };
            right=torso+arcs[kind][step];
            dir=points[kind][step];
            if(pole){
                right=torso+V{strike*14-4,17.,-18.+kind*6};
                dir=V{1,kind==1?.55*(1-strike)-(step==3?.65:0):-.09,.16+.25*(kind==0)-.13*strike};
            }
            if(mounted){right=torso+V{strike*11+6,20.,-10.};dir={1.,.13,kind==2?-.28:-.19+.43*(.7-strike)};}
        }
        if(cheer||order){
            right=torso+(cheer?V{4,18,29}:V{28,12,2});dir=cheer?V{-.27,.13,.96}:V{1.,0,.16};
        }
        if(hit){right=torso+V{2,29,-14};left=torso+V{3,-31,-12};dir={.47,.86,.29};}
        if(down){right=torso+V{2,27,-22};left=torso+V{-1,-34,-16};dir={.18,.98,-.12};}
        dir=dir.unit();
        if(pole&&!shield&&!down&&!cheer&&!order)left=right+dir*21-Y*7;
        if(mounted)left=torso+V{14,-9,-19};
        if(archer){
            bool firing=attacking||ready;
            double tilt=firing?(kind==2?.29:kind==1?-.12:.065):(-.67-bend*.41);
            V arrow={cos(tilt),0,sin(tilt)};
            left=torso+V{firing?24.:14.+a*5,-10,firing?1.:-16.+6*bend};
            double span=firing?(step==0?18:step==1||ready?30:step==2?10:8):6;
            if(crossbow)span=ready||step==1?19:9;
            right=left-arrow*span+V{0,11.,2};
            if(bend)right=torso+V{12,3,-21+4*bend};
            V curve=crossbow?Y:V{-sin(tilt),.24,cos(tilt)};
            if(!firing&&!crossbow)curve=V{.58,.29,.76};
            V string=left-arrow*span;
            for(int s:{1,-1}){
                V mid=left+curve*(s*(crossbow?15:22))-arrow*(span*.12);
                V end=left+curve*(s*(crossbow?25:39))-arrow*(4+span*.36);
                pipe(left,mid,2,1.55,oak);
                pipe(mid,end,1.6,.95,brass);
                rod(end,string,.56,linen);
                ball(end,1.05,1.05,1.05,ivory);
            }
            if(crossbow){
                pipe(left-arrow*29,left+arrow*9,3.3,2.4,oak);
                rod(left-arrow*19+Z*2,left+arrow*9+Z*2,1.2,iron);
                ring(left-arrow*29,left+arrow*9,.4,3.6,brass);
            }
            if(firing&&(step<2||ready)){
                rod(string,string+arrow*37,.82,oak);
                pipe(string+arrow*35,string+arrow*41,2.2,0,rim);
            }
        }else{
            if(!throwing||!attacking||step<2)weapon(right,dir);
            if(kit=="axes")weapon(left,V{.62,-.51,attacking?-.38:.68}.unit(),true);
        }
        for(int s:{1,-1}){
            V arm=torso+lateral*(s*14.),hand=s>0?right:left;
            V bendAxis=hand-arm;
            V out=Y*(s*1.)-Z*.87-X*.55;
            V perp=(out-bendAxis.unit()*out.dot(bendAxis.unit())).unit();
            V elbow=mix(arm,hand,.5)+perp*sqrt(max(1.,16.*16.-bendAxis.dot(bendAxis)*.25));
            pipe(arm,elbow,6.3,4.45,mail?leather:fold);
            ball(arm,8.3,7.7,7.3,mail?oak:archer?leather:steel);
            if(pelt()||regiment=="reed"){
                bool wolf=regiment=="winter",grass=regiment=="reed";
                for(int j=-3;j<=3;j++){
                    V top=arm+X*(3*j)+V{-2,2.*s,8.-abs(j)};
                    V tip=top+V{-7.+a*2,8.*s,-13.-3*abs(j%3)};
                    auto tint=grass?(j%2?0x878d51:0x66633c):wolf?(j%2?ivory:steel):(j%2?leather:boot);
                    pipe(top,tip,grass?3.1:4.5,.28,tint);
                }
            }else if(stag()||regiment=="pike"||regiment=="falcon"||rose()){
                for(int j=0;j<3;j++){
                    V top=arm+V{-j*4.,(6.-j)*s,3.};
                    V tip=top+V{-13.+j*3.,s*(9.-j),8.-4*j};
                    pipe(top,tip,4.7,.3,stag()?brass:rose()?gold:regiment=="falcon"?ivory:iron);
                }
            }
            ring(arm,elbow,.26,7.62,brass,1.6);
            ring(arm,elbow,.45,6.74,iron,2.6);
            ring(arm,elbow,.58,6.28,gold,.9);
            ball(elbow,5.18,5.22,5.6,iron);
            pipe(elbow,hand,5.33,3.7,archer?leather:steel);
            ring(elbow,hand,.21,5.2,iron,1.4);
            ring(elbow,hand,.76,4.56,brass,1.6);
            ball(hand,4.35,4.26,4.82,leather);
            ball(hand+Y*(2.9*s),2.77,2.24,3.72,archer?boot:iron);
        }
        if(shield){
            V front=(guard?X-Y*.16:X*(attacking?.26:.7)-Y*.92).unit();
            buckler(left+front*6,front,kit=="tower"?31:mounted?19:23,kit=="tower"?2:style,false);
        }
    }
};

struct Frame {
    int w,h,x,y,ax,ay;
    string name;
    vector<unsigned char> data;
};
Frame capture(string key){
    int left=lx/SS-1,top=ty/SS-1,w=rx/SS-left+2,h=by/SS-top+2;
    Frame ret={w,h,0,0,N/SS/2-left,N/SS/2-top,key,{}};
    ret.data.resize(w*h*4);
    auto byte=[](double q){return uint8_t(clamp(q,0.,255.));};
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
        double r=0,g=0,b=0,t=0;
        for(int i=0;i<SS;i++)for(int j=0;j<SS;j++){
            int a=(top+y)*SS+i,l=(left+x)*SS+j;
            Pixel *s=&paint[a*N+l];
            if(s->z<-900){
                if(s[-2].z>-900||s[2].z>-900||s[-2*N].z>-900||s[2*N].z>-900){r+=10;g+=7;b+=7;t+=.71;}
                continue;
            }
            double v=1;
            for(auto k:{-2,2,2*N,-2*N})if(s[k].z>s->z+4)v-=.14;
            for(auto k:{-5,-5*N,-5*N-4})if(s[k].z>s->z+1.5)v-=.075;
            uint32_t noise=(l*0x9621140bU)^(a*0x7b7d159fU);
            double d=(int((noise>>26)&63)-32)*.63;
            t++;r+=s->r*v+d;g+=s->g*v+d;b+=s->b*v+d;
        }
        auto p=&ret.data[(y*w+x)*4];
        if(t){p[0]=byte(r/t);p[1]=byte(g/t);p[2]=byte(b/t);p[3]=byte(255*t/(SS*SS));}
    }
    for(int y=ty;y<=by;y++)for(int x=lx;x<=rx;x++)paint[y*N+x].z=-999;
    return ret;
}
int main(int argc,char** argv){
    if(argc!=4)return 2;
    for(auto& p:paint)p.z=-999;
    Character model(argv[1],atoi(argv[2]));
    vector<Frame> cells;
    auto poses=sequence();
    scale=model.mounted?.74:.88;
    for(auto& p:poses)for(int a=0;a<8;a++){
        lx=ty=N;rx=by=0;
        heading=a*pi/4;fall=sideFall=lift=0;pivot={};
        model.soldier(p);
        cells.push_back(capture(p.name));
    }
    // Shelf-pack by height, with transparent gutters for bilinear sampling.
    vector<Frame*> order;
    for(auto& f:cells)order.push_back(&f);
    stable_sort(order.begin(),order.end(),[](auto a,auto b){return a->h>b->h;});
    int x=1,y=1,row=0,w=model.mounted?2048:1536;
    for(auto f:order){
        if(x+f->w+1>w){x=1;y+=row+2;row=0;}
        f->x=x;f->y=y;row=max(row,f->h);x+=f->w+2;
    }
    int h=y+row+1;
    vector<unsigned char> pixels(w*h*4);
    cout<<"{src:'assets/levies/"<<argv[3]<<".webp',w:"<<w<<",h:"<<h<<",frames:[\n";
    for(int i=0;i<int(cells.size());i++){
        Frame &f=cells[i];
        for(int j=0;j<f.h;j++)memcpy(&pixels[((f.y+j)*w+f.x)*4],&f.data[j*f.w*4],4*f.w);
        if(i%8==0)cout<<"  ";
        cout<<f.x<<","<<f.y<<","<<f.w<<","<<f.h<<","<<f.ax<<","<<f.ay<<",";
        if(i%8==7)cout<<"\n";
    }
    cout<<"]},\n";
    uint8_t* packed;
    size_t bytes=WebPEncodeRGBA(pixels.data(),w,h,4*w,model.specialist()?79:86,&packed);
    string file="assets/levies/"+string(argv[3])+".webp";
    FILE* fp=fopen(file.c_str(),"wb");if(!fp||!bytes)return 1;
    fwrite(packed,1,bytes,fp);fclose(fp);WebPFree(packed);return 0;
}
