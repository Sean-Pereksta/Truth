using System;

namespace LastSignal
{
    public static partial class Arena
    {
        static readonly string[] marshNames={"Cornucopia Plaza","Cypress Reach","The Drowned Fen","Lantern Slough","Heron Flats"};
        static readonly string[] coastNames={"Cornucopia Plaza","Saltwind Cliffs","Pearl Shoal","Breaker Head","Palmstrand"};
        static string[] ShoreSites(int id){return id==3?marshNames:coastNames;}
        static float Tide(bool flood){return Variant==3?(flood?-.09f:-.44f):(flood?-.10f:-.64f);}
        static float SwimLine(Game g,Actor a){return Tide(g.Flood)-(a.Crouch?.77f:1.12f);}

        // Match the browser's coastline, intersecting channels and landmark pads.
        // The host samples this profile on the full-resolution native terrain grid.
        static readonly float[,] islands={
            {-109,41,55,11},{45,-128,42,6},{97,-35,44,1.15f},{-91,-88,36,4},
            {-40,140,37,3},{54,137,29,1.3f},{139,58,31,6},{94,94,36,3},
            {14,-134,24,.6f},{-148,-21,33,2},{-54,-134,31,3.4f}
        };
        static readonly float[,] marshTowns={
            {-65,-20,.1f,.3f},{69,18,.05f,1.4f},{-99,71,.18f,.32f},
            {31,-107,0,-1},{-30,73,.1f,.26f},{84,110,.2f,1}
        };
        static readonly float[,] coastTowns={
            {-105,31,11,.27f},{87,-26,.1f,-1.4f},{32,107,-.46f,.52f},
            {-26,-76,6,.72f},{-64,83,1,-1.2f},{92,94,2,0}
        };
        static float[,] Towns(){return Variant==3?marshTowns:coastTowns;}
        static float ShoreHeight(float x,float z,float r,float path)
        {
            if(r<24)return 0;
            float noise=Sin(.085f*x+.041f*z)*Cos(.067f*z)+.51f*Sin(.14f*z-.054f*x);
            float y;
            if(Variant==3)
            {
                float cut=Math.Min(Math.Abs(z+14*Sin(x*.064f)-4),Math.Abs(x-18*Cos(z*.049f)+40));
                y=-1.65f+Smooth(1.5f,14,cut)*(2.03f+1.33f*noise)+.54f*path;
            }
            else
            {
                float margin=r+9*Sin(z*.068f)+12*Sin(x*.041f+z*.022f);
                float cliffs=Smooth(36,94,-x)*(9+noise*1.5f);
                y=-3.1f+(1-Smooth(73,107,margin))*(5.3f+1.67f*noise+cliffs);
                for(int i=0;i<islands.GetLength(0);i++)
                {
                    float radius=islands[i,2],dx=x-islands[i,0],dz=z-islands[i,1];
                    if(Math.Abs(dx)>radius*1.1f||Math.Abs(dz)>radius*1.1f)continue;
                    float edge=Distance(dx,dz)/radius;
                    if(edge<1.10f)y=Math.Max(y,-3.1f+(islands[i,3]+3.1f)*(1-Smooth(.18f,1.1f,edge))+.35f*noise);
                }
            }
            y*=Smooth(24,46,r);
            float[,] sites=Towns();
            for(int i=0;i<sites.GetLength(0);i++)
            {
                float dx=x-sites[i,0],dz=z-sites[i,1];
                if(dx*dx+dz*dz<841)y+=(sites[i,2]-y)*(1-Smooth(14,29,Distance(dx,dz)));
            }
            return y;
        }
        static bool InTown(float x,float z)
        {
            float[,] sites=Towns();
            for(int i=0;i<sites.GetLength(0);i++)
                if(Distance(x-sites[i,0],z-sites[i,1])<15)return true;
            return false;
        }

