using System;

namespace LastSignal
{
    public sealed partial class Renderer
    {
        // All moving parts share the same pose in model space. The first-person
        // mesh interpolates continuously, distant archers reuse compiled poses.
        struct BowMotion {
            public JointPoint Grip,Angles,Fingers,ArrowAngles;
            public float Bend;
            public bool Loaded;
        }
        float bowTime,bowBob;
        readonly uint[] bowPoses=new uint[17];
        uint brassTrim,seaGlassTrim;
        float[] bowRest,bowHalf,bowHeld,bowVertices;

        void BuildBowPoses(){
            amberArrow=ArrowMesh(J(1f,.28f,.09f));
            tealArrow=ArrowMesh(J(.10f,.90f,.81f));
            brassTrim=BowInlay(Brass,J(.11f,.36f,.39f));
            seaGlassTrim=BowInlay(EdgeSteel,J(.14f,.83f,.79f));
            if(!bowSources.TryGetValue("bow",out bowRest)||!bowSources.TryGetValue("bow_draw1",out bowHalf)||
                !bowSources.TryGetValue("bow_draw2",out bowHeld)||bowRest.Length!=bowHalf.Length||bowHalf.Length!=bowHeld.Length)return;
            bowVertices=new float[bowRest.Length];
            bowPoses[0]=models["bow"].entire;bowPoses[8]=models["bow_draw1"].entire;bowPoses[16]=models["bow_draw2"].entire;
            for(int i=1;i<16;i++)if(i!=8){
                InterpolateBow(i/16f);
                uint unused;
                bowPoses[i]=CompileStream(bowVertices,bowVertices.Length/11,false,out unused);
            }
            bowSources.Clear();
        }

        static uint BowInlay(JointPoint trim,JointPoint enamel){
            uint id=OpenList();
            glDisable(Texture);
            glMaterialfv(0x0408,0x1202,polished);glMaterialf(0x0408,0x1601,38);
            for(int side=-1;side<=1;side+=2){
                for(int line=0;line<3;line++){
                    float y=.018f+side*(.119f+.009f*line);
                    GearTube(J(0,y,.018f),J(0,y+.005f,.018f),.036f,.036f,line==1?Leather:trim);
                }
                JointPoint center=J(0,.024f+side*.174f,-.025f);
                glPushMatrix();PointTranslate(center);glRotatef(45,0,0,1);
                GearBox(J(0,0,0),.038f,.038f,.016f,trim);
                GearBox(J(0,0,-.008f),.023f,.023f,.011f,enamel);
                glPopMatrix();
            }
            glMaterialfv(0x0408,0x1202,matte);White();glEndList();
            return id;
        }

