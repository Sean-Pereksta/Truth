// The same orthographic camera, metal shaders, depth buffer, ambient occlusion
// and 3x supersampling as the foot, cavalry and hero kits.
#define RIG_FRAME_SIZE 536
#define main levyBaker
#include "levies.cpp"
#undef main
#include <array>
#include <fstream>
#include <iomanip>
namespace drake {
using Dye=uint32_t;
constexpr Dye scales=0x503f55,basalt=0x292134,plum=0x903946,claret=0x982332,
    ember=0xff5422,ruby=0xd7271d,belly=0xc16b3f,edge=0xaa724a,cream=0xffdfae;
constexpr int COLS=30;

Dye shade(Dye a,Dye b,double f){
    f=clamp(f,0.,1.);
    Dye out=0;
    for(int shift:{0,8,16})out|=int(((a>>shift)&255)*(1-f)+((b>>shift)&255)*f)<<shift;
    return out;
}
V bez(V a,V b,V c,double t){return mix(mix(a,b,t),mix(b,c,t),t);}
void hook(V a,V b,V c,double radius,Dye base=oak,Dye tip=ivory){
    V from=a;
    for(int j=1;j<=4;j++){
        double t=j*.25;
        V p=bez(a,b,c,t);
        pipe(from,p,radius*(1.25-t),radius*(1.0-t),shade(base,tip,t),1,7);
        from=p;
    }
}
// A ridged plate has a raised central keel, two bevels and a pointed free end.
void plate(V p,V u,V v,V n,Dye mat,Dye trim){
    V a=p-u*.57,b=p+v-u*.08,c=p+u,d=p-v-u*.08,k=p+n;
    face(a,b,k,mat);face(k,b,c,trim);face(a,k,d,mat);face(k,c,d,trim);
}
struct Rig{
    double beat=0,rest=0,attack=0,heat=0,wind=0,hit=0,dead=0,falling=0;
    V jaw;
    Rig(int col){
        if(col==0)rest=1;
        if(col>=1&&col<=12)beat=(col-1)*pi/6;
        if(col==13){beat=1.2;wind=1;}
        if(col>=14&&col<=25){
            beat=(col-14)*pi/6;
            attack=heat=1;
        }
        if(col==26){beat=5.9;attack=.26;}
        if(col==27){beat=2;hit=1;}
        if(col>=28){dead=col==29?1:.56;rest=dead;falling=col==28?1:0;}
    }
    double z()const{return 42-13*rest-18*dead+2*sin(beat-.8)-4*attack;}
    // Two arm joints and five digits drive a continuous, cambered sail.
    // Outer fingers lag behind the wrist, especially at stroke reversal.
    void wing(double sign){
        double sweep=sin(beat),tip=sin(beat-.64),folded=rest*.87;
        V root={11,sign*8,z()+6};
        V elbow={-4-9*folded,sign*(24-9*folded),z()+17+7*sweep-11*dead};
        V wrist={14+7*cos(beat)-22*folded,sign*(48-31*folded),z()+23+24*sweep+13*folded-20*dead};
        V joint={-10,sign*7,z()+1};
        V tips[]={{5+12*cos(beat-.48),sign*(92-12*tip*tip),z()+21+46*tip},
          {-29,sign*(78-7*tip*tip),z()+17+38*tip},
          {-46,sign*57,z()+10+30*tip},{-51,sign*35,z()+3+19*tip},
          {-44,sign*18,z()-4+11*tip},{-21,sign*6,z()+3}};
        V foldedTips[]={{-57,sign*22,z()+16},{-54,sign*21,z()+4},{-50,sign*19,z()-3},
          {-45,sign*16,z()-8},{-35,sign*13,z()-6},{-21,sign*6,z()+3}};
        for(int j=0;j<=5;j++){
            tips[j]=mix(tips[j],foldedTips[j],rest);
            tips[j].z+=dead*(j==0?-19:-6);
            if(dead)tips[j].y*=1+dead*(.6+.21*j);
        }
        // The scalloped trailing edge stretches between the finger ends.
        auto point=[&](int j,double u,double v){
            V a=mix(tips[j],tips[j+1],v);
            V p=mix(wrist,a,u);
            const double arc=sin(pi*v),flat=1-folded;
            p=p+(wrist-a).unit()*(arc*u*u*u*(j<3?10:6)*flat);
            p.z+=sin(pi*u)*(4.6+3.4*cos(beat))-(1.2+3*sin(pi*u))*arc*(.9+.1*sweep);
            p.x+=sin(pi*u)*3;
            return p;
        };
        for(int j=0;j<5;j++){
            for(int a=0;a<10;a++)for(int b=0;b<8;b++){
                double u=a*.1,v=b*.125;
                double glow=sin(pi*(v+.0625))*(.24+.74*u)+.055*cos(1.67*a+.68*j);
                Dye red=shade(0x6a162f,0xf94728,glow);
                if(a==9)red=shade(red,0x4b0c24,.33);
                if(a==7&&b>1&&b<6)red=shade(red,0xffb43c,.14);
                if(a==8&&b>2&&b<5)red=shade(red,0xffb43c,.26);
                if(dead)red=shade(red,basalt,.42);
                V l=point(j,u,v),r=point(j,u,v+.125),f=point(j,u+.1,v),g=point(j,u+.1,v+.125);
                quad(l,r,g,f,red);
                if(a==9)rod(f,g,.53,claret);
                if(a>2&&(b==2||b==6))rod(l,f,.16,shade(claret,ember,u*.85));
            }
            for(int k=0;k<10;k++){
                V a=point(j,k*.1,0),b=point(j,(k+1)*.1,0);
                double r=(j==0?2.2:1.56)-k*.105;
                pipe(a,b,r,r-.11,basalt);
                rod(a+Z*r,b+Z*(r-.12),.38,j==0?brass:edge);
                if(j==0&&k%2==1){
                    pipe(a,b,r+.57,r-.1,iron);
                    ring(a,b,.1,r+.75,brass,.84);
                    hook(a,a+X*3+Z*2,a+X*4+Z*3,.89);
                }
            }
            V claw=tips[j],dir=(claw-point(j,.9,0)).unit();
            hook(claw-dir*2,claw+dir*3,claw+dir*4-Z*(j?2:5),j?1.1:1.65);
        }
        quad(wrist,elbow,root,joint,claret);
        quad(wrist,joint,tips[5],point(4,.52,1),plum);
        pipe(root,elbow,5,3.3,scales);pipe(elbow,wrist,3.5,2.65,scales);
        for(V pt:{root,elbow,wrist})ball(pt,3.8,3.9,3.3,scales);
        hook(elbow,elbow-X*7+Z*4,elbow-X*11+Z*9,2);
        hook(wrist,wrist+X*4+Z*8,wrist+X*9+Z*8,2.3);
        ring(elbow,wrist,.77,3.5,brass,2);ring(elbow,wrist,.85,3.25,gold,.75);
        for(int j=0;j<6;j++){
            V p=mix(elbow,wrist,.07+j*.14);
            plate(p+Z*2.8,X*(-4),Y*2,Z*1.15,iron,scales);
        }
    }
    void claws(V foot,double sign,double back){
        for(int k=-1;k<=1;k++){
            V toe=foot+V{3.5+back,sign*k*2.2,-1.2};
            pipe(foot+Y*(1.85*k),toe,1.6,1.16,scales);
            hook(toe,toe+V{2.7,.5*k,.3},toe+V{3.7,1.*k,-2.6},1.18);
        }
    }
    void leg(double s,bool rear){
        double trailing=1.-rest,base=z(),stride=sin(beat+.6*s);
        V hip={rear?-12.:12.,s*8,base};
        V knee=hip+V{rear?6.:-6.,s*(4+dead*5),-11+stride-4*rear+dead*10};
        V heel=knee+V{(rear?-12.:9.)-8*trailing,2*s,-8+dead*7+1.8*stride};
        V foot=heel+V{-6*trailing+4.*rest,-s,-8+4*trailing};
        if(rest){foot.z=4+dead;heel.z=10+dead;foot.y+=s*dead*9;}
        if(rear)body(mix(hip,knee,.43),X*7,Y*5,(knee-hip)*.68,scales);
        pipe(hip,knee,rear?6:4.5,3.8,scales);
        pipe(knee,heel,3.8,2.1,plum);
        ball(knee,4,3.9,4.2,scales);
        hook(knee+Y*s*2,knee+V{-5,s*4,2},knee+V{-7,s*5,4},1.55);
        pipe(heel,foot,2.34,2.1,scales);
        ring(heel,foot,.12,2.8,brass,1.45);
        ball(foot,3.6,3.55,2.25,basalt);
        claws(foot,s,rear);
    }
    V spine(double u){
        if(u<0){
            double t=-u;
            return {-11-71*t,((10+7*rest)*sin(5*t+beat)+8*cos(4*t+beat))*t,
              z()+1-(20-12*dead)*sin(t*2.66)+t*(8*sin(beat-5*t)+5)-rest*7*t};
        }
        V start={9,0,z()+1},curve={24.-9*wind,0,z()+10+18*wind-.5*attack-7*dead};
        V end={41+9*attack-9*wind-5*hit,2*sin(beat)*u+dead*12,
            z()+15-14*attack+13*wind+6*hit+sin(beat-.6)*2-18*dead};
        return bez(start,curve,end,u)+Z*(sin(2*pi*u)*(4-attack*1.9));
    }
    void backbone(bool tail){
        int count=tail?24:12;
        for(int j=0;j<count;j++){
            double u=j/double(count),v=(j+1)/double(count),d=tail?-1:1;
            V a=spine(d*u),b=spine(d*v),axis=(b-a).unit(),side=axis.cross(Z).unit(),up=side.cross(axis);
            double r=tail?8.6-7.26*pow(u,.7):8.9-3.4*sqrt(u);
            double next=tail?8.6-7.26*pow(v,.7):8.9-3.4*sqrt(v);
            pipe(a,b,r,next,scales);
            V at=mix(a,b,.5);
            double length=tail?2.75:3.5;
            for(int k=-3;k<=3;k++){
                double t=k*pi/4;
                V n=up*cos(t)+side*sin(t),tan=side*cos(t)-up*sin(t);
                Dye m=abs(k)==3?belly:k==0?iron:plum;
                plate(at+n*(r-.32),axis*(-length*d),tan*(r*.51),n*min(1.45,r*.29),m,abs(k)==3?edge:scales);
            }
            plate(at-up*r,axis*(-length*d),side*(r*.66),up*(-.87),belly,edge);
            if(!tail||!(j%2)){
                V p=at+up*(r-.5);
                double h=tail?6.8*(1.-u)+1:5+2*u;
                hook(p,p+up*h-X*1.8,p+up*h-X*(h*.94),min(2.,r*.4),claret,cream);
            }
        }
        if(tail){
            V tip=spine(-1),back=(tip-spine(-.92)).unit(),side=Z.cross(back).unit();
            for(double s:{-1.,1.})plate(tip,back*9,side*(s*3.7),Z*2.1,claret,brass);
        }
    }
    void head(){
        V crown=spine(1);
        const double pitch=-.26-.19*attack+.28*wind-.3*dead;
        V nose={cos(pitch),0,sin(pitch)},up=Y.cross(nose)*(-1);
        auto P=[&](double x,double y,double h){return crown+nose*x+Y*y+up*h;};
        body(crown,nose*9,Y*7.45,up*8.1,scales);
        body(P(7.6,0,0),nose*10,Y*5.8,up*4.6,basalt);
        body(P(14.4,0,-.9),nose*4.8,Y*5.5,up*3.35,scales);
        const double open=1+7.2*attack+2.6*wind+2*hit;
        V lip=P(16,0,-4-open);
        V lower=(lip-P(-1,0,-3)).unit(),normal=lower.cross(Y);
        body(mix(P(-1,0,-3),lip,.5),lower*10.4,Y*5.35,normal*2.52,scales);
        body(mix(P(1,0,-2),lip,.55)+up*1.5,lower*9.6,Y*4.95,normal*1.8,heat?ember:0x731529);
        jaw=mix(P(18,0,-3),lip,.51);
        if(heat)ball(jaw,3.1,4.5,2.75,0xffbc34);
        for(double s:{-1.,1.}){
            // Twin swept horns, antlerlets, temple fans and an overhanging brow.
            V base=P(-3,s*4,5);
            hook(base,P(-11,s*9,11),P(-20,10*s,17),3.48,oak,ivory);
            hook(P(-4,6*s,3),P(-13,12*s,6),P(-17,14*s,10),2.25,brass,cream);
            for(int j=0;j<3;j++){
                V start=P(-1,5*s,3-3*j),end=P(-12+j*1.6,(11-j)*s,5-4*j);
                pipe(start,end,2.75,.1,j==1?iron:plum);
                rod(start+up*2,end,.52,brass);
            }
            V eye=P(4.45,s*6.1,2.55);
            body(eye,nose*2.8,Y*1.26,up*1.76,coal);
            if(dead<1){
                body(eye+Y*(s*.82),nose*2.25,Y*.97,up*1.19,0xff720a);
                ball(eye+Y*(s*1.58),1.14,.49,.83,0xfff1a0);
            }
            pipe(P(8,4*s,2.9),P(-3,7*s,7.45),1.1,2.1,brass);
            rod(P(7.6,4.65*s,3.64),P(-4,7.2*s,8.15),.57,gold);
            hook(P(14.1,s*3.2,1),P(14.35,s*4.3,4.3),P(12.8,s*4.1,5.9),1.5);
            ball(P(17.2,s*3.9,.3),1.6,.89,1.,coal);
            for(int j=0;j<6;j++){
                double x=5+2.21*j,y=s*(5.13-.13*j),tooth=j==1||j==5?3.5:1.95;
                pipe(P(x,y,-1.5),P(x-.65,y,-1.8-tooth),1,0,ivory);
                V b=mix(P(1,y,-3),lip+Y*y,x/17.);
                pipe(b,b+up*(j==3?3.1:1.64),.8,0,cream);
            }
        }
        plate(P(1,0,6.8),nose*10,Y*4.3,up*2.6,brass,gold);
        plate(P(-1,0,9.25),nose*4,Y*2.35,up*1.7,claret,ruby);
        hook(P(9,0,3),P(8,0,8),P(4,0,10),1.45);
    }
    void draw(){
        V ctr={0,0,z()};
        ball(ctr,22,11,11.6,scales);ball(ctr+V{5,0,-4},14,10,10,belly);
        for(int s:{-1,1}){
            wing(s);leg(s,true);leg(s,false);
            for(int i=0;i<6;i++)for(int j=0;j<4;j++){
                double a=(j-1)*.48;
                V n={0,s*cos(a),sin(a)},tan={0,-s*sin(a),cos(a)};
                V p=ctr+X*(10-i*4)+n*(sqrt(1-pow((10-i*4)/21.,2))*11.3);
                plate(p,X*(-5.25),tan*3.1,n*1.48,j==3?iron:plum,j==0?belly:scales);
            }
        }
        backbone(true);backbone(false);
        // Gilt crupper and collar repeat the house champions' armour.
        for(double x:{-10.,8.5}){
            V p=ctr+X*x;
            pipe(p-X*1.45,p+X*1.45,11.65,11.7,brass,1.07);
            ring(p-X*1.6,p+X*1.6,0.,11.95,gold,.55);
            ring(p-X*1.6,p+X*1.6,.9,11.95,gold,.55);
        }
        for(int j=0;j<6;j++){
            V p=ctr+V{9.-4*j,0,11.5};
            hook(p,p+Z*6,p+V{-6,0,8.},2.65,claret,cream);
        }
        head();
    }
};
void encode(string file,const vector<uint8_t>& data,int width,int height,double quality){
    uint8_t *out=nullptr;
    size_t bytes=WebPEncodeRGBA(data.data(),width,height,width*4,quality,&out);
    if(!bytes)throw runtime_error("Failed to encode "+file);
    ofstream writer(file,ios::binary);
    writer.write((char*)out,bytes);WebPFree(out);
    if(!writer)throw runtime_error("Failed to write "+file);
}
}
int main(int argc,char** argv){
    using namespace drake;
    if(argc!=3)return 2;
    int page=stoi(argv[2]);
    const bool hd=page>=0, mobile=page==-2;
    // Keep every pose and jaw position. Rerasterize the rig directly at
    // the smaller scale so the all-direction sheet fits a 2048 texture.
    const double pixels = hd ? 2.46 : (mobile ? 0.69 : 1.405);
    string key=hd?"dragon-detail-"+to_string(page):mobile?"dragon-flight":"dragon";
    const string out=argv[1];
    for(auto &p:paint)p.z=-999;
    vector<Frame> poses;
    vector<V> jaws;
    for(int index=0;index<(hd?4:16);index++)for(int col=0;col<COLS;col++){
        int row=hd?(page*4+index+14)%16:index;
        lx=ty=N;rx=by=0;
        heading=row*pi/8;
        scale=pixels;pivot=Z*46;
        Rig dragon(col);
        dragon.draw();
        Frame f=capture("dragon");
        f.ay+=round(pivot.z*.8879*scale);
        poses.push_back(move(f));
        jaws.push_back(rotate(dragon.jaw));
        if(hd&&row==2&&col==16){
            const Frame& portrait=poses.back();
            encode(out+"/dragon-icon.webp",portrait.data,portrait.w,portrait.h,97);
        }
    }
    // Group by height, leaving a transparent pixel on every side. Retain
    // the ground anchor even for flight poses whose feet never reach it.
    vector<Frame*> cells;
    for(auto& f:poses)cells.push_back(&f);
    stable_sort(cells.begin(),cells.end(),[](auto a,auto b){return a->h>b->h;});
    int x=1,y=1,line=0,width=mobile?2048:4096;
    for(auto f:cells){
        if(x+f->w+1>width){x=1;y+=line+2;line=0;}
        f->x=x;f->y=y;
        line=max(line,f->h);x+=f->w+2;
    }
    int height=y+line+1;
    cerr<<"Packed "<<poses.size()<<" frames at "<<width<<" x "<<height<<endl;
    if(height>width)throw runtime_error("Dragon sheet exceeds mobile texture limit.");
    vector<uint8_t> image(width*height*4);
    ofstream data(out+"/"+key+".cells");
    data<<fixed<<setprecision(2);
    data<<"// Generated by source/art/bake-dragon.sh. Each cell contains the crop, ground anchor and projected jaw.\n";
    data<<"{width:"<<width<<",height:"<<height<<",scale:"<<setprecision(12)<<1/pixels<<",cells:[\n";
    data<<setprecision(2);
    for(int i=0;i<int(poses.size());i++){
        const auto& f=poses[i];
        for(int j=0;j<f.h;j++)memcpy(&image[4*((f.y+j)*width+f.x)],&f.data[j*f.w*4],f.w*4);
        data<<"["<<f.x<<","<<f.y<<","<<f.w<<","<<f.h<<","<<f.ax<<","<<f.ay<<",["<<jaws[i].x<<","<<jaws[i].y<<"]],\n";
    }
    data<<"]}\n";
    encode(out+"/"+key+".webp",image,width,height,90);
}
