// Small independent crew sprites let a team work and walk beside a moving
// wagon without having to duplicate the vehicle in every stride and livery.
#define main levySheetMain
#include "levies.cpp"
#undef main

int main(int argc,char** argv){
    if(argc!=2)return 2;
    constexpr int w=64,h=80,ax=w/2,ay=69,angles=16;
    vector<Pose> poses={{"idle"}};
    for(int i=0;i<8;i++)poses.push_back({"walk"+to_string(i),i});
    poses.push_back({"seat"});
    poses.push_back({"load"});
    const int width=poses.size()*w,height=angles*h;
    vector<uint8_t> pixels(width*height*4);
    for(auto& p:paint)p.z=-999;
    Character worker("engineer",1);
    worker.carrier=true;
    scale=.57;
    for(int row=0;row<angles;row++){
        for(int col=0;col<int(poses.size());col++){
            lx=ty=N;rx=by=0;
            heading=row*pi*2/angles;
            worker.soldier(poses[col]);
            auto f=capture(poses[col].name);
            const int x=ax-f.ax,y=ay-f.ay;
            if(x<1||y<1||x+f.w>=w||y+f.h>=h){
                cerr<<"Crew pose outside cell: "<<row<<" "<<f.name<<" "<<x<<","<<y<<" "<<f.w<<"x"<<f.h<<endl;
                return 1;
            }
            for(int j=0;j<f.h;j++){
                const int offset=((row*h+y+j)*width+col*w+x)*4;
                memcpy(&pixels[offset],&f.data[j*f.w*4],f.w*4);
            }
        }
    }
    uint8_t* encoded=nullptr;
    const size_t count=WebPEncodeRGBA(pixels.data(),width,height,width*4,87,&encoded);
    FILE* out=fopen(argv[1],"wb");
    if(!out||!count)return 1;
    const size_t size=fwrite(encoded,1,count,out);
    WebPFree(encoded);
    return fclose(out)||count!=size;
}
