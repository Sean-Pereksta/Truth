// Bake each in-between facing directly from the existing 3D models.
// bake-turns.sh extracts the shared rigs, omitting their standalone drivers.
#include "hero-rig.hpp"
#include <stdexcept>

namespace {
const vector<string> levyPoses={
    "idle","guard","walk0","walk1","walk2","walk3","walk4","walk5","walk6","walk7",
    "run0","run1","run2","run3","run4","run5","run6","run7"
};
const vector<string> leaderPoses={
    "idle","guard","walk0","walk1","walk2","walk3","run0","run1","run2","run3",
    "carry","carryGuard","carry0","carry1","carry2","carry3","command","carryCommand","rally","carryRally"
};

// Motion has three intermediate views per octant. Actions add just the
// midpoint. Both stay pose-major and leave the eight original views alone.
template<class Draw> void renderTurns(vector<Frame>& cells, const string& name, bool action, Draw draw){
    for(int a=1;a<32;++a){
        if(action ? a%4!=2 : a%4==0)continue;
        lx=ty=N;rx=by=0;
        heading=a*pi/16;
        fall=sideFall=lift=0;
        pivot={};
        draw();
        cells.push_back(capture(name));
    }
}

void pack(vector<Frame>& cells,const string& key,const string& dest,float quality){
    // Leave a one-pixel gutter on all sides of every pose. Sort references
    // instead of the source frames to preserve the runtime's lookup order.
    vector<Frame*> shelves;
    for(auto& f:cells)shelves.push_back(&f);
    stable_sort(shelves.begin(),shelves.end(),[](auto a,auto b){return a->h>b->h;});
    // Prefer textures that fit within 2048 square. Larger mounted units
    // keep their original pixel scale instead of shrinking to fit the sheet.
    auto layout=[&](int width){
        int x=1,y=1,row=0;
        for(auto f:shelves){
            if(x+f->w+1>width){x=1;y+=row+2;row=0;}
            f->x=x;f->y=y;row=max(row,f->h);x+=f->w+2;
        }
        return y+row+1;
    };
    // Long diagonal poses can leave narrow gaps. Fit later, shorter
    // stances into these gaps before moving to the next texture size.
    auto fillGaps=[&](int width){
        vector<pair<int,int>> rows;
        int y=1;
        for(auto f:shelves){
            auto p=find_if(rows.begin(),rows.end(),[&](auto row){return row.first+f->w+1<=width;});
            if(p==rows.end()){
                rows.push_back({1,y});
                p=rows.end()-1;
                y+=f->h+2;
            }
            f->x=p->first;f->y=p->second;
            p->first+=f->w+2;
        }
        return y-1;
    };
    int w=0,area=0;
    bool compact=false;
    for(auto limit:{2048,2560,3072}){
        for(int width=1280;width<=limit;width+=16){
            int height=layout(width);
            if(height<=limit&&(!w||width*height<area)){w=width;area=w*height;}
        }
        if(!w&&fillGaps(limit)<=limit){w=limit;compact=true;}
        if(w)break;
    }
    if(!w)throw runtime_error("Oversize turn sheet "+key);
    const int h=compact?fillGaps(w):layout(w);
    vector<unsigned char> pixels(w*h*4);
    cout<<"  '"<<key<<"':{src:'assets/turns/"<<key<<".webp',w:"<<w<<",h:"<<h<<",frames:[\n";
    for(size_t i=0;i<cells.size();++i){
        auto& f=cells[i];
        for(int j=0;j<f.h;j++)memcpy(&pixels[((f.y+j)*w+f.x)*4],&f.data[j*f.w*4],4*f.w);
        if(i%6==0)cout<<"    ";
        cout<<f.x<<","<<f.y<<","<<f.w<<","<<f.h<<","<<f.ax<<","<<f.ay<<",";
        if(i%6==5||i+1==cells.size())cout<<"\n";
    }
    cout<<"  ]},\n";
    uint8_t* packed=nullptr;
    const size_t bytes=WebPEncodeRGBA(pixels.data(),w,h,4*w,quality,&packed);
    if(!bytes||!packed)throw runtime_error("WebP encoding failed for "+key);
    const string path=dest+"/"+key+".webp";
    FILE* fp=fopen(path.c_str(),"wb");
    const size_t count=fp?fwrite(packed,1,bytes,fp):0;
    WebPFree(packed);
    if(!fp||fclose(fp)||count!=bytes)throw runtime_error("Cannot write "+path);
}
}

int main(int argc,char** argv){
    if(argc<3)return 2;
    const string key=argv[1];
    // Passing the hero pose list selects the action pass. Keep these poses
    // in original rig order, removing existing turns and stationary deaths.
    const bool action=argc>3;
    vector<Frame> cells;
    for(auto& p:paint)p.z=-999;
    if(key.rfind("hero-",0)==0){
        auto found=find_if(begin(houses),end(houses),[&](auto& c){return c.name==key.substr(5);});
        if(found==end(houses))throw runtime_error("Unknown hero "+key);
        Hero hero(*found);
        scale=.67;
        auto draw=[&](const string& name){
            renderTurns(cells,name,action,[&](){hero.pose(name);});
        };
        if(action){
            for(int i=3;i<argc;i++){
                const string name=argv[i];
                if(name=="fall"||name=="down"||name=="carryFall"||name=="carryDown")continue;
                if(find(leaderPoses.begin(),leaderPoses.end(),name)==leaderPoses.end())draw(name);
            }
        }else for(auto& name:leaderPoses)draw(name);
    }else{
        if(key.empty()||!isdigit(key.back()))throw runtime_error("Missing style for "+key);
        Character model(key.substr(0,key.size()-1),key.back()-'0');
        scale=model.mounted?.74:.88;
        const auto poses=sequence();
        if(action){
            for(auto& pose:poses){
                if(pose.death>=0||find(levyPoses.begin(),levyPoses.end(),pose.name)!=levyPoses.end())continue;
                renderTurns(cells,pose.name,true,[&](){model.soldier(pose);});
            }
        }else for(auto& name:levyPoses){
            auto pose=find_if(poses.begin(),poses.end(),[&](auto& p){return p.name==name;});
            if(pose==poses.end())throw runtime_error("Missing levy pose "+name);
            renderTurns(cells,name,false,[&](){model.soldier(*pose);});
        }
    }
    pack(cells,action?key+"-action":key,argv[2],action?75:78);
    return 0;
}
