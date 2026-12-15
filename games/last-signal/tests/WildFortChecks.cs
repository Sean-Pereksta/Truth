using System;
using LastSignal;

internal static class WildFortChecks
{
    static void Check(bool ok,string label) { if(!ok)throw new Exception(label); }
    static void Stock(Actor actor)
    {
        foreach(string id in new[]{"branch","fiber","cloth","scrap"})actor.Add(id,100);
    }
    static Game Scene()
    {
        Game g=new Game{Mode="match",Player=new Actor()};
        g.Actors.Add(g.Player);Stock(g.Player);
        return g;
    }
    static void StandAtPiece(Game g,string which)
    {
        Prop p=g.Ghost; Actor a=g.Player;
        for(int radius=2;radius<=3;radius++)for(int i=0;i<24;i++)
        {
            float theta=(float)Math.PI*i/12;
            a.X=p.X-radius*(float)Math.Sin(theta);a.Z=p.Z-radius*(float)Math.Cos(theta);
            a.Y=Arena.Ground(g,a.X,a.Z);a.Yaw=theta;
            if(!Arena.CanStand(g,a.X,a.Y,a.Z))continue;
            Survival.PreviewBlueprint(g);
            if(g.GhostFits)return;
        }
        throw new Exception(which+" / "+Arena.FortRecipeId(p)+" no valid approach: "+g.BuildProblem);
    }
    static void Template(FortBlueprint template)
    {
        Game g=Scene();Actor a=g.Player;
        Check(template.Count<=8,"Snapshot cannot carry "+template.Name);
        Check(Survival.ChooseBuild(g,template.Id)&&g.GhostFits,template.Name+" starts: "+g.BuildProblem);
        for(int i=0;i<template.Count;i++)
        {
            if(i>0)StandAtPiece(g,template.Id);
            string model=template.Parts[i].Model;
            Check(Arena.FortRecipeId(g.Ghost)==model,"Preview changed variant "+model);
            Check(Survival.Place(g,true),template.Id+" cannot place "+i+": "+g.BuildProblem);
            if(i==0)
            {
                Survival.Cancel(g);
                Check(Survival.HasSavedBlueprint(g,template),"Lost plan "+template.Name);
                Check(Survival.ChooseBuild(g,template.Id)&&g.FortBlueprintProgress==1,"Resume "+template.Name);
            }
        }
        Check(g.BuildId==""&&!Survival.HasSavedBlueprint(g,template),"Incomplete "+template.Name);
        foreach(var item in template.Needs)
            Check(a.Count(item.Key)==100-item.Value,template.Name+" cost differs for "+item.Key);
        foreach(var p in g.Props)if(p.Kind=="structure")Check(Arena.HasFortSupport(g,p),"Floating "+p.Label);
        if(template.Id=="blueprint_tower")
        {
            Prop ramp=g.Props.Find(p=>p.Model=="ramp"&&p.FortLevel==0);
            a.X=ramp.X;a.Z=ramp.Z-2;a.Y=0;
            for(int step=0;step<110;step++)
            {
                Arena.Move(g,a,0,.1f);Arena.StepVertical(g,a,1f/30);
            }
            Check(a.Y>4.55f,"Upper lookout is unreachable. Height "+a.Y+" z "+a.Z);
            Arena.HitStructure(g,g.Props.Find(p=>p.Model=="ramp"&&p.FortLevel==1),1000);
            Check(g.Props.TrueForAll(p=>p.FortLevel<2||p.Removed),"Upper deck survived loss of support");
        }
    }
    static void Hosted()
    {
        var game=new Game();
        game.StartOnlineRound(new[]{"Host","Visitor"},73119,0,1,1,false);
        game.Countdown=0;
        foreach(Prop p in game.Props)p.Removed=true;
        foreach(Actor actor in game.Actors)if(actor.Id>1)actor.Alive=false;
        game.AliveCount=2;
        Actor guest=game.Actors[1];guest.X=guest.Y=guest.Z=0;Stock(guest);
        game.ApplyOnlineInput(1,new OnlinePlayerInput{Sequence=1,Actions={"build:reinforced_wall","repeat","repeat"}});
        Check(guest.Count("branch")==98&&guest.Count("scrap")==98,"Incorrect hosted repeat debit");
        Check(game.BuildId=="","Guest affected host build selection");
        Prop wall=game.Props.Find(p=>!p.Removed&&Arena.FortRecipeId(p)=="reinforced_wall");
        Check(wall!=null&&wall.MaxHP==190,"Hosted reinforced wall lost its durability");
        guest.X+=3;
        game.ApplyOnlineInput(1,new OnlinePlayerInput{Sequence=2,Actions={"repeat"}});
        Check(guest.Count("scrap")==96,"Guest lost chained recipe");
        guest.X=-6;
        game.ApplyOnlineInput(1,new OnlinePlayerInput{Sequence=3,Actions={"cancel","build:blueprint_refuge","repeat"}});
        game.WithOnlineSeat(1,g=>Check(g.FortBlueprintProgress==1&&g.FortBlueprintLocked,"Guest blueprint failed "+g.BuildProblem));
        Check(guest.Count("scrap")==94,"Hosted blueprint charged base cost");
    }
    static void Window()
    {
        Game g=Scene();
        Prop pane=Survival.Build(g,g.Player,"window_wall",0,2,0);
        Check(pane!=null&&pane.MaxHP==82&&Arena.Clear(g,0,1.35f,0,0,1.35f,4),"Opening blocked");
        Check(!Arena.Clear(g,0,.9f,0,0,.9f,4),"Sill missing");
        Check(!Arena.Clear(g,1,1.35f,0,1,1.35f,4),"Frame missing");
        Check(!Arena.CanStand(g,0,0,2),"Walked through the window");
    }
    static int Main()
    {
        try
        {
            Arena.Select(0);
            Check(FortBlueprint.All.Count>=11,"Missing blueprints");
            foreach(FortBlueprint t in FortBlueprint.All)Template(t);
            Hosted();Window();
            Console.WriteLine("Passed "+FortBlueprint.All.Count+" fort plans, traversal, support loss and hosted costs.");
            return 0;
        }
        catch(Exception ex) { Console.Error.WriteLine(ex); return 1; }
    }
}
