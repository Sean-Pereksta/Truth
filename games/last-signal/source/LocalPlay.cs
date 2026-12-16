using System;

namespace LastSignal {
    public partial class Game {
        public bool SplitScreen,StackViews=true;
        public int FirstPad=-1,SecondPad=0;
        public readonly bool[] PadSlots=new bool[4];
        public string LocalError="";
        public bool SplitFinished { get { return SplitScreen && (Winner!=null || (!Actors[0].Alive && !Actors[1].Alive)); } }
        public bool SharedMenu { get { return SplitScreen && (SplitFinished || Panel=="pause" || Panel=="local" ||
            Panel=="settings" || Panel=="bindings" || Panel=="controller" || Panel=="padbinds"); } }
        public bool PadOnly { get { return SplitScreen && !SharedMenu && FirstPad>=0; } }
        public bool InputsReady() {
            return SecondPad>=0 && SecondPad<4 && FirstPad>=-1 && FirstPad<4 &&
                SecondPad!=FirstPad && PadSlots[SecondPad] && (FirstPad<0 || PadSlots[FirstPad]);
        }
        public void PauseLocal(string reason) {
            if(!SplitScreen || SplitFinished)return;
            LocalError=reason;
            OnlineForEachView(id=>{NeutralOnlineInput();Panel="";});
            Panel=reason==""?"pause":"local";
        }
        public void StartLocal() {
            if(!InputsReady()) {
                Panel="local";
                LocalError="Connect a different controller for each assigned slot.";
                return;
            }
            LocalError="";
            // Use the existing per-player simulation without opening a network room.
            var seats=new OnlineSeat[MaxOnlineSeats];
            seats[0]=new OnlineSeat();seats[1]=new OnlineSeat();
            StartRound(true,seats,new[]{"Player 1","Player 2"},true);
            OnlineForEachView(id=>{
                PadActive=id==1 || FirstPad>=0;
                PadConnected=PadActive;
                UpdateCamera(0);
            });
        }
    }

    public sealed partial class ArenaPad {
        internal PadState ReadSlot(int slot) {
            if(!initialized)OpenXbox();
            XboxState state;
            return slot>=0 && slot<4 && readXbox!=null && readXbox((uint)slot,out state)==0
                ? Xbox(slot,state) : new PadState();
        }
    }

    // The controller interpreters and UI cursors are independent, even with two
    // identical devices. Never fall back to the next controller during a round.
    sealed class LocalPlay : IDisposable {
        readonly ArenaPad[] input={new ArenaPad(),new ArenaPad()};
        readonly Ui second=new Ui();
        readonly PadState[] report=new PadState[4];
        bool playing;
        float discover;
        Actor lastPlayer;

        public void Poll(Game g,Ui first,ArenaPad menu,float dt,bool active) {
            bool split=g.SplitScreen && !g.SharedMenu;
            if((g.Panel=="local" && (discover-=dt)<=0) || split) {
                discover=.45f;
                for(int i=0;i<4;i++) {
                    if(split && i!=g.FirstPad && i!=g.SecondPad)continue;
                    report[i]=menu.ReadSlot(i);
                    g.PadSlots[i]=report[i].Connected;
                }
            }
            if(!split) {
                if(playing) {
                    menu.Poll(g,first,dt,false);
                    playing=false;
                }
                menu.Poll(g,first,dt,active);
                return;
            }
            if(!active || !g.InputsReady()) {
                g.PauseLocal(active?"Controller disconnected. Reassign the affected slot.":"");
                return;
            }
            if(!playing || lastPlayer!=g.Player) {
                menu.Poll(g,first,dt,false);
                lastPlayer=g.Player;
                g.OnlineForEachView(id=>{
                    input[id].Poll(g,id==0?first:second,dt,false);
                    input[id].Frame(g,id==0?first:second,new PadState(),0);
                    g.Unfocus();
                    g.PadActive=g.PadConnected=id==1 || g.FirstPad>=0;
                    g.PadMoveX=g.PadMoveY=g.PadLean=0;
                    g.PadSprint=g.PadCrouch=false;
                });
                playing=true;
            }
            bool paused=false;
            g.OnlineForEachView(id=>{
                int slot=id==0?g.FirstPad:g.SecondPad;
                if(slot>=0)input[id].Frame(g,id==0?first:second,report[slot],dt);
                if(g.Panel=="pause")paused=true;
            });
            if(paused)g.PauseLocal("");
        }

