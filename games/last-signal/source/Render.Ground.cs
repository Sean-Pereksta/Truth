using System;
using System.Runtime.InteropServices;

namespace LastSignal
{
    public sealed partial class Renderer
    {
        // Local texture and planting use the same world grid on every client.
        // They never touch the match RNG, prop list, or collision data.
        uint grain;
        readonly uint[,] cover=new uint[Arena.MapCount,5];

        static uint Scramble(int x,int z){
            unchecked {
                uint n=(uint)x*0x9e3779b9u+(uint)z*0x85ebca6bu;
                n=(n^(n>>16))*0x7feb352du;
                n=(n^(n>>15))*0x846ca68bu;
                return n^(n>>16);
            }
        }
        static float NoiseTap(int x,int z,int count){
            return (Scramble(x&(count-1),z&(count-1))&65535)/65535f;
        }
        static float Tile(float u,float v,int count){
            float x=u*count,z=v*count;
            int i=(int)Math.Floor(x),j=(int)Math.Floor(z);
            float a=Ease(x-i),b=Ease(z-j);
            return Mix(Mix(NoiseTap(i,j,count),NoiseTap(i+1,j,count),a),
                Mix(NoiseTap(i,j+1,count),NoiseTap(i+1,j+1,count),a),b);
        }
        void BuildGrain(){
            int n=Math.Min(256,maxTex);
            byte[] pixels=new byte[n*n*4];
            for(int j=0;j<n;j++)for(int i=0;i<n;i++){
                float u=i/(float)n,v=j/(float)n;
                float graininess=Tile(u,v,16)*.31f+Tile(u,v,32)*.24f+Tile(u,v,64)*.18f+
                    Tile(u,v,128)*.17f+NoiseTap(i,j,n)*.10f;
                float crease=Tile(u,v,32)-Tile(u-1f/n,v-1f/n,32);
                int at=4*(j*n+i);
                byte value=(byte)Bound(127.5f+89*(graininess-.5f)+68*crease,67,184);
                pixels[at]=pixels[at+1]=pixels[at+2]=value;pixels[at+3]=255;
            }
            glGenTextures(1,out grain);Bind(grain);Filter(true);
            GCHandle pin=GCHandle.Alloc(pixels,GCHandleType.Pinned);
            try{
                for(int level=0;;level++){
                    glTexImage2D(Texture,level,4,n,n,0,0x80E1,0x1401,pin.AddrOfPinnedObject());
                    if(n==1)break;
                    int half=n/2;
                    for(int z=0;z<half;z++)for(int x=0;x<half;x++){
                        int i=8*(z*n+x),dst=4*(z*half+x);
                        byte gray=(byte)((pixels[i]+pixels[i+4]+pixels[i+4*n]+pixels[i+4*n+4]+2)/4);
                        pixels[dst]=pixels[dst+1]=pixels[dst+2]=gray;
                    }
                    n=half;
                }
            }finally{pin.Free();}
        }
        void BuildGroundDetails(){
            BuildGrain();
            for(int map=0;map<Arena.MapCount;map++)for(int type=0;type<5;type++){
                Random rng=new Random(731+map*71+type*953);
                cover[map,type]=OpenList();
                if(type==0)SmallStones(map,rng);
                else Meadow(map,type,rng);
                glEndList();
            }
        }
        static void SmallStones(int map,Random rng){
            JointPoint rock=map==1?J(.64f,.39f,.23f):map==2?J(.59f,.65f,.68f):map==4?J(.79f,.69f,.49f):J(.44f,.41f,.34f);
            glBegin(Quads);
            for(int n=0;n<5;n++){
                float x=(float)rng.NextDouble()*.57f-.28f,z=(float)rng.NextDouble()*.45f-.225f;
                float size=.035f+(float)rng.NextDouble()*.112f;
                JointPoint c=J(x,0,z),top=c+J(.12f*size,.49f*size,0);
                for(int k=0;k<6;k++){
                    float a=k*Tau/6,b=(k+1)*Tau/6;
                    JointPoint edge=J(size*C(a),-.037f,size*.69f*S(a)),next=J(size*C(b),-.037f,size*.69f*S(b));
                    JointPoint r=top+edge*.48f,t=top+next*.48f;
                    GearFace(rock*(.78f+.18f*C(a)),c+edge,r,t,c+next);
                    GearFace(rock,top,t,r,top);
                }
            }
            glEnd();
        }
        static void Meadow(int map,int type,Random rng){
            bool wet=type==4;
            JointPoint leaf=map==1?J(.71f,.54f,.25f):map==2?J(.44f,.53f,.45f):
                map==3?J(.34f,.56f,.23f):map==4?J(.38f,.65f,.32f):J(.48f,.62f,.23f);
            if(type==2)leaf=leaf*.81f+J(.09f,.04f,.018f);
            if(wet)leaf=J(.52f,.61f,.25f);
            JointPoint petal=map==1?J(1,.43f,.16f):map==3?J(.77f,.60f,.99f):map==4?J(1,.36f,.31f):J(1,.86f,.56f);
            glBegin(Triangles);
            for(int n=0;n<(wet?20:15);n++){
                float a=2.399963f*n,ux=C(a),uz=S(a),t=(float)rng.NextDouble();
                float distance=(float)rng.NextDouble()*.22f;
                float height=(.09f+t*.24f)*(wet?2.31f:map==2?.68f:1);
                float bend=(.11f+.17f*t)*(wet?.61f:1),width=type==2?.046f:.021f;
                float y0=wet?-.31f:-.072f;
                JointPoint start=J(ux*distance,y0,uz*distance);
                JointPoint knee=J(ux*(distance+.30f*bend),.64f*height,uz*(distance+.30f*bend));
                JointPoint tip=J(ux*(distance+bend),height,uz*(distance+bend)),edge=J(-uz*width,0,ux*width);
                JointPoint light=leaf*(.75f+.27f*t),shade=leaf*.41f;
                glNormal3f(-ux*.53f,1,-uz*.53f);
                GearColor(shade);GearVertex(start-edge);GearVertex(start+edge);
                GearColor(light);GearVertex(knee+edge*.78f);
                GearColor(shade);GearVertex(start-edge);
                GearColor(light);GearVertex(knee+edge*.78f);GearVertex(knee-edge*.78f);
                GearVertex(knee-edge*.78f);GearVertex(knee+edge*.78f);
                GearColor(light*1.18f);GearVertex(tip);
            }
            glEnd();
            if(type==3||wet){
                for(int i=0;i<3;i++){
                    float x=i==1?.11f:-.068f,z=i==0?.11f:-.052f;
                    JointPoint center=J(x,(wet?.69f:.35f)+(i-1)*.058f,z);
                    GearTube(J(x,wet?-.25f:-.06f,z),center,.008f,.005f,leaf,4);
                    if(wet)GearTube(center,center+J(0,.121f,0),.022f,.016f,J(.43f,.27f,.14f),6);
                    else{
                        glBegin(Triangles);glNormal3f(0,1,0);
                        for(int k=0;k<5;k++){
                            float a=k*Tau/5;
                            GearColor(Brass);GearVertex(center);
                            GearColor(petal);GearVertex(center+J(.049f*C(a),.015f,.049f*S(a)));
                            GearVertex(center+J(.052f*C(a+1),.018f,.052f*S(a+1)));
                        }
                        glEnd();
                    }
                }
            }
        }

