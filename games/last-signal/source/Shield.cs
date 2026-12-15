using System;
using System.Collections.Generic;

namespace LastSignal {
    public partial class Game {
        public const float ShieldRight = -.24f, ShieldForward = .56f;
        public const float ShieldStandingHeight = 1.19f, ShieldCrouchedHeight = .80f;
        public const float ShieldHalfWidth = .41f, ShieldHalfHeight = .49f;
        public const float ShieldMaxDurability=100f;
        const float ShieldTraceMargin = .87f;

        public static float ShieldDurability(Actor actor) {
            string id=ShieldId(actor);
            if(id=="")return 0;
            List<float> extra;
            float wear=id=="shield"?actor.ShieldWear:actor.ExtraWear.TryGetValue(id,out extra)&&extra.Count>0?extra[0]:0;
            return Math.Max(0,ShieldCapacity(actor)-wear);
        }
        internal static string ShieldId(Actor a) {
            if(a==null)return "";
            if(a.ShieldChoice!="" && a.Count(a.ShieldChoice)>0)return a.ShieldChoice;
            return a.Count("tower_shield")>0?"tower_shield":a.Count("shield")>0?"shield":a.Count("buckler")>0?"buckler":"";
        }
        internal static float ShieldCapacity(Actor a) {
            string id=ShieldId(a);
            return id=="tower_shield"?145:id=="buckler"?75:ShieldMaxDurability;
        }
        internal static float ShieldScale(Actor a) {
            string id=ShieldId(a);
            return id=="tower_shield"?1.29f:id=="buckler"?.83f:1;
        }
        static List<float> ExtraWear(Actor a,string id) {
            List<float> wear;
            if(!a.ExtraWear.TryGetValue(id,out wear))a.ExtraWear[id]=wear=new List<float>();
            while(wear.Count<a.Count(id))wear.Add(0);
            return wear;
        }
        internal static void PackExtra(Actor a,Prop p,string id,int count){
            if(count<=0)return;
            List<float> wear=ExtraWear(a,id);
            if(p.PackedExtraWear==null)p.PackedExtraWear=new Dictionary<string,List<float>>();
            p.PackedExtraWear[id]=wear.GetRange(0,count);wear.RemoveRange(0,count);a.Add(id,-count);
        }
        internal static void CollectExtra(Actor a,Prop p,string id,int count){
            List<float> wear;
            if(p.PackedExtraWear!=null && p.PackedExtraWear.TryGetValue(id,out wear))ExtraWear(a,id).AddRange(wear);
            a.Add(id,count);
        }

        public static bool CarriesShield(Actor actor) {
            return actor!=null && (actor.Weapon=="spear" || WildGear.Shape(actor.Weapon)=="sword") && ShieldDurability(actor)>0;
        }

        public static bool ShieldRaised(Actor actor) {
            return actor!=null && actor.Alive && actor.Guard && CarriesShield(actor);
        }

        static bool GuardPoseActive(Actor actor) {
            return actor.Guard && (CarriesShield(actor) || !actor.GuardSpent && actor.GuardTime <= BlockEnd);
        }

        static void AddShield(Actor actor,float wear) {
            int count=actor.Count("shield");
            if(count==0)actor.ShieldWear=wear;
            else {
                if(actor.SpareShieldWear==null)actor.SpareShieldWear=new List<float>();
                actor.SpareShieldWear.Add(wear);
            }
            actor.Bag["shield"]=count+1;
        }

        static float RemoveShield(Actor actor) {
            int count=actor.Count("shield");
            if(count==0)return 0;
            float wear=actor.ShieldWear;
            actor.ShieldWear=0;
            if(count==1) {
                if(actor.Weapon=="sword" || actor.Weapon=="spear")actor.Guard=false;
                actor.Bag.Remove("shield");
            } else {
                actor.Bag["shield"]=count-1;
                if(actor.SpareShieldWear!=null && actor.SpareShieldWear.Count>0) {
                    actor.ShieldWear=actor.SpareShieldWear[0];
                    actor.SpareShieldWear.RemoveAt(0);
                }
            }
            return wear;
        }

        internal static void AdjustShields(Actor actor,int amount) {
            for(int i=0;i<amount;i++)AddShield(actor,0);
            for(int i=0;i>amount && actor.Count("shield")>0;i--)RemoveShield(actor);
        }

