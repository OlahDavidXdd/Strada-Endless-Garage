// Fan-made game presets. Geometry and handling are interpretations, not
// manufacturer CAD, licensed replicas, or measured vehicle simulations.
export const stockCarCount=3

function model(name,year,type,power,weight,speed,grip,tint,body,physics){
  const [width,length,roof,track,wheelbase,style,face,cabin,donor]=body
  const [redline,drive,front,corner,spring,delivery,shift,sound]=physics
  const edge=width/2,nose=length*.505,tail=length-nose,wb=wheelbase
  const radius=style==='suv'?.375:style==='classic'?.318:style==='roadster'?.322:.343
  const offset=track/2
  const gears=(redline>7900?[.28,.43,.58,.72,.86,1.04]:drive>0?[.21,.33,.46,.59,.72,.85,.98,1.12]:[.25,.39,.54,.69,.84,1.04])
    .map(r=>Math.round(speed*r))
  return {name:'BMW '+name,make:'BMW',year:String(year),type,power,weight,speed,grip,edge,tint,sound,
    body:{width,roof,style,face,cabin,donor,offset,radius,nose,tail,front:-wb*.49,rear:wb*.51},
    setup:{wb,radius,front,height:style==='suv'?.68:style==='roadster'?.46:.51,
      inertia:1.55*(length/4.55)**2,drive,nose,tail,redline,gears,corner,
      aero:grip>1.08?.000132:.000078,delivery,spring,brakes:drive>0?.638:.62,
      lock:style==='suv'?.46:.51,boost:1,shift}}
}

export const bmwLineup=[
  model('2002 Turbo',1974,'Turbocharged inline four · RWD',170,1080,211,.87,4,[1.66,4.23,1.40,1.38,2.50,'classic','round',-.02,2],[6500,0,.53,8.6,.79,.263,.235,2]),
  model('M3 E30',1989,'Naturally aspirated inline four · RWD',215,1200,240,.97,7,[1.71,4.36,1.36,1.43,2.57,'classic','round',-.03,2],[7350,0,.53,9.5,.91,.095,.193,2]),
  model('M3 E46',2003,'Naturally aspirated inline six · RWD',343,1495,270,1.045,6,[1.79,4.49,1.37,1.51,2.73,'coupe','quad',.04,0],[8000,0,.51,10.3,1,.087,.165,0]),
  model('M3 E92',2011,'Naturally aspirated V8 · RWD',420,1580,285,1.07,0,[1.83,4.62,1.39,1.55,2.76,'coupe','blade',.07,0],[8400,0,.51,10.7,1.06,.074,.117,1]),
  model('M5 E60',2007,'Naturally aspirated V10 · RWD',507,1830,305,1.036,5,[1.85,4.86,1.45,1.57,2.89,'sedan','blade',.07,1],[8250,0,.53,10.6,.94,.085,.134,1]),
  model('M2 F87',2018,'Turbocharged inline six · RWD',410,1550,280,1.078,6,[1.85,4.47,1.42,1.56,2.69,'coupe','angular',0,0],[7600,0,.52,11.3,1.09,.135,.13,0]),
  model('M4 G82 Competition',2024,'Twin-turbo inline six · AWD',530,1775,290,1.13,2,[1.89,4.80,1.39,1.60,2.86,'fastback','tall',.12,1],[7200,.32,.52,11.9,1.13,.124,.091,0]),
  model('M3 G81 Touring',2024,'Twin-turbo inline six · AWD',510,1865,280,1.092,3,[1.90,4.79,1.45,1.62,2.86,'touring','tall',.10,1],[7200,.35,.53,11.05,1.01,.128,.091,0]),
  model('Z4 M Roadster',2007,'Naturally aspirated inline six · RWD',343,1485,265,1.025,7,[1.79,4.11,1.30,1.52,2.50,'roadster','blade',.33,0],[8000,0,.50,10.9,.98,.088,.155,0]),
  model('X5 M F95',2024,'Twin-turbo V8 · AWD',625,2355,290,1.016,0,[2.10,4.95,1.72,1.69,2.97,'suv','wide',.08,1],[7200,.42,.55,9.8,.88,.146,.098,1])
]
export const playerCarCount=stockCarCount+bmwLineup.length
export const bmwAt=id=>bmwLineup[id-stockCarCount]
