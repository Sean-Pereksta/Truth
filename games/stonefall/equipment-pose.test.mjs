import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHands,createWarrior,retireModel} from './figures.js';
import {Vector3} from './three.module.js';

function display(model,weapon,options={}){
  model.update({weapon,...options},.4);
  model.root.updateMatrixWorld(true);
  const visible={};
  model.root.traverseVisible(o=>{
    if(o.isMesh&&o.parent.userData.inventory)visible.main=o;
    if(o.isMesh&&o.parent.userData.offhand)visible.offhand=o;
  });
  return visible;
}

test('both axe edges face downrange, including after throwing and retrieving the first axe',()=>{
  for(const model of [createHands(),createWarrior(0,0)]){
    for(const axes of [2,1,0,1,2]){
      const {main,offhand}=display(model,22,{axes});
      assert.equal(!!main,axes===2);
      assert.equal(!!offhand,axes>=1);
      // Forge emits the blade along local +X with the poll at -X.
      for(const axe of [main,offhand].filter(Boolean)){
        const edge=new Vector3(1,0,0).transformDirection(axe.matrixWorld);
        assert.ok(edge.z<-.86&&Math.abs(edge.x)<.31);
      }
    }
    for(const weapon of [20,21]){
      const {main}=display(model,weapon);
      assert.ok(new Vector3(1,0,0).transformDirection(main.matrixWorld).z<-.65);
    }
    retireModel(model);
  }
});

test('shield stays in the left hand across view distances, mixed camera layers and bashes',()=>{
  for(const model of [createHands(),createWarrior(0,0)]){
    const {offhand:shield}=display(model,27);
    assert.equal(shield.parent.parent.name,'Left hand');
    const face=()=>new Vector3(0,1,0).transformDirection(shield.matrixWorld);
    assert.ok(face().x<-.28&&face().z<-.68,'shield face is visible from the left flank');
    const idle=face().z;
    for(const options of [{far:true},{farPanels:2},{farPanels:4},{guard:1}]){
      const {offhand}=display(model,27,options);
      assert.equal(offhand,shield);
      assert.equal(offhand.layers.mask,1);
    }
    assert.ok(face().z<idle,'guard squares the shield');
    assert.equal(display(model,27,{strikeStyle:'bash',attack:.64}).offhand,shield);
    assert.equal(display(model,27,{climb:true}).offhand,undefined);
    assert.equal(display(model,26).offhand,undefined);
    assert.equal(display(model,27).offhand,shield);
    retireModel(model);
  }
});
