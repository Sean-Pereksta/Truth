// The regular army shares a low profile. Infantry wear steel, bowmen wear
// soft caps and leather, and riders have swept crests and matching tack.
// All three dress variations retain a large area of the owner's livery.
void lineCrest(V p,V f,V r,V up,double flow){
    auto at=[&](double x,double y,double z){return p+f*x+r*y+up*z;};
    if(archer){
        if(style==0){
            // Turned leather cap with a small, trailing white cockade.
            body(at(-4,0,8),f*12,r*11,up*7,leather);
            pipe(at(-1,0,4),at(-2,0,8),12,11,boot,.92);
            pipe(at(-2,0,7),at(-2,0,9),11.6,11.5,brass,.92);
            pinion(at(2,-10,6),at(-21-flow,-12,17+flow),up*4+f*2,r*(-2));
            ball(at(2,-11,6),2.6,2.6,2.6,brass);
        }else if(style==1){
            // Soft, pointed hood with a contrasting folded face opening.
            V crown=at(-4,0,8),tip=at(-20-flow,0,8+flow);
            body(crown,f*10,r*11,up*8,team);
            pipe(crown,tip,8.5,.8,team);
            for(int s:{-1,1}){
                V brow=at(7,s*7,7),cheek=at(5,s*9,-4);
                rod(at(6,0,12),brow,2.3,linen);
                rod(brow,cheek,2.3,linen);
                pipe(cheek,at(-2,s*12,-13),3.8,5,fold);
            }
        }else{
            // Close-fitting iron cap with a split linen coif and leather band.
            body(at(-1,0,6),f*10.5,r*10.5,up*8,iron);
            pipe(at(0,0,4),at(-1,0,8),11,11,leather);
            ring(at(0,0,4),at(-1,0,8),.85,11.1,brass);
            for(int s:{-1,1}){
                V root=at(0,10*s,6),tip=at(-11-flow,s*10,-9+flow);
                pipe(root,tip,4.6,3.3,ivory);
                ball(root,2,2,2,gold);
            }
        }
        return;
    }

    // Three helmet profiles: nasal helm, broad kettle brim and flat top.
    if(style==0){
        pipe(at(0,0,5),at(-2,0,18),10.7,1.8,steel);
        for(int s:{-1,1}){
            rod(at(-2,0,18),at(0,10*s,5),1.45,brass);
            pipe(at(0,s*8,4),at(-3,s*9,-8),3.7,3,iron);
        }
        rod(at(-2,0,18),at(10,0,5),1.6,rim);
        rod(at(10,0,5),at(10,0,-3),1.45,brass);
    }else if(style==1){
        pipe(at(0,0,3),at(-1,0,9),15,9,iron);
        ring(at(0,0,3),at(-1,0,9),0,15.4,rim,1.5);
        body(at(-1,0,8),f*10,r*10,up*6,steel);
        pipe(at(-1,0,8),at(-1,0,10.5),10.6,10.3,brass);
    }else{
        pipe(at(0,0,3),at(-1,0,15),10.1,10.9,steel,1,10);
        ring(at(0,0,3),at(-1,0,15),.76,11.5,brass,2.7);
        body(at(-1,0,15),f*10.4,r*10.4,up*1.8,rim);
        for(int s:{-1,1}){
            V side=at(3,9*s,3);
            rod(at(11,0,2),side,1.8,coal);
            rod(side,at(-1,s*8,-7),2.4,iron);
            ball(side,1.9,1.9,1.9,gold);
        }
        rod(at(10,0,13),at(10,0,-6),1.6,gold);
    }
    if(!mounted)return;
    // A compact comb, short horsehair tassel or twin streamers. Leave the
    // high, wide silhouettes to the mounted specialists.
    if(style==0){
        V top=at(-2,0,17),crest=at(-9,0,23);
        pipe(top,crest,2.7,5.1,team);
        ball(crest,5.1,5.1,5.1,team);
        pipe(crest,at(-24-flow,0,13+flow),5.1,.6,team);
        rod(crest+up*4,at(-23-flow,0,14+flow),1.4,ivory);
    }else if(style==1){
        V root=at(-3,0,12);
        for(int j=-2;j<=2;j++){
            V tuft=at(-9,3*j,20-abs(j)*2);
            pipe(root,tuft,2,3.6,j?ivory:team);
            pipe(tuft,at(-17-flow,j*3,6+flow-2*abs(j)),3.6,.6,j?linen:fold);
        }
        ring(root,root+up*8,.1,4.7,gold,3);
    }else{
        for(int s:{-1,1}){
            V root=at(-2,s*6,12),bend=at(-11,s*8,19);
            pipe(root,bend,3,4.4,s>0?team:ivory);
            pipe(bend,at(-26-flow,s*9,17+flow),4.4,.4,s>0?team:ivory);
        }
    }
}

