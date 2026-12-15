using System;
using LastSignal;

static class TraversalChecks
{
    const float Dt=1f/30;
    static void Require(bool value,string message){if(!value)throw new Exception(message);}
    static Game Scene()
    {
        var g=new Game{Mode="match"};
        g.Player=new Actor();
        g.Actors.Add(g.Player);
        g.Player.Add("branch",30);g.Player.Add("fiber",30);
        return g;
    }

    static void Climb(string model,float height,float depth,float distance)
    {
        Game g=Scene();
        var a=g.Player;
        Arena.Register(g,new Prop{Solid=true,Z=distance,Model=model,W=3,D=depth,H=height});
        g.Press("Jump");
        Require(Arena.Climbing(a),"Did not grab "+model);
        g.Press("Attack");
        Require(!g.Charging,"Attacked mid-vault");
        for(int i=0;i<32;i++)
        {
            g.Time+=Dt;
            Arena.StepVertical(g,a,Dt);
            Require(Arena.CanStand(g,a.X,a.Y,a.Z),"Intersected "+model);
        }
        Require(a.Stamina<100&&!Arena.Climbing(a)&&a.Z>.5f,"Traversal stalled on "+model+" z="+a.Z+" y="+a.Y);
        if(model=="barricade")Require(a.Y<.04f&&a.Z>distance+.4f,"Failed to clear barrier");
        else Require(a.Y>.6f,"Fell through "+model);
    }

    static void Ceiling()
    {
        Game g=Scene();
        Arena.Register(g,new Prop{Solid=true,Model="ruin",Z=1.1f,W=3,D=1,H=1.7f});
        Arena.Register(g,new Prop{Solid=true,Model="floor",Y=2.2f,W=3,D=3,H=.16f});
        g.Press("Jump");
        Require(!Arena.Climbing(g.Player),"Climbed through ceiling");
    }

    static void Recover()
    {
        var g=Scene();var a=g.Player;
        Arena.Register(g,new Prop{Solid=true,Model="rock",W=2.3f,D=2.3f,H=2});
        a.X=.1f;
        for(int i=0;i<26;i++){g.Time+=Dt;Arena.Move(g,a,-.05f,0);}
        Require(Arena.CanStand(g,a.X,a.Y,a.Z)&&a.X>0,"Did not recover toward open ground");
        Require(a.Stamina==100&&a.Health==100,"Recovery changed player stats");
    }

    static void Chain(string id,int count)
    {
        var g=Scene();var a=g.Player;
        if(id=="wall")a.X=-13.5f;
        if(id=="floor")g.Pitch=-.84f;
        Require(Survival.ChooseBuild(g,id),"Could not select "+id);
        for(int i=0;i<count;i++)
        {
            Require(Survival.Place(g,true),id+" repeat "+i+": "+g.BuildProblem);
            Require(!Survival.Place(g,true),"Stationary repeat placed "+id);
            Require(a.Count("branch")==29-i,"Incorrect material cost");
            if(i+1>=count)break;
            for(int j=0;j<30;j++)
            {
                g.Time+=Dt;
                Arena.Move(g,a,id=="wall"?.1f:0,id=="wall"?0:.1f);
                Arena.StepVertical(g,a,Dt);
            }
        }
        if(id=="ramp")Require(a.Y>2.3f*(count-2),"Could not walk up staircase");
    }

