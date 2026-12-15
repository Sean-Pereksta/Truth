using System;
using System.Collections.Generic;
using System.Runtime.CompilerServices;

namespace LastSignal
{
    public static partial class Arena
    {
        // One state per actor, including remote seats. Never rewind the game,
        // survival stats or the storm to recover a blocked capsule.
        sealed class Traverse
        {
            public V3 Start,End,Last,Safe;
            public bool Active,HasSafe;
            public float Progress,Duration,Peak,StalledSince=-1,AttemptAt=-1,NextCheck;
            public V3 Position(float t)
            {
                float slide=Smooth(.46f,.84f,t);
                float y=Start.y+(Peak-Start.y)*Smooth(0,.46f,t)+(End.y-Peak)*Smooth(.84f,1,t);
                return new V3(Start.x+(End.x-Start.x)*slide,y,Start.z+(End.z-Start.z)*slide);
            }
        }
        static readonly ConditionalWeakTable<Actor,Traverse> routesByActor=new ConditionalWeakTable<Actor,Traverse>();
        static readonly ConditionalWeakTable<Actor,Traverse>.CreateValueCallback newRoute=CreateRoute;
        static Traverse Route(Actor a){return routesByActor.GetValue(a,newRoute);}
        static Traverse CreateRoute(Actor a){return new Traverse();}
        internal static float ClimbProgress(Actor a)
        {
            Traverse r;
            return a!=null&&routesByActor.TryGetValue(a,out r)&&r.Active?Math.Max(.001f,r.Progress):0;
        }
        internal static bool Climbing(Actor a){return ClimbProgress(a)>0;}

        static bool Reachable(Game g,Actor a,V3 p)
        {
            return p.y+.012f>=Height(p.x,p.z)&&CanStand(g,p.x,p.y,p.z,.30f,1.70f)
                &&FreeStep(g,a,p.x,p.y,p.z,1.70f,null);
        }

        // Probe toward the view direction. Ignore normal walkable treads. Only
        // commit after finding both a landing and a free full-height swept path.
        internal static bool TryClimb(Game g,Actor a,float yaw)
        {
            if(!a.Alive||a.Crouch||a.Stamina<5||a.DodgeTime>0||a.Windup>0||a.Swing>.08f||
               a.Vertical>.01f||!CanJump(g,a))return false;
            Traverse r=Route(a);
            if(r.Active||r.NextCheck>g.Time)return false;
            r.NextCheck=g.Time+.16f;
            float dx=Sin(yaw),dz=Cos(yaw),peak=a.Y,contact=-1;
            bool vault=false;
            for(int i=1;i<=18;i++)
            {
                float range=.1f*i,x=a.X+dx*range,z=a.Z+dz*range;
                Prop support;
                float y=FindFloor(g,x,z,a.Y+2.50f,true,out support);
                if(support!=null&&support.Model=="ramp")return false;
                y=StoneLanding(g,x,z,a.Y+9,y,1.70f);
                List<Body> list=fields.GetOrCreateValue(g).Bodies[Index(x,z)];
                if(list!=null)foreach(Body b in list)
                {
                    if(b.Prop.Model!="barricade"||!Blocks(b,x,a.Y,z,.30f,1.70f))continue;
                    vault=true;peak=Math.Max(peak,b.Y+b.H);
                }
                peak=Math.Max(peak,y);
                if(peak>a.Y+2.505f)return false;
                if(contact<0)
                {
                    if(range>1.12f)return false;
                    if(!vault&&y<a.Y+.48f)continue;
                    contact=range;
                }
                if(range<contact+.59f)continue;
                if(vault&&y<a.Y-.44f)continue;
                if(!vault&&y<a.Y+.48f)continue;
                V3 end=new V3(x,y,z);
                if(!Reachable(g,a,end))continue;
                float rise=peak-a.Y;
                // Ordinary jumping already clears small rounded stones.
                if(!vault&&support==null&&rise<.87f)continue;
                int cost=rise<=1.10f?5:rise<=1.8f?10:18;
                if(a.Stamina<cost)return false;
                r.Start=r.Last=new V3(a.X,a.Y,a.Z);r.End=end;r.Peak=peak+.065f;
                for(int j=1;j<64;j++)if(!Reachable(g,a,r.Position(j/64f)))return false;
                r.Progress=0;r.Active=true;r.Duration=.23f+rise*.15f+range*.06f;
                a.Stamina-=cost;a.Vertical=0;a.Speed=0;a.Sprint=a.Guard=a.Aiming=false;
                a.NextAttack=Math.Max(a.NextAttack,r.Duration);a.State="climb";
                g.SoundAt(a,12);g.Cue("step",a.X,a.Z,12);
                return true;
            }
            return false;
        }
        static bool StepClimb(Game g,Actor a,float dt)
        {
            Traverse r;
            if(!routesByActor.TryGetValue(a,out r)||!r.Active)return false;
            // A shove, another contestant or a newly built panel can interrupt
            // the climb. Resume gravity at the most recent clear point.
            if(Math.Abs(r.Last.x-a.X)+Math.Abs(r.Last.z-a.Z)+Math.Abs(r.Last.y-a.Y)>.002f)
            {r.Active=false;return false;}
            float progress=Math.Min(1,r.Progress+dt/r.Duration);
            while(r.Progress<progress)
            {
                float next=Math.Min(progress,r.Progress+1f/64);
                V3 p=r.Position(next);
                if(!Reachable(g,a,p)){r.Active=false;return false;}
                r.Progress=next;r.Last=p;a.X=p.x;a.Z=p.z;a.Y=p.y;
            }
            if(progress>=1){r.Active=false;a.State="idle";}
            return true;
        }

