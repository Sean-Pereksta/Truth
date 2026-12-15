using System;

namespace LastSignal
{
    public sealed partial class Renderer
    {
        static void FortTrim(float x,float y,float z,float w,float h,float d)
        {
            glPushMatrix();glTranslatef(x,y,z);Box(w,h,d);glPopMatrix();
        }

        static void DrawFortVariant(Prop p)
        {
            glDisable(Texture);
            if(p.Item=="window_wall")
            {
                for(int panel=0;panel<12;panel++)
                {
                    float tone=.032f*(panel%3),x=(panel-5.5f)*.25f;
                    glColor3f(.42f+tone,.29f+tone,.18f+tone*.65f);
                    if(Math.Abs(x)>.75f)FortTrim(x,1.15f,0,.246f,2.3f,.26f);
                    else
                    {
                        FortTrim(x,.475f,0,.246f,.95f,.26f);
                        FortTrim(x,2f,0,.246f,.60f,.26f);
                    }
                }
                glColor3f(.27f,.18f,.1f);
                FortTrim(0,.89f,0,2.96f,.12f,.34f);FortTrim(0,1.76f,0,2.96f,.12f,.34f);
            }
            else if(p.Item=="screen")
            {
                glColor3f(.35f,.26f,.14f);
                for(int side=-1;side<=1;side+=2)FortTrim(side*1.41f,1.15f,0,.11f,2.3f,.11f);
                for(int panel=0;panel<8;panel++)
                {
                    float tone=.028f*(panel%2);
                    glColor3f(.32f+tone,.38f+tone,.23f+tone);
                    FortTrim((panel-3.5f)*.35f,1.14f,tone,.36f,2.22f,.045f);
                }
                glColor3f(.66f,.54f,.33f);
                FortTrim(0,2.19f,0,2.99f,.055f,.1f);
            }
            else if(p.Item=="reinforced_wall"||p.Item=="reinforced_gate")
            {
                for(int side=-1;side<=1;side+=2)
                {
                    glColor3f(.29f,.32f,.32f);
                    FortTrim(side*1.4f,1.14f,0,.17f,2.29f,.35f);
                    glColor3f(.69f,.57f,.32f);
                    for(int j=0;j<3;j++)FortTrim(side*1.4f,.28f+j*.83f,0,.20f,.095f,.38f);
                }
                if(!p.Open)
                {
                    glColor3f(.33f,.35f,.34f);
                    for(int j=0;j<2;j++)FortTrim(0,.38f+1.28f*j,0,2.72f,.12f,.34f);
                }
            }
            else if(p.Item=="bridge"||p.Item=="platform"||p.Item=="balcony")
            {
                for(int side=-1;side<=1;side+=2)
                {
                    if(p.Item=="platform")glColor3f(.35f,.37f,.33f);
                    else glColor3f(.62f,.43f,.23f);
                    FortTrim(side*1.38f,.10f,0,.14f,.16f,3);
                    if(p.Item=="bridge")
                    {
                        glColor3f(.79f,.67f,.41f);
                        for(int n=-2;n<=2;n++)FortTrim(side*1.38f,.1f,n*.55f,.18f,.19f,.065f);
                    }
                }
            }
            else if(p.Item=="half_wall")
            {
                glColor3f(.49f,.33f,.18f);
                FortTrim(0,.97f,0,p.W,.08f,.31f);
            }
            White();
        }

        static void DrawShelterFrame(float width)
        {
            // The paid windbreak carries a lashed ridge and two bare, sloping rafters.
            glDisable(Texture);
            for(int side=-1;side<=1;side+=2)
            {
                float x=side*width*.34f;
                glColor3f(.40f,.29f,.17f);
                glPushMatrix();glTranslatef(x,.84f,0);Box(.09f,1.68f,.09f);glPopMatrix();
                glColor3f(.57f,.43f,.26f);
                glPushMatrix();glTranslatef(x,.81f,.48f);glRotatef(-31,1,0,0);Box(.075f,1.88f,.075f);glPopMatrix();
                glColor3f(.75f,.62f,.38f);
                glPushMatrix();glTranslatef(x,1.58f,0);glRotatef(12,0,0,1);Box(.14f,.075f,.16f);glPopMatrix();
            }
            glColor3f(.46f,.34f,.21f);
            glPushMatrix();glTranslatef(0,1.61f,0);Box(width*.76f,.08f,.09f);glPopMatrix();
            White();
        }

        static void Segment(float x1,float y1,float z1,float x2,float y2,float z2)
        {
            glVertex3f(x1,y1,z1);glVertex3f(x2,y2,z2);
        }

