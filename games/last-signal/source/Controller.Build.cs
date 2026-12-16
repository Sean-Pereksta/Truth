using System;

namespace LastSignal {
    public sealed partial class ArenaPad {
        // Quick access skips unaffordable pieces. The workbench still shows the
        // full catalog and costs, including saved multi-piece blueprints.
        static readonly string[] quickBuild={
            "wall","ramp","floor","gate","window_wall","barricade","half_wall","reinforced_wall",
            "reinforced_gate","platform","bridge","balcony","screen","lean_to","fire","rain_barrel"
        };
        float placeDelay,lastPlaceX,lastPlaceY,lastPlaceZ;
        int lastProgress;
        string lastPlaced="",heldBuild="";
        void StopPlacing(){heldBuild=lastPlaced="";placeDelay=0;}

        static Recipe ReadyPiece(Game g,int direction) {
            int at=Array.IndexOf(quickBuild,g.BuildId);
            if(at<0 && direction<0)at=0;
            for(int n=1;n<=quickBuild.Length;n++){
                int i=(at+direction*n+quickBuild.Length)%quickBuild.Length;
                Recipe recipe=Survival.Find(Survival.Builds,quickBuild[i]);
                if(recipe!=null && Survival.CanMake(g.Player,recipe))return recipe;
            }
            return null;
        }

        internal static string Neighbor(Game g,int direction) {
            Recipe piece=ReadyPiece(g,direction);
            return piece==null || piece.Id==g.BuildId?"":piece.Name;
        }

        void SelectPiece(Game g,int direction) {
            StopPlacing();
            Recipe next=direction==0?Survival.Find(Survival.Builds,"wall"):ReadyPiece(g,direction);
            if(next==null || !Survival.CanMake(g.Player,next))next=ReadyPiece(g,1);
            if(next==null) { g.InputPress("Build");return; }
            if(next.Id!=g.BuildId)g.InputRecipe(next,true);
        }

        void BuildFrame(Game g,Ui ui,PadButtons held,PadButtons down,float lx,float ly,float rx,float ry,float dt) {
            g.PadMoveX=lx;g.PadMoveY=ly;g.PadLean=0;
            Look(g,rx,ry,Has(held,PadButtons.LT)?dt*.36f:dt);
            if(Has(down,PadButtons.B)){StopPlacing();g.InputCancel();return;}
            if(Has(down,PadButtons.Y)||Has(down,PadButtons.Up)){
                StopPlacing();g.InputPress("Build");ui.OpenBuildShelf(g,Has(down,PadButtons.Up));return;
            }
            if(Has(down,PadButtons.Left)||Has(down,PadButtons.Right)||Has(down,PadButtons.Down)){
                SelectPiece(g,Has(down,PadButtons.Down)?0:Has(down,PadButtons.Left)?-1:1);return;
            }
            if(Has(down,PadButtons.LB)||Has(down,PadButtons.RB)){
                StopPlacing();g.InputRotate(Has(down,PadButtons.LB)?-1:1);return;
            }
            if(Has(down,PadButtons.A)){StopPlacing();g.InputPlace(Has(held,PadButtons.LT));return;}
            if(!Has(held,PadButtons.RT)){StopPlacing();return;}
            if(Has(down,PadButtons.RT)){StopPlacing();heldBuild=g.BuildId;}
            if(heldBuild!=g.BuildId || (placeDelay-=dt)>0 || !g.GhostFits || g.Ghost==null)return;
            Prop ghost=g.Ghost;
            int progress=g.FortBlueprintProgress;
            if(lastPlaced==g.BuildId && lastProgress==progress && Math.Abs(lastPlaceY-ghost.Y)<.12f &&
                Game.Distance(lastPlaceX,lastPlaceZ,ghost.X,ghost.Z)<.28f)return;
            lastPlaced=g.BuildId;lastProgress=progress;placeDelay=.33f;
            lastPlaceX=ghost.X;lastPlaceY=ghost.Y;lastPlaceZ=ghost.Z;
            g.InputPlace(true);
        }
    }

    public sealed partial class Ui {
        internal void OpenBuildShelf(Game g,bool plans) {
            if(g.Panel!="build")return;
            Observe(g);
            Recipe item=Survival.Find(Survival.Builds,g.BuildId);
            workCategory=plans || g.FortBlueprintCount>0?"Blueprints":item!=null?Survival.RecipeCategory(item,true):"Cover";
            materialView=materialReturn="";workOffset=0;workReady=false;
            selected="workFirst";workRecipe="";
        }
        void PadBuildGuide(Game g,float cx,float cy) {
            Recipe recipe=Survival.Find(Survival.Builds,g.BuildId);
            bool plan=g.FortBlueprintCount>0;
            string title=plan?g.FortBlueprintName+"   "+g.FortBlueprintProgress+"/"+g.FortBlueprintCount:
                recipe==null?g.BuildId:recipe.Name+"   x"+Survival.RecipeCopies(g.Player,recipe,true);
            if(plan && g.Ghost!=null)recipe=Survival.Find(Survival.Builds,Arena.FortRecipeId(g.Ghost));
            string cost=recipe==null?"":recipe.Id=="fire" && g.Player.Count("firekit")>0?"1 campfire kit":recipe.CostText;
            string status=g.GhostFits?cost:g.BuildProblem;
            float y=cy+38;
            Box(cx-323,y,646,106,A(Ink,226));
            Mid(title,cx,y+7,19,Gold,true);
            string prev=ArenaPad.Neighbor(g,-1),next=ArenaPad.Neighbor(g,1);
            if(prev!="")T("‹ "+prev,cx-310,y+11,14,Muted,true);
            if(next!="")Right(next+" ›",cx+310,y+11,14,Muted,true);
            Mid(status,cx,y+32,16,g.GhostFits?Ivory:Gold,true);
            Mid("Hold RT  Build     A  Single     LT  Fine aim     LB / RB  Rotate     B  Cancel",cx,y+58,15,Ivory,true);
            Mid("D-pad left / right  Piece      Down  Wall      Up  Plans      Y  Catalog",cx,y+81,15,Muted);
        }
    }
}
