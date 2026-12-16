import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {framing,poseCamera,tallCrown} from './inspection.js';
import {createWarrior,retireModel} from './figures.js';
import {armorSets} from './equipment.js';

test('the inspection card leaves the face, hair and crown in frame at every zoom',()=>{
  const lens=new T.PerspectiveCamera(35,1,.075,500);
  const bg=new T.Texture();
  const bounds=new T.Box3(),corner=new T.Vector3();
  for(let id=0;id<4;id++)for(const [set] of armorSets.entries()){
    const model=createWarrior(0,id,true,set);
    const helmet=model.root.getObjectByName('Helmet');
    const high=tallCrown(id,set);
    for(const angle of [0,.8,1.56,2.4,3.1]){
      model.update({time:3.14+.6*angle,weapon:2});
      model.root.rotation.y=Math.PI+angle;
      model.root.updateMatrixWorld(true);
      bounds.setFromObject(helmet,true);
      for(const [w,h] of [[1920,1080],[320,568],[420,980],[812,375],[1024,1024],[560,550]]){
        for(const frame of [0,1,2]){
          const {x,y}=framing(w,h,frame,high);
          poseCamera(lens,bg,w,h,frame,high);
          lens.updateMatrixWorld(true);
          for(let i=0;i<8;i++){
            corner.set(i&1?bounds.min.x:bounds.max.x,i&2?bounds.min.y:bounds.max.y,
              i&4?bounds.min.z:bounds.max.z).project(lens);
            const u=(1+corner.x)*w/2,v=(1-corner.y)*h/2;
            assert.ok(u>0&&v>0&&u<w-2*x&&v<h-2*y,
              'Clipped warrior '+id+', set '+set+', view '+frame+' at '+w+' × '+h);
          }
        }
      }
    }
    retireModel(model);
  }
  bg.dispose();
});