        // Only draw a short piece of each adjoining grid line. The targeted socket
        // stays readable from below without laying a persistent grid over the arena.
        static void DrawFortGuide(Prop p,float red,float green,float blue,float intensity=1f)
        {
            bool deck=p.Model=="floor",slope=p.Model=="ramp";
            bool wall=p.Model=="wall"||p.Model=="gate"||p.Model=="barricade";
            if(!deck&&!slope&&!wall)return;
            float x=p.W*.5f,z=p.D*.5f,h=p.H;
            glLineWidth(1.5f);
            glColor4f(red,green,blue,.87f*intensity);
            glBegin(Lines);
            if(slope)
            {
                Segment(-x,0,-z,-x,h,z);Segment(x,0,-z,x,h,z);
                Segment(-x,h,z,x,h,z);
                // Direction of travel is visible from either end.
                float tip=z*.45f,tipY=h*.725f+.036f;
                float tail=-z*.35f,tailY=h*.325f+.036f;
                Segment(0,tailY,tail,0,tipY,tip);
                float back=tip-.38f,backY=tipY-.38f*h/p.D;
                Segment(0,tipY,tip,-.24f,backY,back);
                Segment(0,tipY,tip,.24f,backY,back);
            }
            else
            {
                Segment(-x,h,-z,x,h,-z);Segment(x,h,-z,x,h,z);
                Segment(x,h,z,-x,h,z);Segment(-x,h,z,-x,h,-z);
                for(int side=-1;side<=1;side+=2)
                for(int end=-1;end<=1;end+=2)
                {
                    float a=x*side,b=z*end;
                    if(wall)Segment(a,0,b,a,h,b);
                    else if(p.FortLevel>0)Segment(a,0,b,a,-.20f,b);
                }
            }
            if(deck)
            {
                glColor4f(red,green,blue,.43f*intensity);
                for(int side=-1;side<=1;side+=2)
                for(int end=-1;end<=1;end+=2)
                {
                    float a=x*side,b=z*end;
                    Segment(a,h,b,a+.38f*side,h,b);Segment(a,h,b,a,h,b+.38f*end);
                }
            }
            glEnd();
        }

        void DrawBuildPreview(Game g)
        {
            if(g.Panel!="" || g.Mode!="match" || g.Player==null || !g.Player.Alive)return;
            if(g.FortBlueprintPreviews.Length>0)
            {
                foreach(FortBlueprintPreview part in g.FortBlueprintPreviews)
                {
                    if(part.Complete || part.Piece==null)continue;
                    if(part.Next)DrawBuildSupport(part.Support);
                    DrawGhost(part.Piece,part.Fits,part.Next);
                }
                return;
            }
            if(g.Ghost==null)return;
            DrawBuildSupport(Arena.PreviewSupport(g,g.Ghost));
            DrawGhost(g.Ghost,g.GhostFits);
        }

        static void DrawBuildSupport(Prop piece)
        {
            if(piece==null || piece.Removed)return;
            glDisable(Fog);glDisable(Light);glDisable(Texture);
            Alpha();glDepthMask(0);
            glPushMatrix();
            glTranslatef(piece.X,piece.Y+.04f,piece.Z);glRotatef(piece.Yaw*Deg,0,1,0);
            DrawFortGuide(piece,1,.76f,.29f);
            glPopMatrix();
            glLineWidth(1);glDepthMask(1);glDisable(Blend);glEnable(Fog);glEnable(Light);
        }

        void DrawFortFalls(Game g)
        {
            foreach(FortFall fall in g.FortFalls)
            {
                Prop p=fall.Piece;
                float age=g.Clock-fall.Start;
                if(age<0||age>1.12f||!Visible(g,p.X,p.Z,4,104))continue;
                float pivot=Math.Max(.08f,p.H*.5f),drop=Math.Max(.10f,p.Y-fall.FloorY);
                float travel=Bound(.06f+(float)Math.Sqrt(drop*.15f),.22f,.95f);
                float progress=Bound(age/travel,0,1),after=Math.Max(0,age-travel);
                if(after>.13f)continue;
                float angle=p.X*.72f+p.Z*.49f+p.Y*.28f;
                float lean=progress*progress,roll=(p.Model=="floor"?18:40)*lean;
                float surface=fall.FloorY+(1-lean)*drop-after*3.8f;
                glPushMatrix();
                glTranslatef(p.X+.17f*lean*C(angle),surface+pivot,p.Z+.17f*lean*S(angle));
                glRotatef(roll,C(angle),0,S(angle));
                glTranslatef(-p.X,-p.Y-pivot,-p.Z);
                DrawProp(p,g.Clock);
                glPopMatrix();
            }
        }
    }
}