        static void TownPart(Game g,FortFrame pad,string model,float x,float y,float z,int quarter)
        {
            float px,pz;pad.World(x,z,out px,out pz);
            RoutePart(g,model,px,pad.Y+y,pz,pad.Yaw+quarter*QuarterTurn);
            g.Props[g.Props.Count-1].Label="Timber "+model;
        }
        static void TimberHall(Game g,FortFrame pad,bool broken)
        {
            // A pass-through ground floor and two exterior climbs to the gallery.
            for(int side=-1;side<=1;side+=2)
            {
                for(int j=-1;j<=1;j++){
                    if(!broken||j!=0)TownPart(g,pad,"wall",side*4.5f,0,j*3,1);
                    if(j!=0)TownPart(g,pad,"wall",3*j,0,side*4.5f,0);
                }
                TownPart(g,pad,"ramp",3*side,0,-6*side,side==1?0:2);
                TownPart(g,pad,"barricade",side*4.45f,Story,0,1);
            }
            for(int u=-1;u<=1;u++)for(int v=-1;v<=1;v++){
                if(broken&&u==0&&v==0)continue;
                TownPart(g,pad,"floor",3*u,Story-DeckThickness,3*v,0);
            }
            Decor(g,"stove",pad.X,pad.Z,1,pad.Yaw);
        }
        static void TimberPier(Game g,FortFrame pad)
        {
            for(int j=-3;j<=3;j++){
                TownPart(g,pad,"floor",0,Story-DeckThickness,3*j,0);
                if(j%2==0){
                    TownPart(g,pad,"wall",0,0,3*j,0);
                    for(int side=-1;side<=1;side+=2)
                        TownPart(g,pad,"barricade",1.45f*side,Story,3*j,1);
                }
            }
            TownPart(g,pad,"ramp",0,0,-12,0);
            TownPart(g,pad,"ramp",0,0,12,2);
        }
        static void ShoreSettlements(Game g)
        {
            float[,] sites=Towns();
            for(int i=0;i<sites.GetLength(0);i++)
            {
                var pad=new FortFrame{X=sites[i,0],Z=sites[i,1],Y=sites[i,2],Yaw=sites[i,3]};
                if(i==(Variant==3?2:0))Decor(g,"watchtower",pad.X,pad.Z,1,pad.Yaw);
                else if(i==1||i==(Variant==3?0:2))TimberPier(g,pad);
                else if(i==5)Decor(g,Variant==3?"aqueduct":"sand_arch",pad.X,pad.Z,1,pad.Yaw);
                else TimberHall(g,pad,i==3);
                float x,z;pad.World(7,-5,out x,out z);
                Decor(g,"spring",x,z,1,pad.Yaw);
                pad.World(7,-3,out x,out z);
                Prop pack=new Prop{X=x,Z=z,Y=Height(x,z)+.02f,Yaw=pad.Yaw,
                    Kind="pack",Model="pack",Item="pack",Label="Travel provisions"};
                pack.Bag["meal"]=1;pack.Bag["branch"]=3;pack.Bag["fiber"]=3;Register(g,pack);
                pad.World(-8,4,out x,out z);
                Decor(g,"ruin",x,z,.76f,pad.Yaw+.27f);
            }
            if(Variant==4)Decor(g,"sand_arch",14,-134,1.45f,.45f);
        }
        static void PopulateShore(Game g,Random rng)
        {
            ShoreSettlements(g);
            bool marsh=Variant==3;
            for(int d=1;d<=4;d++){
                for(int i=0;i<2;i++){
                    float x,z;
                    PolarSite(d,33+d+i*3,i==0?-8:8,out x,out z);
                    Decor(g,i==0?"spring":"stove",x,z,1,WorldYaw(rng));
                }
                for(int n=0;n<(marsh?460:660);n++)
                {
                    float f=Rand(rng,28,195),x,z;
                    PolarSite(d,f,Rand(rng,-f*.98f,f*.98f),out x,out z);
                    if(x*x+z*z>201*201||InTown(x,z)||Path(x,z)>.64f)continue;
                    float depth=Water(x,z),p=Rand(rng,0,1);
                    if(depth>.09f){
                        if(depth<.58f)Decor(g,marsh?"reed":"shore_rocks",x,z,Rand(rng,.76f,1.1f),WorldYaw(rng));
                        continue;
                    }
                    if(!OpenBiomeSite(g,x,z,.86f))continue;
                    string item=marsh?(p<.22f?"oak":p<.39f?"birch":p<.55f?"rock":p<.70f?"bush":p<.82f?"rushes":p<.93f?"reed":"grass"):
                        (p<.28f?"pinon":p<.40f?"oak":p<.49f?"boulder":p<.67f?"rock":p<.78f?"yucca":p<.90f?"bush":"grass");
                    Decor(g,item,x,z,Rand(rng,.73f,1.24f),WorldYaw(rng));
                }
                BiomeSupplies(g,rng,d);BiomeAnimals(g,rng,d);
            }
        }
    }
}
