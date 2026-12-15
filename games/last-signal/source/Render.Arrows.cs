using System;

namespace LastSignal {
    public sealed partial class Renderer {
        uint amberArrow,tealArrow;
        const float ArrowSpan=.86f;

        // The same mesh is drawn on the string and in flight. Its origin is
        // the point that meets the string, so it can leave without a jump.
        uint ArrowMesh(JointPoint accent){
            uint id=OpenList();
            glDisable(Texture);
            GearTube(J(0,0,0),J(0,0,.76f),.010f,.010f,J(.78f,.49f,.23f),8);
            GearTube(J(0,0,-.012f),J(0,0,.041f),.015f,.013f,accent,8);
            GearTube(J(0,0,.184f),J(0,0,.203f),.011f,.011f,Brass,8);
            GearTube(J(0,0,.724f),J(0,0,.778f),.011f,.019f,DarkIron,8);
            GearTube(J(0,0,.764f),J(0,0,ArrowSpan),.032f,0,EdgeSteel,4);
            JointPoint cream=J(1f,.93f,.71f);
            glDisable(Light);
            for(int i=0;i<3;i++){
                glPushMatrix();glRotatef(i*120,0,0,1);
                glBegin(Quads);
                GearFace(i==1?cream:accent,J(0,.006f,.037f),J(0,.041f,.022f),J(0,.035f,.122f),J(0,.007f,.192f));
                GearFace(cream,J(0,.033f,.023f),J(0,.042f,.022f),J(0,.036f,.122f),J(0,.028f,.13f));
                glEnd();glPopMatrix();
            }
            GearTube(J(0,0,-.014f),J(0,0,-.005f),.014f,.014f,cream,8);
            glEnable(Light);White();Bind(paint);
            glEndList();return id;
        }

        void DrawFlyingArrow(Game game,Shot shot){
            Actor owner=shot.Owner;
            JointPoint eye=J(game.CamX,game.CamY,game.CamZ);
            JointPoint direction=J(shot.DX,shot.DY,shot.DZ).Unit();
            JointPoint back=J(shot.X,shot.Y,shot.Z)-direction*ArrowSpan;
            bool first=owner!=null&&owner==game.Player&&game.Mode=="match";
            // A live Shot, never inventory or a guessed attack timer, owns the
            // visual. A blocked or deflected shot stops following the hand.
            if(owner!=null&&shot.Age<.145f&&shot.Damage>0&&owner.Alive&&
                (owner.Weapon=="bow"||owner.Weapon=="whisperstring")&&ReleasePhase(owner)>=0){
                BowMotion bow=BowStance(owner,first);
                JointPoint tail=bow.Grip+RotatedPoint(BowString(bow.Bend),bow.Angles);
                JointPoint axis=RotatedPoint(J(0,0,1),bow.Angles);
                if(first){
                    // The view model is mirrored across X in camera space.
                    JointPoint cam=J(-game.CamPitch*Deg,game.CamYaw*Deg,0);
                    tail.X=-tail.X;axis.X=-axis.X;
                    tail=eye+RotatedPoint(tail,cam);
                    axis=RotatedPoint(axis,cam);
                }else{
                    JointPoint torso=J(owner.Crouch?18:0,owner.Yaw*Deg,0);
                    tail=J(owner.X,owner.Y+(owner.Crouch?.63f:.93f),owner.Z)+RotatedPoint(tail,torso);
                    axis=RotatedPoint(axis,torso);
                }
                float blend=Ease((shot.Age-.032f)/.113f);
                back=tail*(1-blend)+back*blend;
                direction=(axis*(1-blend)+direction*blend).Unit();
            }
            if(shot.Age>=.145f)DrawFletchingTrail(shot);
            // Cap the screen-space compensation to keep distant arrows legible
            // while preserving their length and exact world-space leading point.
            float width=Bound((back-eye).Length*.19f,1,3.6f);
            glPushMatrix();PointTranslate(back);
            Align(J(0,0,1),direction);glScalef(width,width,1);
            glCallList(owner!=null&&owner.ActionWeapon=="whisperstring"?tealArrow:amberArrow);
            glPopMatrix();
        }

        void DrawFletchingTrail(Shot arrow){
            float duration=Math.Min(.077f,arrow.Age);
            if(duration<.016f)return;
            // Only the recently travelled path is visible. An arrow dropping over
            // cover cannot draw a line through the obstruction back to its archer.
            glDisable(Texture);glDisable(Light);Alpha();glDepthMask(0);
            glBegin(3);
            for(int i=0;i<=6;i++){
                float f=i/6f,t=(1-f)*duration;
                glColor4f(.90f,.79f,.59f,.42f*f*f);
                glVertex3f(arrow.X-arrow.DX*t,arrow.Y-arrow.DY*t-.5f*arrow.Gravity*t*t,arrow.Z-arrow.DZ*t);
            }
            glEnd();glDepthMask(1);glDisable(Blend);glEnable(Light);Bind(paint);
        }
    }
}