        void InterpolateBow(float bend){
            // A small negative weight on release lets the limbs spring just
            // past the neutral pose. Normals are normalized by the GL driver.
            float[] start=bend<.5f?bowRest:bowHalf,end=bend<.5f?bowHalf:bowHeld;
            float weight=bend<.5f?2*bend:2*bend-1;
            for(int i=0;i<bowVertices.Length;i++)bowVertices[i]=start[i]+weight*(end[i]-start[i]);
        }
        static JointPoint BowString(float bend){
            return J(0,.035f,bend<.5f?-.16f-.32f*bend:-.32f-.36f*(bend-.5f));
        }
        static float ReleasePhase(Actor a){
            return a.Swing>0&&!Shoving(a)?1-Bound(a.Swing/Math.Max(.001f,a.SwingSpan),0,1):-1;
        }
        static JointPoint BowWrist(Actor a,bool left){
            float tension=Ease(DrawStrength(a)),phase=ReleasePhase(a);
            if(left)return J(3-6*tension,-10,12-8*tension);
            float flick=phase<0?0:S(phase*Pi);
            return J(6-10*tension-23*flick,9+8*tension-17*flick,-12-6*tension+32*flick);
        }
        BowMotion BowStance(Actor a,bool first){
            float phase=ReleasePhase(a),bend=DrawStrength(a),extension=Ease(bend);
            float reach=0,kick=0,ring=0;
            if(phase>=0){
                float power=Bound(a.ProjectilePower,0,1);
                float relax=Ease((phase-.16f)/.79f);
                ring=power*S(phase*33f)*(float)Math.Exp(-6*phase)*(1-relax);
                float loaded=first?.105f+.895f*power:power;
                bend=loaded*(1-Ease(phase/.135f))+.085f*ring;
                extension=Ease(power)*(1-relax);
                kick=(.42f+.58f*power)*Ease(phase/.16f)*(1-Ease((phase-.16f)/.53f));
                reach=Ease((phase-.22f)/.41f)*(1-Ease((phase-.63f)/.37f));
            }
            if(first&&phase<0)bend+=.105f*(1-bend);
            if(first&&phase>=0)bend+=.105f*Ease((phase-.63f)/.37f);
            float breath=first?bowBob*S(bowTime*2.9f)*(1-.68f*extension):0;
            float quiet=first?bowBob*extension*Bound((34-a.Stamina)/34,0,1):0;
            JointPoint grip=first?J(.299f-.166f*extension+.014f*kick,-.245f+.123f*extension+.038f*kick,
                .845f+.107f*extension+.052f*kick):J(.188f-.068f*extension,.405f+.084f*extension,.337f+.099f*extension);
            grip+=J(.005f*breath+.002f*quiet*S(17*bowTime),.009f*breath+.003f*quiet*C(20*bowTime),0);
            JointPoint angles=first?J(-6+3*extension-4*kick+ring,43-17*extension,-25+15*extension-6*kick+.8f*breath):
                J(-Bound(a.ActionPitch,-.62f,.62f)*extension*Deg,12,-12+7*extension-4*kick);
            JointPoint center=grip+RotatedPoint(BowString(bend),angles);
            JointPoint fingers=center;
            if(phase>=0){
                float anchor=1-Ease((phase-.19f)/.48f),follow=Ease(phase/.17f);
                float start=Bound(a.ProjectilePower,0,1);
                JointPoint held=grip+RotatedPoint(BowString(first?.105f+.895f*start:start),angles);
                fingers=held*anchor+center*(1-anchor);
                fingers+=J(-.13f,.015f,-.11f)*(anchor*follow)+
                    (first?J(-.28f,-.26f,-.085f):J(-.136f,-.19f,.009f))*reach;
            }
            if(Shoving(a)){
                grip=BowShove(a,true,first,grip);
                fingers=BowShove(a,false,first,fingers);
            }
            return new BowMotion{Grip=grip,Angles=angles,Fingers=fingers,Bend=bend,
                Loaded=a.Count("arrows")>0&&(phase<0||phase>.59f),
                ArrowAngles=angles+J(-15*reach,23*reach,18*reach)};
        }

        void DrawBow(Actor a,bool first){
            BowMotion pose=BowStance(a,first);
            glPushMatrix();PointTranslate(pose.Grip);ToolRotation(pose.Angles);
            uint list=bowPoses[(int)Math.Round(Bound(pose.Bend,0,1)*16)];
            if(first&&bowVertices!=null){
                InterpolateBow(pose.Bend);
                uint unused;
                CompileStream(bowVertices,bowVertices.Length/11,false,out unused,true);
            }else if(list!=0)glCallList(list);else Mesh("bow");
            glCallList(a.Weapon=="whisperstring"?seaGlassTrim:brassTrim);Bind(paint);glPopMatrix();
            if(pose.Loaded){
                glPushMatrix();PointTranslate(Shoving(a)?pose.Grip+RotatedPoint(BowString(pose.Bend),pose.Angles):pose.Fingers);
                ToolRotation(pose.ArrowAngles);
                glCallList(a.Weapon=="whisperstring"?tealArrow:amberArrow);glPopMatrix();
            }
        }
    }
}
