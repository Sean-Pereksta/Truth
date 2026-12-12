// This mix belongs to the device. A multiplayer host cannot set guest volume.
const key='bannerlands.audio.v1';
const defaults={music:47,combat:80,ambient:62,command:77,muted:false,bugles:true};

export function readSoundSettings(){
  const mix={...defaults};
  try{
    const stored=JSON.parse(globalThis.localStorage?.getItem(key)||'{}');
    // Preserve the previous command-audio choice when migrating v1 saves.
    if(typeof stored.bugles!=='boolean'&&typeof stored.voices==='boolean')mix.bugles=stored.voices;
    for(const [name,value] of Object.entries(mix)){
      if(typeof value==='boolean'){
        if(typeof stored[name]==='boolean')mix[name]=stored[name];
      }else if(Number.isFinite(stored[name]))mix[name]=Math.max(0,Math.min(100,Math.round(stored[name])));
    }
  }catch{}
  return mix;
}

export function wireSoundSettings(mix,apply){
  const master=document.getElementById('soundButton');
  const bugles=document.getElementById('commandBugles');
  const display=()=>{
    master.textContent=mix.muted?'Off':'On';
    master.title=mix.muted?'Turn sound on':'Mute all sound';
    master.setAttribute('aria-pressed',String(!mix.muted));
    bugles.checked=mix.bugles;
  };
  const change=name=>{
    display();
    apply(name);
    try{globalThis.localStorage?.setItem(key,JSON.stringify(mix));}catch{}
  };
  master.onclick=()=>{mix.muted=!mix.muted;change('muted');};
  bugles.onchange=()=>{mix.bugles=bugles.checked;change('bugles');};
  for(const control of document.querySelectorAll('[data-audio-bus]')){
    const name=control.dataset.audioBus,output=control.parentNode.querySelector('output');
    control.value=mix[name];output.textContent=mix[name]+'%';
    control.oninput=()=>{
      mix[name]=Number(control.value);
      output.textContent=mix[name]+'%';
      change(name);
    };
  }
  display();
}