        internal static void PackShields(Actor actor,Prop pack,int count) {
            if(count<=0 || actor.Count("shield")==0)return;
            pack.PackedShieldWear=new List<float>();
            for(int i=0;i<count && actor.Count("shield")>0;i++)pack.PackedShieldWear.Add(RemoveShield(actor));
        }

        internal static void CollectShields(Actor actor,Prop pack,int count) {
            int preserved=pack.PackedShieldWear==null?0:Math.Min(count,pack.PackedShieldWear.Count);
            for(int i=0;i<preserved;i++)AddShield(actor,pack.PackedShieldWear[i]);
            for(int i=preserved;i<count;i++)AddShield(actor,0);
            pack.PackedShieldWear=null;
        }

        // A ray must enter the face of the raised shield and cross its visible
        // outline. The front surface never intercepts a strike from behind.
        static float ShieldContact(Actor actor, float x, float y, float z, float dx, float dy, float dz) {
            float sin = (float)Math.Sin(actor.Yaw), cos = (float)Math.Cos(actor.Yaw);
            float forward = sin * dx + cos * dz;
            if (forward >= -.0001f) return float.MaxValue;
            float fromActorX = x - actor.X, fromActorZ = z - actor.Z;
            float travel = (ShieldForward - (sin * fromActorX + cos * fromActorZ)) / forward;
            if (travel < 0) return float.MaxValue;
            float right = (cos * (fromActorX + dx * travel) - sin * (fromActorZ + dz * travel) - ShieldRight) / ShieldHalfWidth;
            float height = actor.Crouch ? ShieldCrouchedHeight : ShieldStandingHeight;
            float up = (y - actor.Y + dy * travel - height) / ShieldHalfHeight;
            float scale=ShieldScale(actor);
            return right * right + up * up <= scale*scale ? travel : float.MaxValue;
        }

        GuardOutcome BlockShield(Actor defender, ImpactSite hit, bool ranged, ref float damage) {
            string id=ShieldId(defender);
            bool timed = !ranged && !defender.GuardSpent && defender.GuardTime <= (id=="buckler"?.29f:ParryEnd);
            float stamina=4f+damage*(timed?.12f:.19f);
            bool exhausted=defender.Stamina<=stamina;
            defender.Stamina = Math.Max(0, defender.Stamina - stamina);
            float wear=Math.Max(5f,damage*(timed?.51f:.69f));
            if(id=="shield")defender.ShieldWear+=wear;
            else ExtraWear(defender,id)[0]+=wear;
            bool broken=ShieldDurability(defender)<=0;
            if(broken){
                if(id=="shield")RemoveShield(defender);
                else {ExtraWear(defender,id).RemoveAt(0);defender.Add(id,-1);}
            }
            if (broken || exhausted) {
                defender.Guard = false;
                defender.GuardRecovery = Math.Max(broken?.55f:.38f, defender.GuardRecovery);
            }
            if (timed) defender.GuardSpent = true;
            damage = 0;
            EmitImpact(hit, 0, false, true, timed, false);
            if(broken)HitEffect("wood",hit.X,hit.Y,hit.Z,9);
            if (defender == Player) ShieldNotice(broken, exhausted, timed);
            else if (HostingOnlineRound && IsOnlineHuman(defender))
                WithOnlineSeat(defender.Id, g => g.ShieldNotice(broken, exhausted, timed));
            return timed ? GuardOutcome.Parry : GuardOutcome.Deflect;
        }

        void ShieldNotice(bool broken,bool exhausted,bool timed) {
            if(broken&&Player.Count("shield")==0)guardHeld=false;
            Say(broken?"Shield broke":exhausted?"Shield knocked down":timed?"Shield parry":"Shield blocked");
        }

        GuardOutcome GuardWildStrike(Actor defender, Animal attacker, ImpactSite hit, float yaw, float pitch, ref float damage) {
            if (!CarriesShield(defender)) return Defend(defender, hit, yaw, pitch, false, ref damage);
            if (!ShieldRaised(defender)) return GuardOutcome.Miss;
            float y = attacker.Y + Wildlife.Height(attacker);
            float dx = hit.X - attacker.X, dy = hit.Y - y, dz = hit.Z - attacker.Z;
            float travel = ShieldContact(defender, attacker.X, y, attacker.Z, dx, dy, dz);
            if (travel > 1) return GuardOutcome.Miss;
            ImpactSite contact = new ImpactSite(attacker.X + dx * travel, y + dy * travel, attacker.Z + dz * travel,
                hit.DX, hit.DY, hit.DZ, hit.Implement);
            return BlockShield(defender, contact, false, ref damage);
        }
    }
}