void lineMantle(V torso,V hips,V lateral,double a,bool run){
    const uint32_t trim=style==0?brass:style==1?rim:gold;
    const V chest=mix(hips,torso,.66)+X*13;
    for(int s:{-1,1}){
        V out=lateral*s,arm=torso+out*14;
        if(archer){
            // Scalloped leather collar over a soft hood and crossed straps.
            V collar=arm-X*2+Z*2;
            body(collar,X*11,out*10,Z*7,style==1?fold:style==2?linen:leather);
            for(int j=-1;j<=1;j++){
                V top=collar+X*(j*6)+out*5;
                V edge=top+out*3-Z*(11-abs(j)*4)-X*(2+run*3+a);
                pipe(top,edge,4,2.3,style==2?iron:leather);
                ring(top,edge,.8,2.9,trim);
            }
            rod(arm+X*7+Z*2,chest-out*7-Z*8,2.5,boot);
        }else{
            // Three-quarter shells, overlapping lames, or a smooth dome
            // and central ridge. All follow the shoulder's attack twist.
            uint32_t finish=style==1?iron:steel;
            double width=mounted?13:11;
            V top=arm+Z*2;
            body(top,X*width,out*(width-.5),Z*8.6,finish);
            if(style==0){
                V seam=top+out*(width-.4);
                rod(top+Z*8.6,seam,1.5,rim);
                ball(seam,2.8,2.8,2.8,brass);
            }else if(style==1){
                for(int j=0;j<2;j++){
                    V edge=arm+out*(j*2)-Z*(j*4);
                    pipe(edge+Z*2,edge-Z*2,width-1,width,steel,.93);
                    ring(edge+Z*2,edge-Z*2,.83,width+.2,brass,1.3);
                }
            }else{
                V centre=top+out*(width-1);
                pipe(centre,centre+out*2,7.5,7.2,brass);
                pipe(centre+out*2,centre+out*3,5.7,5.7,team);
                ball(centre+out*3,2.4,2.4,2.4,rim);
            }
            V clasp=arm+X*(width-1)+Z*2;
            rod(clasp,chest,2.4,trim);
            ball(clasp,3.4,3.4,3.4,trim);
            // A folded shoulder cape in the owner's colour.
            V tip=arm-X*(16+run*6+a*2)+out*6-Z*(16+style*3);
            quad(top+Z*6,top+out*7+Z*4,tip,tip-out*10,team);
            rod(top+out*7+Z*4,tip,1.5,trim);
        }
    }
    ball(chest,3,4,4,trim);
    if(!archer)return;
    // A pale, fanned quiver above one shoulder is visible from the rear.
    V mouth=torso+V{-17,12,8};
    for(int j=-2;j<=2;j++){
        V tip=mouth+V{-6.+j*3,11.+j*2,17.-abs(j)*3};
        rod(mouth,tip,1.05,oak);
        pipe(mix(mouth,tip,.55),tip,2.5,1.4,j==0?team:ivory);
    }
}

void lineBarding(V rump,V shoulder,V spine,V neck,V nose,double a,double b,bool run){
    const uint32_t trim=style==0?brass:style==1?rim:gold;
    const uint32_t plate=style==0?leather:style==1?iron:steel;
    V brow=neck+X*10+Z*9,bridge=nose+X*6+Z*4;
    V boss=shoulder+X*18-Z*4;
    for(int s:{-1,1}){
        V out=Y*s;
        V cheek=neck+out*9+X*3+Z*5;
        quad(brow,cheek,bridge+out*4,bridge,plate);
        rod(cheek,bridge+out*4,1.55,trim);
        V pad=shoulder+out*16;
        body(pad,X*13,Y*5,Z*14,plate);
        rod(pad+out*4+Z*5,boss,2.5,trim);
        ball(pad+out*5,3.8,2.5,3.8,trim);
        // Each saddle blanket bends with the hindquarters. Its high contrast
        // hem repeats the same circle, point or square as the rider's shield.
        V front=spine+out*20-X*8+Z*9,back=rump+out*19-X*11+Z*6;
        V edge=mix(front,back,.5)+out*2-X*(a*2+run*5)-Z*(25+b*2);
        for(int j=0;j<6;j++){
            auto stitch=[&](double t){
                double drop=style==0?10*sin(pi*t):style==1?14*(1-abs(2*t-1)):7;
                return edge+X*((.5-t)*30)-Z*drop;
            };
            double t=j/6.,u=(j+1)/6.;
            V l=stitch(t),r=stitch(u);
            quad(mix(front,back,t),mix(front,back,u),r,l,j%2?team:fold);
            rod(l,r,1.45,trim);
        }
        V mark=edge+out*2+Z*7;
        if(style==0){
            pipe(mark,mark+out*2,7,7,ivory);
            pipe(mark+out*2,mark+out*3,4,4,team);
        }else if(style==1){
            for(int i:{-1,1})rod(mark-Z*5,mark+X*(i*9)+Z*3,2.3,ivory);
        }else{
            for(int i:{-1,1})quad(mark,mark+X*(i*8),mark+X*(i*8)+Z*(i*8),mark+Z*(i*8),ivory);
        }
    }
    rod(brow,bridge,1.6,trim);
    ball(boss,4.6,5,5,trim);
}

void lineBow(V left,V arrow,V curve,double span,bool firing){
    // Broad bent limbs, wrapped grip and contrasting tips. The original
    // string and release positions stay shared with the animation.
    uint32_t timber=style==0?0xc28345:style==1?0x83492e:0x563132;
    for(int s:{-1,1}){
        V mid=left+curve*(s*22)-arrow*(span*.12);
        V end=left+curve*(s*39)-arrow*(4+span*.36);
        V bend=mix(left,mid,.65)+arrow*(firing?1.2:.7);
        pipe(left,bend,2.9,2.6,timber);
        pipe(bend,mid,2.6,2.2,timber);
        pipe(mid,end,2.2,1.3,timber);
        rod(bend+arrow*2,mid+arrow*1.8,.85,linen);
        ring(left,bend,.45,3.1,brass,3);
        ring(mid,end,.63,1.94,ivory,4.5);
        ball(end,1.65,1.65,1.65,brass);
    }
}
