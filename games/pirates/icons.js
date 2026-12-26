// A ship's signal book. No external sprites, IDs or font dependencies.
// Inherit the button's ink so a ready battery and an empty one can differ.
const line=(d,w=1.75)=>'<path d="'+d+'" stroke-width="'+w+'"/>'
const ink=(d,alpha=1)=>'<path fill="currentColor" fill-rule="evenodd" stroke="none" opacity="'+alpha+'" d="'+d+'"/>'
const ring=(x,y,r,w=1.75)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke-width="'+w+'"/>'
const stud=(x,y,r=1.25)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="currentColor" stroke="none"/>'
const mirror=art=>'<g transform="translate(24 0) scale(-1 1)">'+art+'</g>'
const wheel=(x,y)=>ring(x,y,2.25,1.55)+stud(x,y,.55)
const gun=ink('M3 5 5 4l3 7-2 1zM6.5 4.5l12 4a3.15 3.15 0 1 1-2.2 5.9l-7.5-3.1zM2.1 5.5l1-.5 3 7-1 .4z')+
  line('M9 13 7 15.5h14M5.4 3.8l3.1 7.3',1.4)+wheel(9,18.6)+wheel(17,18.6)
const flag=ink('M6.5 4c6.2-4.8 8.7 3.6 15-1.6L19 8l2.1 4.9c-5.7 4.9-9.1-3.8-14.6.4z')+
  line('M4.5 3v18',2)+stud(4.5,2.8,1.45)