    static void Hosted()
    {
        var g=new Game();
        g.StartOnlineRound(new[]{"Host","Traveler"},73119,0,1,1,false);
        g.Countdown=0;
        foreach(Prop p in g.Props)p.Removed=true;
        foreach(Actor actor in g.Actors)if(actor.Id>1)actor.Alive=false;
        g.AliveCount=2;
        Actor a=g.Actors[1];a.X=-6;a.Y=a.Z=0;
        a.Add("branch",10);a.Add("fiber",10);
        g.ApplyOnlineInput(1,new OnlinePlayerInput{Sequence=1,Right=1,Actions={"build:wall","repeat","repeat"}});
        Require(a.Count("branch")==9&&g.BuildId=="","Duplicate or cross-seat placement");
        for(int i=2;i<=5;i++)
        {
            for(int j=0;j<21;j++)g.Tick(Dt);
            g.ApplyOnlineInput(1,new OnlinePlayerInput{Sequence=i,Right=i==5?0:1,Actions={"repeat"}});
            Require(a.Count("branch")==10-i,"Hosted repeat lost at "+i);
        }
        Arena.Register(g,new Prop{Solid=true,Model="ruin",X=a.X,Z=a.Z-1.1f,W=3,D=1,H=1.7f});
        g.ApplyOnlineInput(1,new OnlinePlayerInput{Sequence=6,Yaw=(float)Math.PI,Actions={"cancel","+Jump"}});
        Require(Arena.Climbing(a)&&!Arena.Climbing(g.Player),"Climb applied to wrong seat");
        for(int j=0;j<30;j++)g.Tick(Dt);
        Require(a.Y>1.55f,"Guest dropped off ledge");
    }
    static void Routes()
    {
        for(int map=0;map<Arena.MapCount;map++)
        {
            var g=new Game{ForcedSeed=710};g.Settings.ArenaId=map;g.Start(true);
            int accessible=0;
            foreach(Prop p in g.Props)
            {
                if(p.Label!="Lookout floor")continue;
                var a=g.Player;
                float dx=(float)Math.Sin(p.Yaw),dz=(float)Math.Cos(p.Yaw);
                int ramps=0;
                foreach(Prop q in g.Props)
                {
                    if(q.Label!="Lookout ramp")continue;
                    float x=q.X-p.X,z=q.Z-p.Z;
                    if(Math.Abs(x*dz-z*dx)<.1f&&x*dx+z*dz>.5f&&x*dx+z*dz<12.2f)ramps++;
                }
                float distance=ramps*3+1.5f;
                a.X=p.X+distance*dx;a.Z=p.Z+distance*dz;a.Y=Arena.Height(a.X,a.Z);a.Vertical=0;
                for(int step=0;step<(int)(distance*10);step++)
                {
                    Arena.Move(g,a,-.1f*dx,-.1f*dz);Arena.StepVertical(g,a,Dt);
                }
                Require(Math.Abs(a.Y-p.Y-p.H)<.15f&&Game.Distance(a.X,a.Z,p.X,p.Z)<.4f,
                    "Lookout blocked on "+map+" at "+p.X+"/"+p.Z+" height "+a.Y+" expected "+(p.Y+p.H));
                accessible++;
            }
            Require(accessible>0,"No lookout generated on "+map);
            Console.WriteLine("Arena "+map+" / reached "+accessible+" lookout decks");
        }
    }

    static void ShoreMaps()
    {
        for(int map=3;map<Arena.MapCount;map++)
        {
            var host=new Game();var replica=new Game();
            host.StartOnlineRound(new[]{"Host","Island guest"},73119,map,1,1,true);
            Require(host.ArenaId==map&&Arena.Variant==map,"Selection changed at startup");
            Require(host.Props.FindAll(p=>p.Model=="spring").Count>=8,"Missing freshwater");
            int deep=0;
            for(int x=-165;x<=165;x+=9)for(int z=-165;z<=165;z+=9)
                if(x*x+z*z<190*190&&Arena.Water(x,z)>1)deep++;
            Require(deep>10,"Missing channels");
            foreach(Actor a in host.Actors)
                Require(Arena.WetDepth(host,a.X,a.Z,a.Y)==0&&Arena.CanStand(host,a.X,a.Y,a.Z),"Invalid spawn");
            Require(OnlineSnapshot.Apply(replica,OnlineSnapshot.Capture(host),1)&&
                replica.ArenaId==map&&replica.Props.Count==host.Props.Count,"Joining native map failed");
            var mobile=new MobileFrames();
            Require(mobile.World(host,1,true).Length>100&&mobile.Frame(host,1,1,true).Length>100,"Empty mobile frame");
            host.Countdown=0;
            for(int step=0;step<90;step++)host.Tick(Dt);
            Require(OnlineSnapshot.Apply(replica,OnlineSnapshot.Capture(host),1),"Updating native map failed");
            Console.WriteLine("Hosted "+Arena.NameOf(map)+" / synced "+replica.Props.Count+" props");
        }
    }
    static int Main()
    {
        try
        {
            Arena.Select(0);
            Climb("rock",2.1f,3.2f,2f);
            Climb("ruin",2.3f,1,1.05f);
            Climb("barricade",1,.26f,.8f);
            Ceiling();Recover();
            Chain("wall",10);Chain("floor",5);Chain("ramp",5);
            Hosted();Routes();ShoreMaps();
            Console.WriteLine("Passed climb, vault, terrain recovery and repeat placement checks.");
            return 0;
        }
        catch(Exception e){Console.Error.WriteLine(e);return 1;}
    }
}