        public void Draw(Renderer renderer,Game g,Ui first,int width,int height) {
            if(!g.SplitScreen || g.SharedMenu) {
                renderer.Draw(g,width,height);
                renderer.Overlay(first.Paint(g,width,height));
                return;
            }
            g.OnlineForEachView(id=>{
                int w=g.StackViews?width:(id==0?width/2:width-width/2);
                int h=!g.StackViews?height:(id==0?height/2:height-height/2);
                int x=g.StackViews||id==0?0:width/2;
                int y=g.StackViews&&id==0?height-h:0;
                renderer.DrawLocal(g,id==0?first:second,x,y,w,h);
            });
        }
        public void Dispose() { foreach(var pad in input)pad.Dispose();second.Dispose(); }
    }

    public sealed partial class Ui {
        string SlotName(Game g,int slot) {
            return slot<0?"Keys + mouse":"Pad "+(slot+1)+(g.PadSlots[slot]?"":" (off)");
        }
        void LocalSetup(Game g) {
            Backdrop(true);
            float x=sw*.08f,y=sh*.11f,w=565,t=y+100;
            Header("Split screen","Two local players and 22 bots. Last survivor wins.",x,y);
            Field("localFirst","Player 1",SlotName(g,g.FirstPad),x,t,w);
            Field("localSecond","Player 2",SlotName(g,g.SecondPad),x,t+51,w);
            Field("layout","Layout",g.StackViews?"Stacked":"Side by side",x,t+102,w);
            if(!g.SplitScreen){
                Field("arena","Arena map",Arena.NameOf(g.Settings.ArenaId),x,t+153,w);
                Field("difficulty","Opponent skill",Diff(g.Settings.Difficulty),x,t+204,w);
            }
            T("Use XInput controllers. Match the pad numbers to Windows slots.",x,t+266,16,Muted);
            T(g.LocalError!=""?g.LocalError:g.InputsReady()?"Ready to play":"Select two different connected inputs.",x,t+297,17,Gold,true);
            Action("localStart",g.SplitScreen?"Resume match":"Start split screen",x,t+340,w,48,true);
            Action(g.SplitScreen?"leave":"back",g.SplitScreen?"Return to title":"Back",x,t+400,240,42);
            PadHelp(g,"Left / right  Change      A  Select      B  Back");
        }
        void LocalResults(Game g) {
            Backdrop(true);
            float x=sw*.10f,y=sh*.18f;
            Header(g.Winner==null?"Both players eliminated":g.Winner.Name+" wins","SPLIT SCREEN",x,y);
            for(int i=0;i<2;i++){
                Actor a=g.Actors[i];
                T(a.Name+"    /    #"+Math.Max(1,a.Placement)+"    /    "+a.Kills+" eliminations",x,y+112+55*i,23,i==0?Gold:Ivory,true);
            }
            Action("localStart","Play again",x,y+265,332,50,true);
            Action("leave","Return to title",x,y+328,332,45);
        }
        bool LocalAction(Game g,string id,int step) {
            switch(id) {
                case "local":g.LocalError="";g.Panel="local";break;
                case "localFirst":g.FirstPad=(g.FirstPad+1+step+5)%5-1;break;
                case "localSecond":g.SecondPad=(g.SecondPad+step+4)%4;break;
                case "layout":g.StackViews=!g.StackViews;break;
                case "localStart":
                    if(g.SplitScreen && g.Panel=="local" && !g.SplitFinished){
                        if(g.InputsReady()){g.LocalError="";g.Panel="";}
                        else g.LocalError="Connect a different controller for each assigned slot.";
                    } else g.StartLocal();
                    return true;
                default:return false;
            }
            g.LocalError="";selected=id;return true;
        }
    }
}
