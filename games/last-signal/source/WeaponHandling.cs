using System;

namespace LastSignal {
    internal static class WildGear {
        internal static readonly string[] Melee={"emberbrand","warden","maul","frostguard","staff","stonebreaker","fangs","thornhook"};
        internal static readonly string[] Ranged={"whisperstring","stormcaller"};
        internal static readonly string[] Shields={"tower_shield","buckler"};
        internal static bool IsWeapon(string id){return Array.IndexOf(Melee,id)>=0 || Array.IndexOf(Ranged,id)>=0;}
        internal static bool IsShield(string id){return id=="tower_shield"||id=="buckler";}
        internal static string Shape(string id){
            switch(id){
                case "maul":case "stonebreaker":return "hatchet";
                case "staff":case "thornhook":return "spear";
                case "warden":case "emberbrand":case "frostguard":return "sword";
                case "fangs":return "knife";
                case "whisperstring":return "bow";
                case "stormcaller":return "sling";
                case "tower_shield":case "buckler":return "shield";
                default:return id;
            }
        }
        internal static string Detail(string id){
            switch(id){
                case "maul":return "Strong stagger with a longer recovery.";
                case "staff":return "Light attacks cost only 6 stamina.";
                case "fangs":return "Chain three quick hits for a bonus.";
                case "warden":return "A timed parry opens a stronger counter.";
                case "stonebreaker":return "Extra damage against structures.";
                case "thornhook":return "Briefly slows opponents.";
                case "emberbrand":return "Every third hit releases a burst of heat.";
                case "frostguard":return "A timed parry restores stamina.";
                case "whisperstring":return "Quiet shots. Uses arrows.";
                case "stormcaller":return "Full charge sends a staggering pulse. Uses stone.";
                case "tower_shield":return "Wider coverage. Slower while raised.";
                case "buckler":return "Smaller guard with a longer parry window.";
                default:return "";
            }
        }
        internal static string Rarity(string id){
            switch(id){
                case "stormcaller":return "Legendary";
                case "emberbrand":case "frostguard":return "Exceptional";
                case "whisperstring":case "warden":case "tower_shield":case "thornhook":return "Rare";
                case "staff":return "Common";
                default:return "Uncommon";
            }
        }
    }
    public partial class Game {
        static readonly string[] belt={"knife","spear","bow","hatchet","sling","sword","crossbow",
            "maul","staff","fangs","warden","stonebreaker","thornhook","emberbrand","frostguard","whisperstring","stormcaller"};
        // Per actor so local seats never share assignments. Empty slots auto-fill.
        internal static string QuickItem(Actor a,int index){
            if(!String.IsNullOrEmpty(a.QuickSlots[index]))return a.QuickSlots[index];
            int free=0;
            for(int j=0;j<index;j++)if(String.IsNullOrEmpty(a.QuickSlots[j]))free++;
            foreach(string id in belt)if(a.Count(id)>0&&Array.IndexOf(a.QuickSlots,id)<0&&free--==0)return id;
            foreach(string id in kitItems)if(a.Count(id)>0&&Array.IndexOf(a.QuickSlots,id)<0&&free--==0)return id;
            return "";
        }
        static readonly string[] kitItems={"bandage","meal","waterskin","firekit","shield","buckler","tower_shield","woven_vest","scrap_cuirass"};
        internal static bool BindSlot(Actor a,int index,string id){
            if(Array.IndexOf(belt,id)<0&&Array.IndexOf(kitItems,id)<0)return false;
            int old=Array.IndexOf(a.QuickSlots,id);
            if(old>=0)a.QuickSlots[old]="";
            if(index!=old)a.QuickSlots[index]=id;
            return true;
        }
        string switchTo="",bufferedWeapon="";
        float bufferedUntil,bufferedPower;
        bool guardHeld;

