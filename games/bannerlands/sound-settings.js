// This mix belongs to the device. A multiplayer host cannot set guest volume.
const key='bannerlands.audio.v1';
const defaults={music:47,combat:80,ambient:62,command:77,muted:false,voices:true};

export function readSoundSettings(){
  const mix={...defaults};
  try{
    const stored=JSON.parse(globalThis.localStorage?.getItem(key)||'{}');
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
  const voices=document.getElementById('commandVoices');
  const display=()=>{
    master.textContent=mix.muted?'Off':'On';
    master.title=mix.muted?'Turn sound on':'Mute all sound';
    master.setAttribute('aria-pressed',String(!mix.muted));
    voices.checked=mix.voices;
  };
  const change=name=>{
    display();
    apply(name);
    try{globalThis.localStorage?.setItem(key,JSON.stringify(mix));}catch{}
  };
  master.onclick=()=>{mix.muted=!mix.muted;change('muted');};
  voices.onchange=()=>{mix.voices=voices.checked;change('voices');};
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