const stairs=line('M2 20h5v-4h5v-4h5V8h5',2.2)
const trail=line('M2 8h4M2 12h6M2 16h4',1.5)
const coin=ring(12,12,9.2,1.8)+ring(12,12,6.55,1)+ink('M12 6.7 13.6 10.4 17 12l-3.4 1.6L12 17.3l-1.6-3.7L7 12l3.4-1.6z')
const person=stud(12,7,3.05)+ink('M6.6 20v-2c0-3.6 2.2-5.9 5.4-5.9s5.4 2.3 5.4 5.9v2z')
const marks={
  promote:line('M5 13l7-7 7 7M5 20l7-7 7 7',2.6),
  rush:ink('M2 4l10 8L2 20zm10 0 10 8-10 8z'),
  caret:line('M6 9l6 6 6-6',2.4),
  lock:line('M7 10V6a5 5 0 0 1 10 0v4M5 10h14v11H5zM12 14v3',2),
  plus:line('M12 4v16M4 12h16',2),
  search:ring(9.8,9.8,6.7,2.2)+line('M15 15l6 6',2.6),
  sliders:line('M3 6h5m4 0h9M3 12h12m4 0h2M3 18h2m4 0h12',2)+ring(10,6,2)+ring(17,12,2)+ring(7,18,2),
  fort:line('M2 21h20L20 8h-4V4h-3v3h-2V4H8v4H4L2 21ZM4 12h16M10 21v-4a2 2 0 1 1 4 0v4',1.8),
  close:line('M5 5l14 14M5 19 19 5',2.2),
  return:line('M20 18v-3a6 6 0 0 0-6-6H3m5-5L3 9l5 5',2),
  check:line('M3 12l6 6L21 5',2.8),
  port:gun,
  starboard:mirror(gun),
  ammo:ink('M2 20h20v2H2z')+ring(7,15,3.65,2)+ring(17,15,3.65,2)+ring(12,6.4,3.65,2)+
    line('M10.6 6.4q0-1.4 1.4-1.4M5.6 15q0-1.4 1.4-1.4M15.6 15q0-1.4 1.4-1.4',1.3),
  grapple:ring(5,19,2.45)+line('M6.8 17.2 17.5 6.5M5.5 6Q12 13 17 7q2-2 .5-5M18 18.5Q11 12 17 7q2-2 5-.5',2)+
    ink('M3 3l6 .8-4.6 5zM21 21l-.8-6-5 4.6z'),
  walk:stud(14.3,4,2.25)+line('M5 12 8 8l4-1 3 4 4 1M12 8l-1.8 5.2L15 16l1.3 5M10.5 13 8 18l-4 2.4',2.35),
  eye:line('M1.5 12Q12-2.3 22.5 12 12 26.3 1.5 12Z',2)+ring(12,12,3.65,1.6)+stud(12,12,1.7),
  anchor:ring(12,4.4,2.4)+line('M12 7v14M7.7 9h8.6M3.5 14.5Q4 20 12 21q8-1 8.5-6.5',2.2)+
    ink('M2 11.8l5.2 4.5-5.3.3zM22 11.8l-5.2 4.5 5.3.3z'),
  sail:ink('M10.4 3 2.7 15h7.7zM13 2.5c5 3.5 7.5 7.2 8.2 12.5H13q3.1-6 0-12.5M1.2 17h21.6l-4.5 4H5.5z')+
    line('M11.7 2v15',1),
  dock:line('M2 12h20M5 12V5h3v7M16 12V5h3v7M3 5h7M14 5h7M6 12v4m12-4v4M2 19q2.5 2.7 5 0t5 0 5 0 5 0',1.9),
  chest:line('M2.5 20V9a5 5 0 0 1 5-5h9a5 5 0 0 1 5 5v11zM3 11h6m6 0h6M7 5v15M17 5v15',1.75)+
    ink('M9.5 9H15v6H9.5zM11.6 11h1.3v2h-1.3z'),
  cut:ring(5.4,6,3)+ring(5.4,18,3)+line('M7.7 8 21 20M7.7 16 21 4',2)+
    line('M13 2v4m0 12v4',1.5),
  swing:line('M3 2a18.1 18.1 0 0 0 18 18M3 2l9 8M16 17l5 3-4.7 2',1.55)+
    stud(15.5,6.2,2.25)+line('M9.2 7.5 15 10l2.4 3 4-2M15 10l-2.9 4 2.1 2.4',2),
  claim:flag+line('M2 21h19l-5-4-4.5 2-4-2.5L3 21'),
  helm:ring(12,12,7,2)+ring(12,12,2.15,1.7)+Array.from({length:8},(_,i)=>
    '<g transform="rotate('+i*45+' 12 12)">'+line('M12 2v7.3',1.5)+stud(12,2,1.3)+'</g>').join(''),
  down:stairs+line('M4 3v8m-2.6-3L4 11l3.5-3',2.1),
  up:stairs+line('M8 10V2m-3.4 3.5L8 2l3.4 3.5',2.1),
  climb:line('M4 22 8 2m8 20 4-20M7.5 5h11.6M6.5 10h11.6M5.5 15H17M4.4 20H16',1.9),
  jump:stud(12.2,4.3,2.15)+line('M3.5 6 8 10l4-2 4.4-1.2L19 2M12 8l-1 5 6-1 3 3M11 13l-4 3-4-1',2.1)+
    line('M4 21h6m4 0h6M12 18v2',1.4),
  hammer:ink('M4 4c5.2-3.1 8-1.9 11.5 1.6l2 2 1.6-1.5 3.1 3.1-5.5 5.5-3.1-3.1 1.1-1.1-4.4-4.4Q8 3.7 4 4M11.2 9 14 11.8 4 22 1.6 19.3z'),
  sword:ink('M7 14C12 13 18 7 21.8 1.2 22 9.7 17.6 15 10 17z')+
    line('M4 11.4 12.6 20M7.4 16.6 3 21M4 12q-6 10 6.8 6',1.85)+stud(3,21,1.45),
  shield:line('M12 2q4 3 9 3c0 9-3 14-9 17Q3 17.5 3 5q5 0 9-3Z',1.9)+
    ink('M12 5.2Q14.5 7 18 7.4 17.6 15 12 18.7Z'),
  pistol:ink('M2 5h16v4H2zM3 9h14l5 9.5-4.6 2.1-4-8.2H5z')+
    line('M9 11q-1 6 5 3M17 7l2-4m-3 0h3M2 4v6',1.8),
  dodge:trail+line('M8 5l7 7-7 7m7-14 7 7-7 7',2.55),
  rally:ink('M2 10h6Q15 9 19 4v16q-4-5-11-6H2z')+line('M21 3v18M5 14q-1 7 6 4l2-3',1.8),
  retreat:line('M12 4H7q-4 0-4 4v2M8 6l-5 5-2-5',1.8)+
    ink('M4 15h7V9h3l8 8-8 6h-3v-4H4z'),
  trade:line('M2 7h19m-4-4 4 4-4 4M22 17H3m4 4-4-4 4-4',2.1),
  chart:line('M2 5l6-2 8 2 6-2v16l-6 2-8-2-6 2ZM8 3v16M16 5v16',1.65)+line('M10.2 9.8l3.6 4.4m0-4.4-3.6 4.4',1.55),
  fleet:ink('M2 10l4-7v7zM7.5 3l4 7h-4zM1 11.5h10L8 14H3zM13 10l4-7v7zM18.5 3l4 7h-4zM13 11.5h10L21 14h-5zM7 17l4-5v5zM13 12l4 5h-4zM5 18.4h14l-3 3.2H8z'),
  orders:line('M7 4H4v18h16V4h-3M9 2h6v4H9zM7 11l1.4 1.4L11 9.7m2 1.3h4M7 16.5l1.4 1.4 2.6-2.7m2 1.5h4',1.75),
  menu:line('M3 5h18M3 12h18M3 19h18',2.4),
  more:stud(4,12,2)+stud(12,12,2)+stud(20,12,2),
  compass:ring(12,12,9.3,1.7)+ink('M18 6l-3.4 8.6L6 18l3.4-8.6zM11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0')+
    line('M12 2v2m0 16v2M2 12h2m16 0h2',1.5),
  crew:person+stud(4.8,9.7,2.25)+stud(19.2,9.7,2.25)+
    ink('M1 18v-1q0-3.5 5.2-3.5Q5 15 5 18zM23 18v-1q0-3.5-5.2-3.5Q19 15 19 18z'),
  gold:coin,
  musket:ink('M1 18l6.6-4.9 1.1-2.5 2.3-1.8 2.4 2.3-2.4 2.4-1.9.5-4.3 7.6Z')+
    line('M10.5 10.5 20 2m-8 10 9-8M9.5 9l-2-1m6.3 1.9-2-2m5.5-1.2-2-2M9.2 14q4 3 4.5-2.7',1.45),
  timber:line('M2.5 13.5 13 3a3.4 3.4 0 0 1 5 4.8L7.7 18.4M10.7 20l10-10q3.3 2.6.8 5.3l-5 5a4 4 0 0 1-5.8-.3Z',1.8)+
    ring(5,16,3.6,1.7)+stud(5,16)+line('M10 11l4-4m0 10.5 3.8-3.8',1.4),
  leak:ink('M12 1C9 6 6 8 6 11.5a6 6 0 0 0 12 0C18 8 15 6 12 1M9 9q-2 5 3 6v-1.8q-2.7-.7-1.5-4z')+
    line('M2 19.6q2.5 2.4 5 0t5 0 5 0 5 0',1.85),
  flag
}
export function icon(name){
  return '<svg class="helm-icon" aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+
    (Object.hasOwn(marks,name)?marks[name]:marks.more)+'</svg>'
}