        static bool SlideStone(Game g,Actor a,float dx,float dz,float h)
        {
            float x=a.X+dx,z=a.Z+dz;
            var list=fields.GetOrCreateValue(g).Bodies[Index(x,z)];
            if(list==null)return false;
            foreach(Body b in list)
            {
                if(b.Type!="stone"||!Blocks(b,x,a.Y,z,.3f,h)||Blocks(b,a.X,a.Y,a.Z,.3f,h))continue;
                float lx,lz;Local(b,a.X,a.Z,out lx,out lz);
                float s=StoneScale(b,a.Y),rx=b.HalfX*s+.3f,rz=b.HalfZ*s+.3f;
                lx/=rx*rx;lz/=rz*rz;
                float nx=lx*b.C+lz*b.S,nz=-lx*b.S+lz*b.C;
                float inward=dx*nx+dz*nz,norm=nx*nx+nz*nz;
                if(inward>=0||norm<.0001f)continue;
                float sx=dx-inward*nx/norm,sz=dz-inward*nz/norm;
                if(sx*sx+sz*sz>.0000001f&&WalkStep(g,a,a.X+sx,a.Z+sz,h))return true;
            }
            return false;
        }

        static void TrackProgress(Game g,Actor a,float ox,float oz,float h,float intended)
        {
            Traverse r=Route(a);
            float x=a.X,z=a.Z;
            if(r.Active)return;
            if((x-ox)*(x-ox)+(z-oz)*(z-oz)>.045f*intended)
            {
                r.StalledSince=-1;
                if(a.Vertical==0&&CanStand(g,x,a.Y,z,.45f,h))
                {r.HasSafe=true;r.Safe=new V3(x,a.Y,z);}
                return;
            }
            if(r.StalledSince<0||g.Time-r.AttemptAt>.24f)r.StalledSince=g.Time;
            r.AttemptAt=g.Time;
            if(g.Time-r.StalledSince<.6f||a.Vertical!=0)return;
            r.StalledSince=g.Time;
            var bodies=fields.GetOrCreateValue(g).Bodies[Index(x,z)];
            if(bodies==null)return;
            bool embedded=false;
            int near=0;
            foreach(Body b in bodies)
            {
                if(b.Type!="stone"&&b.Type!="trunk")continue;
                if(Blocks(b,x,a.Y,z,.46f,h))near++;
                if(Blocks(b,x,a.Y,z,.30f,h))embedded=true;
            }
            if(!embedded&&near<2)return;
            if(r.HasSafe&&Game.Distance(x,z,r.Safe.x,r.Safe.z)<1.6f&&
               Math.Abs(r.Safe.y-a.Y)<.45f&&Escape(g,a,r.Safe.x,r.Safe.z,h))return;
            // Search outward only for a confirmed overlap. Keep displacement
            // local and refuse any route crossing a wall or another solid.
            if(!embedded)return;
            for(int ring=1;ring<=14;ring++)for(int i=0;i<16;i++)
            {
                float angle=i*.39269908f;
                if(Escape(g,a,x+ring*.18f*Sin(angle),z+ring*.18f*Cos(angle),h))return;
            }
        }

        static bool Escape(Game g,Actor a,float tx,float tz,float h)
        {
            float y=GroundBelow(g,tx,tz,a.Y+.42f);
            if(Math.Abs(y-a.Y)>.44f||!CanStand(g,tx,y,tz,.315f,h)||!FreeStep(g,a,tx,y,tz,h,null))return false;
            int n=(int)Math.Ceiling(Game.Distance(a.X,a.Z,tx,tz)/.09f);
            for(int i=1;i<n;i++)
            {
                float t=i/(float)n,x=a.X+t*(tx-a.X),z=a.Z+t*(tz-a.Z),foot=a.Y+t*(y-a.Y);
                if(Math.Abs(GroundBelow(g,x,z,foot+.43f)-foot)>.44f)return false;
                var list=fields.GetOrCreateValue(g).Bodies[Index(x,z)];
                if(list==null)continue;
                foreach(Body b in list)
                {
                    if(!Blocks(b,x,foot,z,.30f,h))continue;
                    if((b.Type!="stone"&&b.Type!="trunk")||!Blocks(b,a.X,a.Y,a.Z,.30f,h))return false;
                    float nx=x-b.X,nz=z-b.Z,ox=a.X-b.X,oz=a.Z-b.Z;
                    if(nx*nx+nz*nz<ox*ox+oz*oz-.0001f)return false;
                }
            }
            a.X=tx;a.Y=y;a.Z=tz;return true;
        }
    }
}
