// Bake each hero from a jointed model. Share the depth buffer, material library,
// mesh primitives and frame capture with the regular troops.
#define main levyBaker
#include "levies.cpp"
#undef main
#include <array>
struct Court {
    string name,kit;
    uint32_t dye,shade,trim;
    array<int,9> crest;
};
const Court houses[]={
 {"wolf","blade",0x66b4df,0x215276,rim,{257,387,455,511,365,255,124,56,16}},
 {"lion","blade",0xd43a30,0x8a1721,gold,{273,443,511,254,187,238,124,56,16}},
 {"dragon","blade",0x9958de,0x491e70,0xff8a45,{3,151,254,481,112,222,439,35,1}},
 {"stag","maul",0xf1bc33,0x77531d,coal,{257,325,387,238,56,254,108,56,16}},
 {"rose","glaive",0x6abd4e,0x225330,ivory,{56,186,495,455,471,455,495,186,56}},
 {"sun","spear",0xf2852c,0xb63c21,gold,{16,186,124,238,455,238,124,186,16}},
 {"kraken","axes",0x219c93,0x115653,gold,{56,124,238,254,56,254,341,341,146}},
 {"falcon","crossbow",0x7298e2,0x314472,rim,{257,387,455,495,254,124,56,40,68}},
 {"flayed","blade",0xe3768b,0x822038,coal,{387,455,238,124,56,124,238,455,387}},
 {"bridge","crossbow",0x91b1c9,0x3d607b,ivory,{325,455,455,455,511,511,455,455,455}},
 {"bear","axe",0x59a26a,0x19472d,ivory,{68,170,170,16,124,254,511,495,198}},
 {"fish","blade",0x3f90c4,0x153a66,0xf8bc7a,{0,28,318,507,511,511,318,28,0}},
 {"frog","spear",0x91b438,0x334a1c,gold,{198,495,387,254,56,124,254,198,387}},
 {"beacon","maul",0xa6a7df,0x4f448b,0xffbe3d,{8,56,124,56,254,108,124,254,511}},
 {"huntsman","bow",0xa46434,0x413422,0xcbecac,{1,3,7,12,24,48,224,448,416}},
 {"bone","club",0xe5cda0,0x634426,ivory,{124,254,511,291,291,495,238,84,84}}
};
struct Hero {
  Court c;
  string id,kit;
  uint32_t primary,shadow,accent,armor;
  bool wild,archer,pole,twoHanded;
  Hero(Court court):c(court),id(c.name),kit(c.kit),primary(c.dye),shadow(c.shade),accent(c.trim){
    wild=id=="bone"||id=="bear"||id=="wolf";
    archer=kit=="bow"||kit=="crossbow";
    pole=kit=="glaive"||kit=="spear";
    twoHanded=id=="dragon"||id=="flayed"||id=="bear"||kit=="maul"||kit=="club"||id=="rose"||id=="frog";
    armor=id=="lion"||id=="sun"?brass:id=="dragon"||id=="kraken"||id=="flayed"?iron:wild||id=="frog"||id=="huntsman"?leather:steel;
  }
  template<typename Surface> void badge(Surface p){
    for(int i=0;i<9;i++)for(int j=0;j<9;j++)if(c.crest[i]&(256>>j))
      quad(p(j,i),p(j+1,i),p(j+1,i+1),p(j,i+1),accent);
  }
  void helmet(V p,double yaw,double tilt,double motion){
    V f=X*cos(yaw)+Y*sin(yaw),r=Y*cos(yaw)-X*sin(yaw);
    V h=Z*cos(tilt)+f*sin(tilt);
    f=f*cos(tilt)-Z*sin(tilt);
    auto at=[&](double x,double y,double z){return p+f*x+r*y+h*z;};
    bool hood=id=="frog"||id=="huntsman";
    bool braid=id=="sun"||id=="bear";
    uint32_t skin=id=="sun"||id=="kraken"?0xb9734b:0xf0ab78;
    uint32_t mane=id=="wolf"||id=="bone"?linen:id=="bear"||id=="fish"?0xad5227:id=="lion"?gold:0x422a25;
    body(p,f*8.7,r*7.3,h*11,skin);
    body(at(-4,0,1),f*7.4,r*9.2,h*12.3,mane);
    if(!braid&&!hood)body(at(4,0,-6),f*5.3,r*6.4,h*(wild?9:5.8),mane);
    body(at(9,0,-.5),f*1.85,r*1.6,h*2.8,skin);
    for(double s:{-1.,1.}){
      body(at(7.7,s*3,2),f*1.2,r*2.45,h*1.05,coal);
      ball(at(8.8,s*3,2),.56,.56,.5,ivory);
      if(braid)for(int i=0;i<7;i++)ball(at(-2-i*.45,s*(7.6+i*.5),3-i*3.2),2.5,2.3,2.4,i==5?gold:mane);
    }
    body(at(-1,0,6),f*11,r*10.5,h*8.3,hood?shadow:armor);
    if(hood){
      pipe(at(-4,0,8),at(-16,0,14),8,.4,primary);
      for(double s:{-1.,1.})pipe(at(2,s*8,6),at(-4,s*9,-12),4.1,4.8,primary);
      if(id=="frog")for(double s:{-1.,1.})ball(at(5,s*6,11),3.6,3.4,3.4,accent);
      else for(int i=0;i<3;i++)pipe(at(-3,6,10),at(-21+i*4,11,15+i*5),2.75,.3,i==1?ivory:primary);
      return;
    }
    pipe(at(0,0,3.6),at(0,0,7),11,11.2,accent);
    pipe(at(0,0,3.1),at(0,0,4.2),11.3,11.4,iron);
    for(double s:{-1.,1.}){
      V a=at(0,s*8,7);
      if(id=="stag"){
        V b=at(-4,s*18,16),m=at(-7,s*17,29);
        pipe(a,b,3,2.3,brass);pipe(b,m,2.3,.8,gold);pipe(b,at(5,s*11,21),2,.2,ivory);
        pipe(mix(b,m,.35),at(-11,s*25,24),1.7,.2,ivory);
      }else if(id=="wolf"||id=="bear"){
        if(id=="wolf")pipe(a,at(-1,s*10,22),5.4,.2,steel);
        else ball(at(-3,s*8,13),5.4,4.9,5.2,mane);
        for(int j=0;j<4;j++)pipe(at(-3,s*8,4-2*j),at(-8-j*2,s*12,3-4*j),3,.3,mane);
      }else if(id=="falcon"||id=="dragon"||id=="fish"){
        for(int j=0;j<4;j++)pipe(a+f*(j*1.9),at(-20+j*6,s*(14-j*.7),14+j*4),3.4,.3,
            id=="dragon"?j%2?primary:iron:j%2?accent:rim);
      }else if(id=="bone"||id=="kraken"){
        V b=at(0,s*17,11);pipe(a,b,4.1,2.9,ivory);
        pipe(b,at(8,s*19,id=="bone"?26:-4),3,.1,id=="bone"?ivory:brass);
      }else if(id=="bridge"){
        pipe(a,at(0,s*8,17),4,3.5,steel,1,5);
        for(int i:{-1,1})pipe(at(i*2,s*8,16),at(i*2,s*8,20),1.6,1.4,ivory);
      }else if(id=="sun"){
        for(int j=0;j<=3;j++)pipe(at(0,s*8,7),at(-3,s*(19-j*5),8+6*j),2.3,.2,gold);
      }else if(id=="lion"){
        for(int i=-1;i<2;i++)pipe(at(i*6,s*(i?6:9),6),at(i*7,s*(i?7:11),i?17:22),3.7,.1,gold);
      }else if(id=="flayed")pipe(a,at(8,s*13,21),3.5,.1,iron);
      else if(id=="rose"){
        for(int j=0;j<5;j++)ball(at(-1+cos(j*1.26)*4,s*10,10+sin(j*1.26)*4),3,2.8,3,0xc43348);
        ball(at(-1,s*13,10),2.8,2.2,2.8,gold);
      }
    }
    if(id=="beacon"){
      pipe(at(0,0,13),at(0,0,18),3.5,5,brass);
      for(int j=-1;j<=1;j++)pipe(at(j*2,0,18),at(j*3-4-motion,0,29-abs(j)*4),3.2,.2,j?0xf55c21:0xffda5c);
    }
    if(id=="dragon"||id=="flayed"||id=="beacon"||id=="stag"){
      pipe(at(1,0,-8),at(1,0,.9),7,9.3,armor);
      for(double s:{-1.,1.})rod(at(10,0,1.5),at(8,s*6,1.5),1.5,coal);
      for(int i=-2;i<=2;i++)rod(at(10-i*i*.18,i*1.8,-.5),at(8.5-i*i*.2,i*1.8,-6),.55,coal);
    }
    ball(at(10.4,0,6.2),1.8,1.95,1.9,primary);
  }
  void flag(V hand,V axis,double curl,bool planted){
    V low=hand-axis*(planted?hand.z/axis.z:46.);
    V top=low+axis*145;
    rod(low,top,1.82,oak);
    rod(low+Y*.9,top+Y*.9,.52,brass);
    for(double k:{.01,.11,.28,.51,.74,.95,.99})ring(low,top,k,2.35,gold,1.65);
    ball(top,3.65,3.65,3.65,brass);
    pipe(top+axis*2,top+axis*11,3.2,.2,gold);
    V drift=V{-.9,.44,0}.unit(),side=Y*.9+X*.44;
    auto cloth=[&](double u,double v){
      double roll=sin(u*7+v*1.1+curl)*u;
      return top+drift*(u*43)-axis*(5+v*35+u*6+roll*2+max(0.,v-.82)*(4-4*cos(u*4*pi))*5)+side*(roll*6);
    };
    for(int i=0;i<18;i++){
      double x=i/18.,y=(i+1)/18.;
      for(int j=0;j<4;j++){
        double a=j/4.,b=(j+1)/4.;
        quad(cloth(x,a),cloth(y,a),cloth(y,b),cloth(x,b),j==3||i==0||i==17?shadow:primary);
      }
      for(double edge:{0.,1.})rod(cloth(x,edge),cloth(y,edge),1.14,gold);
    }
    badge([&](double j,double i){return cloth(.17+j*.07,.06+i*.08)+side*(rotate(side).z<0?-1.05:1.05);});
  }
  void pose(string n){
    bool flagMode=n.rfind("carry",0)==0||n=="kneel"||n=="plant"||n=="raise"||n=="forge";
    bool moving=isdigit(n.back())&&n.rfind("load",0)!=0,fast=n.rfind("run",0)==0;
    double march=moving?(n.back()-'0')*pi/2:0;
    bool gone=n=="down"||n=="carryDown",dying=gone||n=="fall"||n=="carryFall";
    bool hit=n=="hit"||n=="carryHit",guard=n=="guard"||n=="carryGuard"||n=="block"||n=="brace";
    bool tired=n=="tired"||n=="carryTired",command=n=="command"||n=="carryCommand";
    bool rally=n=="rally"||n=="carryRally",victory=n=="victory"||n=="carryVictory";
    bool breath=n=="breath"||n=="carryBreathe",watch=n=="watch"||n=="carryWatch";
    bool prep=n=="wind"||n=="carryWind"||n=="sweepWind",blow=n=="strike"||n=="sweepStrike"||n=="carryStrike";
    bool recover=n=="recover"||n=="carryRecover"||n=="sweepRecover",sweep=n.rfind("sweep",0)==0;
    bool kneel=n=="kneel"||n=="plant"||n=="forge";
    bool loading=n.rfind("load",0)==0;
    double crouch=loading?(n=="load0"?9:n=="load1"?18:n=="load2"?13:n=="load3"?6:1):0;
    double movement=moving?sin(march):0,liftLeg=moving?cos(march):0;
    double tilt=(fast?10:0)+(blow?9:prep?-4:hit?-12:guard?5:tired?13:kneel?7:crouch*.65);
    double lunge=blow?7:recover?4:prep?-4:hit?-5:0;
    if(dying){fall=gone?1.52:.79;pivot=Z*46;lift=gone?13:42;}
    V hips={lunge,0,48+abs(liftLeg)*4-guard*4-tired*3+victory*3-kneel*21-crouch+breath*1.1};
    V neck=hips+V{tilt,0,29-tilt*tilt*.013+breath*1.6};
    double torsion=movement*.19+(sweep?(blow?-.58:prep?.62:-.32):lunge*-.034);
    V lateral=Y*cos(torsion)-X*sin(torsion);
    for(double s:{1.,-1.}){
      V hip=hips+Y*(s*6);
      double swing=s*movement,up=max(0.,s*liftLeg);
      V foot={swing*(fast?20:14)+s*(4-lunge*1.6+guard*5),s*(9+guard*2),4.5+up*(fast?14:9)};
      V knee=mix(hip,foot,.51)+X*(5+up*7+guard*4+crouch*.69);
      if(kneel){foot={s*21,s*11,4};knee={s<0?-3.:20.,s*11,s<0?5.:24.};}
      pipe(hip,knee,7,5,iron);ball(knee,6,6,6,armor);
      pipe(knee,foot,5.6,3.9,boot);pipe(knee+X*2,foot+X*1.6,4.8,3.3,armor);
      ring(knee,foot,.12,6.2,brass,2);ring(knee,foot,.76,4.9,brass);
      ball(foot+X*3,8.6,4.35,4.35,boot);ball(foot+X*4-Z*3,8,4.4,1.6,coal);
    }
    auto hem=[&](int j,double d){
      double wave=sin(1.74*j+march+breath);
      return neck+V{-12.-d*(14+tilt+fast*12+movement*4)+wave*2.1,(j-6)*(3.1+d*.67)+movement*d*4,
        3.-d*(kneel||dying?36.:tired?54:64)+wave*d*3+d*fast*10};
    };
    for(int j=0;j<12;j++){
      quad(hem(j,0),hem(j+1,0),hem(j+1,1),hem(j,1),j%4==0?shadow:primary);
      rod(hem(j,1),hem(j+1,1),1.44,accent);
      if(j==0||j==11)rod(hem(j?12:0,0),hem(j?12:0,1),1.3,brass);
      double a=j*pi/6,b=a+pi/6;
      V a1=hips+V{cos(a)*17+movement*sin(a)*5,sin(a)*20,-19.+kneel*7};
      V b1=hips+V{cos(b)*17+movement*sin(b)*5,sin(b)*20,-19.+kneel*7};
      quad(hips+V{10*cos(a),13*sin(a),5},hips+V{10*cos(b),13*sin(b),5},b1,a1,j%2?primary:shadow);
      rod(a1,b1,.95,gold);
    }
    badge([&](double j,double i){double f=.18+i*.046;return hem(6,f)-X*4+Y*((j-4.5)*2.8);});
    pipe(hips,neck,11,15,armor,1.26);
    body(mix(hips,neck,.68),X*13,lateral*18,Z*12,armor);
    for(int j=0;j<3;j++)ring(hips,neck,.15+j*.12,13+j*.83,iron,2.2);
    pipe(hips,hips+Z*6,12.1,12.6,boot,1.35);
    ball(hips+X*12+Z*3,2.3,4,3,gold);
    ball(neck+Z*2,14,18,6,shadow);
    for(double s:{1.,-1.}){
      V a=neck+lateral*(s*16.);
      rod(a+X*4,neck+V{14,0,-14},1.3,gold);
      if(wild)for(int z=0;z<6;z++)pipe(a+V{8.-3*z,0,8},a+V{7.-3*z,9*s,-6.-(z%2)*4},5.2,1,id=="wolf"?linen:id=="bear"?hair:ivory);
      ball(a+X*8,2.65,3,3,gold);
    }
    ball(neck+V{14,0,-14},2.8,4,4,accent);
    helmet(neck+V{1+tilt*.25,0,14},watch?.96:movement*.15,tilt*.018-victory*.46,2*liftLeg);
    V right=neck+V{13-movement*7,18,-21.+breath*2},left=neck+V{12+movement*7,-18,-19.};
    V dir=pole||kit=="axe"||kit=="maul"||kit=="club"?V{.36,.09,.92}:V{.79,.23,-.52};
    if(guard||n=="lower"){
      right=neck+V{5,18,-11};left=neck+V{22,-10,n=="block"?4.:-4.};
      dir=pole?V{1,0,n=="lower"?.52:.13}:V{.34,.2,.94};
    }
    if(prep){right=neck+(sweep?V{-3,36,3}:V{1,19,21});dir=sweep?V{-.31,.96,.1}:V{-.5,.16,.89};}
    if(blow){right=neck+(sweep?V{26,-7,-4}:V{29,11,2});dir=sweep?V{.8,-.64,-.07}:V{.99,.06,-.11};}
    if(recover){right=neck+(sweep?V{17,-7,-10}:V{24,9,-11});dir=sweep?V{.34,-.88,-.14}:V{.74,.12,-.63};}
    if((pole||twoHanded)&&!flagMode&&(prep||blow||recover)){
      right=neck+V{lunge*1.4,15.,pole?-13.:blow?-4.:prep?14.:-10.};
      if(pole)dir=V{1,sweep?(prep?.48:-.47):.01,blow?.08:.32};
    }
    if(tired)dir={.4,.25,-.87};
    if(command){right=neck+V{28,12,1};dir={1,.04,.11};}
    if(victory||rally){right=neck+(victory?V{3,21,29}:V{15,21,17});dir=victory?V{-.24,.08,.93}:V{.32,.28,.86};}
    if(hit||dying){right=neck+V{0,30,-16};left=neck+V{1,-31,-15};dir={.28,.92,.11};}
    dir=dir.unit();
    if(flagMode){
      left=neck+V{13.+liftLeg*3,-19.,-14.+movement*3+(rally?17:victory?23:n=="raise"?11:0)};
      V shaft=V{-.06-movement*.06,.02,1}.unit();
      if(kneel){
        left=neck+V{19,-10,-1};shaft=Z;right=neck+V{21,1,-16};
        if(n=="kneel"){
          shaft=V{-.19,.08,1}.unit();
          left=neck+V{14,-12,8};
          right=left-shaft*23+Y*3;
        }else if(n=="plant"){
          left=neck+V{21,-8,-11};
          right=left+Z*20+Y*3;
        }else if(n=="forge"){
          right=neck+V{10,18,8};
          Character("maul",0).weapon(right,V{.32,.14,.93}.unit());
        }
      }
      if(dying)left=neck+V{-4,-24,-11};
      flag(left,shaft,march+breath*1.8+(victory||watch?2.8:0),kneel);
      if(n=="raise")right=left-Z*22+Y*4;
      if(!kneel&&n!="raise")Character(id=="bone"||id=="kraken"||id=="bear"?"axe":id=="stag"||id=="beacon"?"maul":"blade",1).weapon(right,dir);
    }else if(archer){
      bool bow=kit=="bow",aimed=prep||blow||n=="aim"||command||n=="load4";
      V f=V{1.,0.,aimed?.055:loading?-.58:victory?.82:-.25}.unit();
      left=neck+V{aimed?26.:15.,-10,aimed?0.:victory?16.:-13.};
      double pull=aimed&&!blow?(bow?31:19):7;
      right=left-f*pull+V{0,11.,2};
      if(loading&&n!="load4")right=neck+V{5+crouch*.4,9,-19+crouch*.65};
      V curve=bow?V{-f.z,.1,f.x}:Y;
      for(double s:{-1.,1.}){
        V a=left+curve*(s*(bow?23:14))-f*3;
        V b=left+curve*(s*(bow?38:27))-f*(4+pull*.39);
        pipe(left,a,2.4,1.8,oak);pipe(a,b,1.9,.7,brass);rod(b,left-f*pull,.57,ivory);
      }
      if(!bow){pipe(left-f*27,left+f*9,4,2.6,oak);rod(left-f*21+Z*3,left+f*10+Z*3,1.3,steel);}
      if(aimed&&!blow){rod(left-f*pull,left+f*6,.78,oak);pipe(left+f*6,left+f*11,2.,0.,rim);}
      pipe(hips-X*16,neck+V{-17,11,14},5,6.7,boot);
      for(int j=0;j<4;j++)rod(neck+V{-17.+j*2,11.,11.},neck+V{-20.+j*2,15.,19.+(j%2)*4},1.5,linen);
    }else{
      if(twoHanded&&!dying&&!hit)left=right+dir*(pole?17:11)-Y*6;
      Character(kit,1).weapon(right,dir);
      if(id=="dragon"||id=="flayed")pipe(right+dir*11,right+dir*58,id=="dragon"?4.4:5.8,.1,rim,.58,4);
      if(id=="kraken")Character(kit,1).weapon(left,V{.53,-.61,blow?-.45:.62}.unit());
      if(id=="wolf"||id=="lion"||id=="fish"||id=="sun"){
        V front=guard?X:V{.67,-.75,0},side=V{-front.y,front.x,0};
        V p=left+front*8;
        double r=id=="sun"?16:21;
        for(int j=0;j<16;j++){
          auto edge=[&](double i){return p+side*(r*cos(i*pi/8))+Z*(r*sin(i*pi/8)*(id=="sun"?1.:1.19));};
          face(p+front*3,edge(j),edge(j+1),j%2?primary:shadow);
          rod(edge(j),edge(j+1),1.3,gold);
        }
        badge([&](double j,double i){return p+front*3.2+side*((j-4.5)*r*.142)+Z*((4.5-i)*r*.16);});
      }
    }
    for(double s:{-1.,1.}){
      V joint=neck+lateral*(s*16),hand=s>0?right:left,axis=hand-joint,out=Y*s-Z*.85-X*.6;
      V elbow=mix(joint,hand,.5)+(out-axis.unit()*axis.unit().dot(out)).unit()*sqrt(max(1.,17.*17.-axis.dot(axis)*.25));
      pipe(joint,elbow,7.1,5.4,shadow);
      ball(joint,9,9,8,armor);ring(joint,elbow,.29,8.8,brass,2.25);
      ball(elbow,5.7,5.7,5.7,iron);
      pipe(elbow,hand,6,4,armor);
      ring(elbow,hand,.21,6.55,iron,1.7);ring(elbow,hand,.81,4.97,gold,2.5);
      ball(hand,5,5,5,boot);
    }
  }
};
int main(int argc,char** argv){
  if(argc<4)return 2;
  auto c=houses[atoi(argv[1])];
  Hero hero(c);
  const int count=argc-3;
  int w=0,h=0;
  vector<Frame> cells;
  for(auto& p:paint)p.z=-999;
  for(int a=0;a<8;a++)for(int n=0;n<count;n++){
    lx=ty=N;rx=by=0;heading=a*pi/4;fall=sideFall=lift=0;pivot={};scale=.67;
    hero.pose(argv[n+3]);
    auto f=capture(argv[n+3]);
    w=max(w,f.w+4);h=max(h,f.h+4);cells.push_back(move(f));
  }
  int W=w*count,H=h*8;
  vector<unsigned char> pixels(W*H*4);
  cout<<"  "<<c.name<<":["<<w<<","<<h<<",[";
  for(int i=0;i<count*8;i++){
    auto& f=cells[i];
    int x=clamp(w/2-f.ax,2,w-2-f.w),y=clamp(h-12-f.ay,2,h-2-f.h);
    int ax=x+f.ax,ay=y+f.ay;
    if(ax<0||ay<0||ax>=w||ay>=h)return 3;
    if(i%count==0)cout<<"\n    ";
    cout<<ax*256+ay<<",";
    for(int j=0;j<f.h;j++)memcpy(&pixels[4*((i/count*h+y+j)*W+i%count*w+x)],f.data.data()+j*f.w*4,f.w*4);
  }
  cout<<"\n  ]],\n";
  uint8_t* data;
  auto bytes=WebPEncodeRGBA(pixels.data(),W,H,W*4,86,&data);
  string file=string(argv[2])+"/hero-"+c.name+".webp";
  auto fp=fopen(file.c_str(),"wb");
  if(!fp||!bytes)return 4;
  if(fwrite(data,1,bytes,fp)!=bytes)return 5;
  fclose(fp);WebPFree(data);
}