        static void FineSurface(float x,float z){
            float y=Arena.Height(x,z);
            UV(x*.69f-z*.27f,z*.69f+x*.27f,x,y+.025f,z);
        }
        void DrawGroundDetails(Game g){
            float cx=g.CamX,cz=g.CamZ;
            int cellX=(int)Math.Floor(cx/2),cellZ=(int)Math.Floor(cz/2);
            // Multiplicative grain gives the existing materials fine relief.
            // Match terrain diagonals and skip the separate concentric paving.
            glDisable(Fog);glDisable(Light);glDepthMask(0);Bind(grain);
            glEnable(Blend);glBlendFunc(0x0306,0x0300);White();
            glBegin(Triangles);
            for(int j=cellZ-11;j<=cellZ+11;j++)for(int i=cellX-11;i<=cellX+11;i++){
                int x=2*i,z=2*j;
                if((x+1)*(x+1)+(z+1)*(z+1)<24*24||!Visible(g,x+1,z+1,2,19))continue;
                FineSurface(x,z);FineSurface(x,z+2);FineSurface(x+2,z+2);
                FineSurface(x,z);FineSurface(x+2,z+2);FineSurface(x+2,z);
            }
            glEnd();glDisable(Blend);glDepthMask(1);glDisable(Texture);glEnable(Light);glEnable(Fog);
            int map=Arena.Variant;
            for(int j=cellZ-19;j<=cellZ+19;j++)for(int i=cellX-19;i<=cellX+19;i++){
                uint seed=Scramble(i,j);
                float x=i*2+.14f+(seed&255)*.0067f,z=j*2+.14f+((seed>>8)&255)*.0067f;
                if(x*x+z*z<23*23||!Visible(g,x,z,1,36))continue;
                float y=Arena.Height(x,z),depth=Arena.Surface(x,z,false)-y;
                if(depth>.22f||Math.Abs(y-Arena.Height(x+.4f,z))>.19f||Math.Abs(y-Arena.Height(x,z+.4f))>.19f)continue;
                float rnd=((seed>>16)&255)/255f,track=Arena.Path(x,z);
                float patch=S(x*.39f+z*.22f)*C(z*.52f-x*.32f);
                bool wet=depth>-.42f;
                if(!wet&&rnd>(map==2?.33f:map==1?.46f:.67f)+.33f*patch-.68f*track)continue;
                int type=wet?4:rnd<.12f||track>.56f?0:((seed>>22)&7)==5?3:((seed>>26)&1)==0?1:2;
                float dx=x-cx,dz=z-cz,d=dx*dx+dz*dz;
                float scale=(.43f+.86f*((seed>>24)&255)/255f)*Ease((1296-d)/697f);
                if(scale<.045f)continue;
                glPushMatrix();glTranslatef(x,y,z);
                if(type>0)glRotatef(4.6f*S(g.Clock*1.91f+x*.36f-z*.13f),.2f,0,1);
                glRotatef((seed&1023)*.352f,0,1,0);glScalef(scale,scale,scale);
                glCallList(cover[map,type]);glPopMatrix();
            }
            White();Bind(paint);
        }
    }
}
