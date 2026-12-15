using System;

namespace LastSignal
{
    public sealed partial class Renderer
    {
        sealed class MapDrawing
        {
            public uint Ground,Soil,Terrain,Trim,River,Basin;
            public Ripple[] Ripples;
        }
        readonly MapDrawing[] mapDrawings=new MapDrawing[Arena.MapCount];
        int renderedMap=-1;
        uint originalGround,originalSoil;
        void BindArenaMap(int id)
        {
            id=Math.Max(0,Math.Min(Arena.MapCount-1,id));
            if(Arena.Variant!=id)Arena.Select(id);
            if(renderedMap==id)return;
            if(originalGround==0){originalGround=ground;originalSoil=soil;}
            renderedMap=id;ripples.Clear();floodLevel=0;previousClock=0;
            MapDrawing cached=mapDrawings[id];
            if(cached!=null){
                ground=cached.Ground;soil=cached.Soil;terrain=cached.Terrain;arenaTrim=cached.Trim;
                streamMesh=cached.River;basinMesh=cached.Basin;ripples.AddRange(cached.Ripples);return;
            }
            string prefix=id==1?"gorge":"frost";
            ground=id==0||id==3?originalGround:id==4?LoadTexture("gorge_path.png",true):LoadTexture(prefix+"_floor.png",true);
            soil=id==0||id>=3?originalSoil:LoadTexture(prefix+"_path.png",true);
            BuildTerrain();BuildTrim();BuildWater();
            mapDrawings[id]=new MapDrawing{Ground=ground,Soil=soil,Terrain=terrain,Trim=arenaTrim,
                River=streamMesh,Basin=basinMesh,Ripples=ripples.ToArray()};
        }
        static void VariantGround(float x,float z,float brightness,int zone)
        {
            if(Arena.Variant==3){
                float damp=1-Bound((Arena.Height(x,z)+.30f)*1.3f,0,1);
                glColor3f(brightness*(.67f-.24f*damp),brightness*(.84f-.28f*damp),brightness*(.53f-.11f*damp));
            }else if(Arena.Variant==4){
                float sand=1-Bound((Arena.Height(x,z)-.1f)*.66f,0,1);
                float wet=1-Bound((Arena.Height(x,z)+.54f)*3.1f,0,1);
                float b=brightness*(1-.29f*wet);
                glColor3f(b*(.45f+.61f*sand),b*(.78f+.19f*sand),b*(.47f+.46f*sand));
            }else if(Arena.Variant==1){
                float bed=zone==2?.94f:1f;
                float bands=.975f+.025f*S(Arena.Height(x,z)*2.4f);
                glColor3f(brightness*bands,brightness*(zone==3?.83f:.91f)*bed,brightness*.80f*bed);
            }else{
                float y=Arena.Height(x,z),stone=Bound((y-13)/13,0,1);
                float canopy=zone==1?.93f:1f;
                float shade=.62f+.36f*brightness;
                glColor3f(shade*(1-.23f*stone)*canopy,shade*(.99f-.16f*stone)*canopy,shade*(1-.10f*stone)*canopy);
            }
        }
    }
}
