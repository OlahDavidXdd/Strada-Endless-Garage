import * as T from 'three'
import {bmwAt} from './bmw.js'

// Hand-shaped cross sections, distinct glazing outlines and original detail
// meshes. All dimensions are game scale; these are fan-made interpretations.
export function bmwCoach(id,donor,lite=false){
  const car=bmwAt(id)
  const {style,face,cabin,nose,tail,width,roof,offset,radius,front,rear}=car.body
  const W=width/2,L=nose+tail
  const suv=style==='suv',old=style==='classic',open=style==='roadster'
  const long=style==='touring'||suv
  const sedan=style==='sedan'||old
  const belt=suv?1.062:old?.743:.795
  const c0=-nose+(open?.425:suv?.282:.32)*L+cabin
  const c1=tail-(long?.055:sedan?.195:open?.158:.115)*L
  const pillar0=c0+(old?.073:.109)*L
  const pillar1=c1-(long?.031:sedan?.092:open?.056:.113)*L
  const sections=[-1,-.974,-.925,-.8,-.52,-.2,0,.32,.62,.84,.948,.987,1]
    .map(t=>t<0?t*nose:t*tail)
  const arch=radius+.055
  for(const z of [front,rear])for(const dx of [-1,-.916,-.78,-.56,-.27,0,.27,.56,.78,.916,1])sections.push(z+arch*dx)
  const stations=[...new Set(sections)].sort((a,b)=>a-b)
  const points=[],normals=[],finish=[],indices=[]
  const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3()
  function tri(p,q,r,m,normal){
    a.set(q[0]-p[0],q[1]-p[1],q[2]-p[2])
    b.set(r[0]-p[0],r[1]-p[1],r[2]-p[2])
    n.crossVectors(a,b)
    if(n.lengthSq()<1e-14)return
    n.normalize()
    if(normal&&n.dot(normal)<0)n.negate()
    const i=points.length/3
    points.push(...p,...q,...r)
    for(let j=0;j<3;j++){
      normals.push(Math.round(n.x*32767),Math.round(n.y*32767),Math.round(n.z*32767))
      finish.push(m,244)
    }
    indices.push(i,i+1,i+2)
  }
  function quad(p,q,r,s,m,normal){tri(p,q,r,m,normal);tri(p,r,s,m,normal)}
  function part(geometry,m,transform){
    geometry.applyMatrix4(transform)
    const p=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),i=geometry.index
    const read=j=>[p.getX(j),p.getY(j),p.getZ(j)]
    for(let k=0;k<(i?.count??p.count);k+=3){
      const ids=[k,k+1,k+2].map(j=>i?i.getX(j):j)
      const j=ids[0]
      tri(...ids.map(read),m,normal?new T.Vector3().fromBufferAttribute(normal,j):undefined)
    }
    geometry.dispose()
  }
  const matrix=new T.Matrix4(),rotation=new T.Matrix4(),scale=new T.Matrix4()
  function oval(x,y,z,w,h,d,m,tilt=0){
    matrix.makeTranslation(x,y,z).multiply(rotation.makeRotationY(tilt)).multiply(scale.makeScale(w,h,d))
    part(new T.SphereGeometry(1,lite?9:14,lite?5:8),m,matrix)
  }
  function slab(x,y,z,w,h,d,m,tilt=0){
    const R=Math.min(.025,w*.21,h*.21)
    const shape=new T.Shape()
    shape.moveTo(-w/2,-h/2+R);shape.quadraticCurveTo(-w/2,-h/2,-w/2+R,-h/2)
    shape.lineTo(w/2-R,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+R)
    shape.lineTo(w/2,h/2-R);shape.quadraticCurveTo(w/2,h/2,w/2-R,h/2)
    shape.lineTo(-w/2+R,h/2);shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-R)
    shape.closePath()
    matrix.makeTranslation(x,y,z-d/2).multiply(rotation.makeRotationZ(tilt))
    part(new T.ExtrudeGeometry(shape,{depth:d,steps:1,bevelEnabled:false,curveSegments:2}),m,matrix)
  }

  const left=new T.Vector3(-1,0,0),right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0)
  function side(z){
    const end=z<0?-z/nose:z/tail
    const round=end**(old?7:5)
    const flare=Math.max(0,1-Math.min(Math.abs(z-front),Math.abs(z-rear))/(arch*1.6))*.033
    const width=W*(.965-.145*round)+flare
    const taper=round*(suv?.12:.165)
    const crown=belt-taper+(z<-.45?.035:0)
    const delta=Math.min(Math.abs(z-front),Math.abs(z-rear))/arch
    const rocker=suv?.262:.188
    const sill=delta<1?Math.max(rocker,radius+arch*Math.sqrt(Math.max(0,1-delta*delta))):rocker
    return [[width*.88,Math.max(rocker-.034,sill-.022)],
      [width,Math.max(sill,crown*.61)],
      [width*.994,Math.max(sill+.013,crown*.805)],
      [width*.951,crown],
      [width*.68,crown+.049],
      [0,crown+.061]]
  }
  for(const sign of [-1,1]){
    const facing=sign<0?left:right
    for(let i=1;i<stations.length;i++){
      const lo=stations[i-1],hi=stations[i],p=side(lo),q=side(hi)
      for(let j=1;j<p.length;j++){
        const [u,v]=p[j-1],[x,y]=p[j],[U,V]=q[j-1],[X,Y]=q[j]
        quad([sign*u,v,lo],[sign*U,V,hi],[sign*X,Y,hi],[sign*x,y,lo],j===1?2:0,j>=4?up:facing)
      }
    }
    for(const z of [front,rear])for(let i=0;i<14;i++){
      const f=i/14*Math.PI,g=(i+1)/14*Math.PI
      const u=z+arch*Math.cos(f),v=z+arch*Math.cos(g)
      const y=radius+arch*Math.sin(f),h=radius+arch*Math.sin(g)
      if(y<(suv?.259:.183)||h<(suv?.259:.183))continue
      const U=sign*side(u)[1][0],V=sign*side(v)[1][0]
      quad([U,y,u],[V,h,v],[V*.992,h+.023,v],[U*.992,y+.023,u],suv?3:2,facing)
    }
  }
  for(const [z,zdir] of [[-nose,-1],[tail,1]]){
    const section=side(z),x=section[3][0],h=section[3][1],w=section[1][0]
    const normal=new T.Vector3(0,0,zdir)
    quad([-x,h,z],[x,h,z],[w,.435,z],[-w,.435,z],0,normal)
    quad([-w,.435,z],[w,.435,z],[w*.93,suv?.274:.198,z],[-w*.93,suv?.274:.198,z],2,normal)
  }

  const lower=W*(suv?.86:.84)
  const upper=W*(old?.72:suv?.745:.677)
  const Y=belt+.041
  function strip(z0,z1,frontH,backH,w0,w1,glass){
    const N=new T.Vector3(0,1,z0<0?-1:1)
    quad([-w0,frontH,z0],[w0,frontH,z0],[w1,backH,z1],[-w1,backH,z1],glass,N)
  }
  const top=open?roof-.026:roof
  strip(c0,pillar0,Y,top,lower,upper,1)
  if(!open){
    strip(pillar0,pillar1,roof,roof-(long?.012:.036),upper,upper*.976,0)
    strip(pillar1,c1,roof-(long?.012:.036),Y,upper*.976,lower*.982,1)
  }else{
    // A broad rear tonneau and twin head restraints for the open cabin.
    strip(pillar0-.037,pillar0,top-.018,top,upper,upper,2)
    strip(c0+.12,c1,Y+.026,Y+.021,lower*.98,lower*.95,14)
    for(const sign of [-1,1])oval(sign*.297,Y+.186,c1-.322,.147,.179,.104,2)
  }
  for(const sign of [-1,1]){
    const normal=sign<0?left:right
    if(!open){
      const sideP=(z,t,d)=>[sign*(lower+(upper-lower)*t+d),Y+(roof-Y)*t,z]
      const zLead=(c0+pillar0)*.5
      const zRear=c1-.097
      quad([sign*lower,Y,c0],[sign*upper,roof,pillar0],
        [sign*upper*.976,roof-(long?.012:.036),pillar1],
        [sign*lower*.982,Y,c1],2,normal)
      const mid=pillar0+(pillar1-pillar0)*(long?.54:sedan?.49:.61)
      for(const [u,v,U,V] of [[c0+.082,mid-.028,pillar0+.044,mid-.045],[mid+.026,zRear,mid+.012,pillar1-.046]]){
        quad(sideP(u,.075,.011),sideP(U,.899,.012),sideP(V,.899,.012),sideP(v,.075,.011),1,normal)
      }
      if(long){
        const gl=(c1+pillar1)*.5
        quad(sideP(zRear+.026,.126,.014),sideP(pillar1-.025,.81,.015),
          sideP(pillar1+.019,.72,.012),sideP(gl+.046,.126,.012),1,normal)
      }
      for(const z of sedan||long?[zLead+.52,zLead+1.23]:[zLead+.67]){
        oval(sign*(side(z)[3][0]+.018),Y-.113,z,.023,.022,.087,3)
      }
    }
    const mirrorZ=c0+.08
    oval(sign*(W+.017),Y+.046,mirrorZ,.134,.061,.101,0,sign*.15)
    oval(sign*(W+.024),Y+.046,mirrorZ+.083,.102,.039,.018,5)
  }

  const nZ=-nose-.009,rZ=tail+.009
  const noseY=belt-(suv?.177:old?.238:.205)
  const tall=face==='tall',round=face==='round'
  const gw=face==='wide'?.229:tall?.197:round?.111:.163
  const gh=face==='wide'?.198:tall?.355:round?.149:.153
  for(const sign of [-1,1]){
    const x=sign*(gw*.52+.016),y=noseY-(tall?.098:.012)
    slab(x,y,nZ,gw+.024,gh+.019,.023,old?5:3,sign*(tall?.084:.034))
    slab(x,y,nZ-.020,gw,gh,.015,2,sign*(tall?.084:.034))
    for(let i=-2;i<=2;i++)slab(x+i*gw*.126,y,nZ-.031,.009,gh*.79,.008,old?5:4)
    if(round){
      for(const [x,r] of [[W*.385,.105],[W*.61,.089]]){
        oval(sign*x,noseY,nZ,.111,.109,.04,2)
        oval(sign*x,noseY,nZ-.032,r*.85,r*.85,.014,10)
      }
    }else{
      const px=sign*W*(tall?.59:.54),py=noseY+.032
      slab(px,py,nZ,.32,.083,.026,1,-sign*.105)
      const split=face==='quad'||face==='angular'
      if(split)for(const d of [-.066,.066])oval(px+d,py,nZ-.014,.045,.026,.016,10)
      else slab(px,py-.013,nZ-.016,.265,.022,.023,10,-sign*.105)
    }
    slab(sign*W*.565,belt-(suv?.464:.423),nZ+.001,W*.48,suv?.111:.084,.031,3,sign*.042)
    const tx=sign*W*.635,ty=belt-.177
    slab(tx,ty,rZ,W*.418,old?.119:.084,.022,2)
    slab(tx,ty+.015,rZ+.016,W*.394,.03,.021,9)
    slab(tx+sign*W*.107,ty-.017,rZ+.017,W*.181,.024,.021,8)
    if(!old)slab(tx+sign*W*.163,ty+.034,rZ+.019,.031,.061,.018,9)
    for(const d of [-.055,.055])oval(sign*W*.56+d,suv?.367:.261,rZ+.012,.044,.035,.038,5)
  }
  slab(0,belt-.285,rZ,.265,.091,.022,11)
  slab(0,belt-.312-.052*(suv?1:0),nZ,.277,.064,.022,3)
  if(style==='fastback'||car.name==='BMW M3 E30'){
    slab(0,belt-.019,tail-.137,W*1.4,.046,.144,0)
    for(const sign of [-1,1])slab(sign*W*.55,belt-.057,tail-.137,.063,.071,.074,2)
  }
  if(long){
    for(const sign of [-1,1])for(const z of [pillar0+.223,pillar1-.185]){
      oval(sign*upper*.75,roof+.013,z,.028,.026,.34,4)
    }
  }

  const body=new T.BufferGeometry()
  body.setAttribute('position',new T.Float32BufferAttribute(points,3))
  body.setAttribute('normal',new T.BufferAttribute(Int16Array.from(normals),3,true))
  body.setAttribute('finish',new T.BufferAttribute(Uint8Array.from(finish),2))
  body.setIndex(new T.Uint32BufferAttribute(indices,1))
  body.computeBoundingSphere()
  const wheel=donor.wheel.clone()
  const ratio=radius/donor.radius
  for(let i=0;i<wheel.attributes.position.count;i++){
    const p=wheel.attributes.position
    p.setXYZ(i,p.getX(i)*(suv?1.08:old?.9:1),p.getY(i)*ratio,p.getZ(i)*ratio)
  }
  wheel.computeBoundingSphere()
  return {id:car.body.donor,playerId:id,variant:car.body.donor,label:car.name,custom:true,lite,
    offset,radius,frontRadius:radius,front,rear,tail,body,wheel}
}
