using System;
using LastSignal;

// Compile alongside source/*.cs with /main:LocalPlayChecks. No physical pads required.
internal static class LocalPlayChecks {
    static void Check(bool ok,string hint) { if(!ok)throw new Exception(hint); }

    [STAThread] static int Main() {
        try { Test();return 0; }
        catch(Exception e) { Console.Error.WriteLine(e);return 1; }
    }
    static void Test() {
        Game g=new Game();
        g.ForcedSeed=35131;
        g.Settings.Difficulty=3;
        g.PadSlots[0]=g.PadSlots[2]=true;
        g.FirstPad=0;g.SecondPad=0;
        Check(!g.InputsReady(),"duplicate slot");
        g.SecondPad=1;
        Check(!g.InputsReady(),"missing slot");
        g.SecondPad=2;
        g.StartLocal();
        Check(g.SplitScreen && g.HumanCount==2 && g.Actors.Count==24 && !g.NetworkMatch,"local roster");
        var p1=g.Player;
        var p2=g.Actors[1];
        Check(g.PlayerDriven(p1) && g.PlayerDriven(p2) && !g.PlayerDriven(g.Actors[2]),"ownership");
        Check(Math.Abs(p1.X+p2.X)<.01 && Math.Abs(p1.Z+p2.Z)<.01,"opposite spawns");
        using(var ui=new Ui())using(var guest=new Ui())using(var first=new ArenaPad())using(var second=new ArenaPad()) {
            g.Countdown=0;
            var neutral=new PadState{Connected=true,Name="Test pad"};
            first.Frame(g,ui,neutral,.02f);
            g.WithOnlineSeat(1,view=>second.Frame(view,guest,neutral,.02f));
            var move=neutral;move.LY=1;
            var turn=neutral;turn.RX=.9f;
            float yaw=p2.Yaw,x=p2.X,z=p2.Z;
            first.Frame(g,ui,move,.05f);
            g.WithOnlineSeat(1,view=>second.Frame(view,guest,turn,.05f));
            g.Tick(.04f);
            Check(g.Player==p1 && p1.Speed>0 && Math.Abs(Math.Abs(p1.Yaw)-Math.PI)<.01,"P1 moves without turning");
            Check(p2.X==x && p2.Z==z && Math.Abs(p2.Yaw-yaw)>.01,"P2 turns without moving");
            g.WithOnlineSeat(1,view=>{
                var pad=neutral;
                view.Player.Add("branch",6);
                view.Player.Add("fiber",6);
                Action<PadButtons> push=b=>{
                    pad.Buttons=b;
                    second.Frame(view,guest,pad,.04f);
                    second.Frame(view,guest,neutral,.04f);
                };
                push(PadButtons.Right);
                Check(view.BuildId=="wall","quick wall");
                push(PadButtons.Right);
                Check(view.BuildId=="ramp","next piece");
                push(PadButtons.Left);
                Check(view.BuildId=="wall","previous piece");
                push(PadButtons.LB);
                Check(view.BuildTurned,"rotation");
                guest.Paint(view,1280,360);
                push(PadButtons.Up);
                Check(view.Panel=="build","blueprints");
                guest.Paint(view,640,720);
                push(PadButtons.B);
                Check(view.Panel=="" && view.BuildId=="wall","catalog back to preview");
                push(PadButtons.B);
                Check(view.BuildId=="" && view.Player.Count("branch")==6,"free cancellation");
                // Find a legal position in the generated arena for an actual hold.
                for(int n=0;n<24;n++){
                    view.Player.Yaw=n*(float)Math.PI/12;
                    view.Pitch=-.6f;
                    view.RefreshOnlineCamera(0);
                    if(Survival.ChooseBuild(view,"wall") && view.GhostFits)break;
                }
                Check(view.GhostFits,"valid build site");
                second.Frame(view,guest,neutral,.04f);
                pad.Buttons=PadButtons.RT;
                for(int n=0;n<20;n++)second.Frame(view,guest,pad,.05f);
                Check(view.BuildId=="wall" && view.Player.Count("branch")==5 && view.Player.Count("fiber")==5,
                    "one charge for one stationary slot");
                second.Frame(view,guest,neutral,.04f);
                push(PadButtons.B);
                view.InputPress("Pack");
                Check(view.Panel=="pack" && view.Player==p2,"second pack");
                guest.Paint(view,640,720);
            });
            Check(g.Panel=="" && g.BuildId=="" && g.Player.Count("branch")==0,"pack and build isolation");
            ui.Paint(g,640,720);
            g.PauseLocal("Reassign controller");
            float time=g.Clock;g.Tick(.04f);
            Check(g.SharedMenu && g.Clock==time && g.PadMoveY==0,"pause");
            ui.Paint(g,1280,720);
            g.FirstPad=-1;
            Check(g.InputsReady(),"keyboard plus controller");
            g.Panel="";
            p1.Health=0;g.Tick(.04f);
            Check(!p1.Alive && p2.Alive && !g.SplitFinished && !g.SharedMenu,"survivor still playing");
            g.WithOnlineSeat(1,view=>{Check(view.Mode=="match" && view.Panel=="","P2 survives");});
            p2.Health=0;g.Tick(.04f);
            Check(g.SplitFinished && g.SharedMenu,"both eliminated");
            ui.Paint(g,1280,720);
            g.StartLocal();
            Check(g.Player!=p1 && !g.SplitFinished && g.SecondPad==2,"replay preserves devices");
            g.Menu();
            Check(!g.SplitScreen && !g.HostingOnlineRound,"leave");
        }
        Console.WriteLine("PASS Windows split screen, pad routing, UI, pause and replay");
    }
}