        public static string PeekWeapon(Actor a,int direction){
            if(a==null)return "fists";
            return NextCarried(a,a.Weapon,direction);
        }
        static string NextCarried(Actor a,string current,int direction){
            int index=Array.IndexOf(belt,current),step=direction<0?-1:1;
            if(index<0)index=step<0?0:-1;
            for(int i=1;i<=belt.Length;i++){
                string id=belt[(index+i*step+belt.Length*2)%belt.Length];
                if(a.Count(id)>0)return id;
            }
            return "fists";
        }
        public void CycleWeapon(int direction){
            if(Player==null||!CanAct)return;
            RequestWeapon(NextCarried(Player,switchTo.Length==0?Player.Weapon:switchTo,direction));
        }
        public bool RequestWeapon(string id){
            Actor a=Player;
            if(Mode!="match"||a==null||!a.Alive)return false;
            if(id!="fists"&&(Array.IndexOf(belt,id)<0||a.Count(id)==0)){Say("No "+Survival.Label(id).ToLowerInvariant()+" in pack");return false;}
            if(id==a.Weapon){switchTo="";return true;}
            // An attack that has committed gets its contact before the weapon changes.
            // A held draw can still be lowered without spending an arrow.
            Charging=false;Charge=0;bufferedWeapon="";
            a.Guard=a.Aiming=false;
            if(a.Windup<=0){a.Throwing=false;a.DrawPower=0;}
            switchTo=id;ResolveSwitch(a);
            return true;
        }
        void ResolveSwitch(Actor a){
            if(switchTo.Length==0||a.Windup>0||a.Swing>a.SwingSpan*.49f)return;
            string id=switchTo;switchTo="";
            if(id!="fists"&&a.Count(id)==0)return;
            Survival.EquipActor(a,id);
            a.MeleeStroke=a.ShoveStroke=a.LastThrow=a.SpearThrust=false;
            a.Swing=0;a.DrawPower=0;a.NextAttack=Math.Max(.14f,a.NextAttack);
            Cue("focus_equip",a.X,a.Z,10);Say("Equipped "+Survival.Label(id).ToLowerInvariant());
        }
        void CancelAttackInput(){switchTo=bufferedWeapon="";bufferedUntil=bufferedPower=0;guardHeld=false;}
        void FinishMeleeInput(Actor a){
            float power=a.DrawPower;
            if(a.NextAttack<=0&&a.Windup<=0){Attack(a,Charge>.32f,Pitch);return;}
            if(a.Windup<=0&&a.NextAttack<=.23f){
                bufferedWeapon=a.Weapon;bufferedPower=power;bufferedUntil=Time+.25f;
            }
        }
        void RaiseHeldGuard(Actor a){
            if(guardHeld&&!a.Guard&&!a.Aiming&&!Charging&&switchTo.Length==0&&a.Windup<=0&&a.Swing<a.SwingSpan*.42f&&a.DodgeTime<=.12f){
                if(Ranged(a))a.Aiming=true;
                else SetGuard(a,true);
            }
        }
        void PlayerFollowThrough(){
            Actor a=Player;
            if(a==null||!a.Alive||!CanAct)return;
            ResolveSwitch(a);
            if(bufferedWeapon.Length>0){
                if(bufferedUntil<Time||a.Weapon!=bufferedWeapon||a.Guard||switchTo.Length>0)bufferedWeapon="";
                else if(a.NextAttack<=0&&a.Windup<=0){
                    bufferedWeapon="";a.DrawPower=bufferedPower;Attack(a,bufferedPower>.32f/.72f,Pitch);
                }
            }
            if(bufferedWeapon.Length==0)RaiseHeldGuard(a);
        }
        public static string RangedProjectile(string weapon){
            switch(WildGear.Shape(weapon)){case "bow":return "arrow";case "crossbow":return "bolt";case "sling":return "stone";default:return "";}
        }
        public static string ShotAmmo(string projectile){
            return projectile=="arrow"?"arrows":projectile=="bolt"?"bolts":projectile;
        }
        public static float ShotSpeed(string projectile,float power){
            return projectile=="bolt"?78f:projectile=="arrow"?18+22*power:projectile=="spear"?13+17*power:34+8*power;
        }
        public static float ShotGravity(string projectile){
            return projectile=="bolt"?8.5f:projectile=="arrow"?14.4f:projectile=="spear"?10.5f:7;
        }
        public static float ShotWindup(string projectile,float power,bool player) {
            if(projectile=="bolt")return player?.05f:.12f;
            if(player)return .048f;
            return projectile=="spear"?.25f+.38f*power:.24f+.43f*power;
        }

        void StepCrossbow(Actor a,float dt) {
            if(a.Count("bolts")==0||a.Count("crossbow")==0){a.CrossbowLoaded=false;a.CrossbowReload=0;return;}
            if(a.Weapon!="crossbow"){a.CrossbowReload=0;return;}
            if(a.CrossbowLoaded||a.Windup>0||DodgeMoving(a))return;
            a.CrossbowReload+=dt;
            if(a.CrossbowReload<Actor.CrossbowReloadTime)return;
            a.CrossbowReload=0;a.CrossbowLoaded=true;
            Cue((a==Player?"focus_":"")+"equip",a.X,a.Z,6);
        }
        void FireCrossbow(Actor a,float pitch) {
            if(a==null||a.Weapon!="crossbow"||!a.Alive)return;
            if(!a.CrossbowLoaded) {
                if(a==Player)Say(a.Count("bolts")==0?"Out of bolts":"Reloading crossbow");
                return;
            }
            PrepareShot(a,pitch,1,"bolt");
        }

        public void WildHit(Animal hunter,Actor a,float damage){
            if(hunter==null||a==null||!a.Alive||Winner!=null||Evading(a))return;
            float dx=a.X-hunter.X,dz=a.Z-hunter.Z,d=Math.Max(.001f,Distance(hunter.X,hunter.Z,a.X,a.Z));dx/=d;dz/=d;
            ImpactSite site=new ImpactSite(a.X-dx*.27f,a.Y+.88f,a.Z-dz*.27f,dx,0,dz,"claw");
            float yaw=(float)Math.Atan2(-dx,-dz);
            float pitch=(float)Math.Atan2(hunter.Y+Wildlife.Height(hunter)-(a.Y+(a.Crouch?1.03f:1.58f)),d);
            GuardOutcome guard=GuardWildStrike(a,hunter,site,yaw,pitch,ref damage);
            if(guard!=GuardOutcome.Miss){
                bool parry=guard==GuardOutcome.Parry;
                Cue((a==Player?"focus_":"")+(parry?"parry":"guard"),a.X,a.Z,22);
                if(damage<=.1f)return;
            }
            damage=Armor.Absorb(this,a,damage,site);
            a.Health-=damage;a.Hurt=.42f;a.HitDirection=(float)Math.Atan2(dx,dz);a.HitStrength=Math.Min(1,damage/32f);
            EmitImpact(site,damage,damage>24,false,false,false);
            Cue((a==Player?"focus_":"")+ContactSound(site,damage>24),a.X,a.Z,20);
            ReportInjury(a,(float)Math.Atan2(-dx,-dz),damage);
            if(a.Health<=0)Eliminate(a,null," was taken by "+Wildlife.Name(hunter));
        }
    }
}
