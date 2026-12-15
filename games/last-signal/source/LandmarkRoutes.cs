using System;
using System.Collections.Generic;

namespace LastSignal
{
    public static partial class Arena
    {
        // Append after ordinary drops so an identical seed retains its original
        // supply roll and landmarks. Use the existing rendered timber meshes in
        // both clients, with the same geometry and dimensions as player forts.
        static void LandmarkRoutes(Game g)
        {
            int existing=g.Props.Count;
            var nearby=new List<Prop>();
            for(int index=0;index<existing;index++)
            {
                Prop site=g.Props[index];
                bool tower=site.Model=="watchtower",arch=site.Model=="sand_arch",
                     ruin=site.Model=="aqueduct",lodge=site.Model=="signal_lodge";
                if(!tower&&!arch&&!ruin&&!lodge)continue;
                float gap=tower?1.86f:(lodge?2.1f:arch?1.03f:.80f)*site.Scale;
                float height=site.Y+(tower?6.9f:(arch?5.58f:ruin?4.71f:3.6f)*site.Scale);
                float best=float.MaxValue;
                int count=0;
                float deckX=0,deckZ=0,level=0,angle=0;
                for(int side=0;side<(tower?4:2);side++)
                for(int lane=-1;lane<=1;lane++)
                {
                    float yaw=site.Yaw+side*(tower?QuarterTurn:2*QuarterTurn),sx=Sin(yaw),sz=Cos(yaw);
                    if(tower&&lane!=0)continue;
                    float lateral=lane*(ruin?2.65f:1.55f)*site.Scale;
                    float x=site.X+(gap+HalfTile)*sx+lateral*Cos(site.Yaw);
                    float z=site.Z+(gap+HalfTile)*sz-lateral*Sin(site.Yaw);
                    for(int n=1;n<=4;n++)
                    {
                        float reach=HalfTile+n*Tile,tx=x+reach*sx,tz=z+reach*sz;
                        float floor=Height(tx,tz),top=floor+n*Story;
                        float score=Math.Abs(height-top)+Math.Abs(lane)*.05f;
                        if(score>=best||score>(tower?1.9f:lodge?1.4f:.95f))continue;
                        if(tx*tx+tz*tz>(Radius-3)*(Radius-3)||WetDepth(g,tx,tz)>.4f)continue;
                        bool clear=true;
                        for(float at=0;at<reach+.95f;at+=.30f)
                        {
                            float px=x+at*sx,pz=z+at*sz;
                            float baseY=Math.Max(floor,top-Story*Math.Max(0,at-HalfTile)/Tile);
                            if(Height(px,pz)>baseY+.25f||
                               !CanStand(g,px,baseY+.02f,pz,.85f,1.75f)){clear=false;break;}
                        }
                        if(!clear)continue;
                        // Never hide a pre-existing cache under a brace or bury
                        // a food/resource pickup at the foot of the stair.
                        Near(g,x,z,reach+2,nearby);
                        foreach(Prop item in nearby)
                        {
                            if(item.Kind!="pickup"&&item.Kind!="pack"&&item.Model!="cache")continue;
                            float u=(item.X-x)*sz-(item.Z-z)*sx,v=(item.X-x)*sx+(item.Z-z)*sz;
                            if(Math.Abs(u)<1.95f&&v> -1.95f&&v<reach+.5f){clear=false;break;}
                        }
                        if(!clear)continue;
                        best=score;count=n;deckX=x;deckZ=z;level=top;angle=yaw;
                    }
                }
                if(count==0)continue;
                float dx=Sin(angle),dz=Cos(angle);
                RoutePart(g,"floor",deckX,level-DeckThickness,deckZ,angle);
                for(int j=0;j<count;j++)
                    RoutePart(g,"ramp",deckX+dx*Tile*(j+1),level-Story*(j+1),deckZ+dz*Tile*(j+1),angle+2*QuarterTurn);
                // Two open-ended trestles brace the platform, leaving the bottom
                // accessible from either end. The ramp and rear edge stay open.
                for(int edge=-1;edge<=1;edge+=2)
                {
                    float x=deckX+dz*1.43f*edge,z=deckZ-dx*1.43f*edge;
                    float y=level-DeckThickness;
                    for(int story=0;story<6&&y>Height(x,z)+.12f;story++)
                    {y-=Story;RoutePart(g,"wall",x,y,z,angle+QuarterTurn);}
                    RoutePart(g,"barricade",x,level,z,angle+QuarterTurn);
                }
                Prop supplies=new Prop{Kind="pack",Model="pack",Item="pack",Label="Lookout provisions",
                    X=deckX+.87f*dz,Y=level+.025f,Z=deckZ-.87f*dx,Yaw=angle};
                supplies.Bag["meal"]=1;supplies.Bag["fiber"]=2;
                Register(g,supplies);
            }
        }
        static void RoutePart(Game g,string model,float x,float y,float z,float angle)
        {
            Prop piece=BuildPreview(g,model,x,z,angle);
            piece.Kind="decor";piece.Label="Lookout "+model;piece.Y=y;piece.Support=null;
            Register(g,piece);
        }
    }
}
