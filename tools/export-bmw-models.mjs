import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {bmwLineup,stockCarCount} from '../src/bmw.js'
import {bmwCoach} from '../src/bmw-coach.js'
import {colours,vehicleData} from '../src/motor.js'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const args=process.argv.slice(2)
const target=resolve(args.find(arg=>arg!=='--lite')??join(root,'temp','bmw-models'))
const lite=args.includes('--lite')
await mkdir(target,{recursive:true})

// The exporter uses FileReader in browsers. Node's Blob provides the
// same asynchronous byte reader without DOM/canvas/browser dependencies.
globalThis.FileReader??=class {
  async readAsArrayBuffer(blob){
    try{this.result=await blob.arrayBuffer()}
    finally{this.onloadend?.()}
  }
}

const finish=[
  ['Body paint',null,.38,.32],
  ['Dark glazing','#172530',.19,.25],
  ['Bumper and grille','#282a31',.15,.62],
  ['Black plastic details','#1a1b1e',.0,.62],
  ['Brushed alloy','#a5abb5',.84,.32],
  ['Polished alloy','#d2d7dc',.95,.19],
  ['Tyre rubber','#242426',.0,.79],
  ['Red reflectors','#950f22',.18,.27],
  ['Brake lamps','#b51126',.15,.27,'#650a18',.45],
  ['Tail lamps','#c5192b',.15,.27,'#8e1019',.65],
  ['Headlamps','#e5f1ff',.19,.19,'#cfdeef',.55],
  ['Number plate','#e8e4d7',0,.7],
  ['Blue trim','#23589a',.26,.39],
  ['Amber trim','#f8ae25',.28,.27],
  ['Interior insert','#202127',0,.62],
  ['Graphite alloy','#555f72',.78,.32],
  ['Copper trim','#b45d22',.68,.37],
  ['Brake disc','#8d877f',.76,.44],
  ['Charcoal insert','#353533',0,.76],
  ['Black trim','#161817',0,.58],
  ['Warm trim','#a29172',.18,.55]
]
function materials(car){
  const [name,colour]=colours[car.tint]
  return finish.map(([label,hex,metalness,roughness,emissive,emissiveIntensity])=>
    new T.MeshStandardMaterial({name:hex?label:label+' / '+name,
      color:hex??colour,metalness,roughness,side:T.DoubleSide,
      ...(emissive?{emissive,emissiveIntensity}:{})}))
}

function exportGeometry(source){
  // Replace the runtime shader's material-tag attribute with standard glTF
  // primitives. Keep triangles in their locations and retain authored normals.
  const dest=new T.BufferGeometry()
  const srcIndex=source.index.array,srcPosition=source.attributes.position
  const srcNormal=source.attributes.normal,srcFinish=source.attributes.finish
  const normal=new Float32Array(srcNormal.count*3)
  for(let i=0;i<srcNormal.count;i++){
    const x=srcNormal.getX(i),y=srcNormal.getY(i),z=srcNormal.getZ(i)
    const length=Math.hypot(x,y,z)
    normal.set(length?[x/length,y/length,z/length]:[0,1,0],3*i)
  }
  dest.setAttribute('position',srcPosition.clone())
  dest.setAttribute('normal',new T.BufferAttribute(normal,3))
  const groups=finish.map(()=>[])
  for(let i=0;i<srcIndex.length;i+=3){
    const a=srcIndex[i],b=srcIndex[i+1],c=srcIndex[i+2]
    const tag=srcFinish.getX(c)
    const ax=srcPosition.getX(a),ay=srcPosition.getY(a),az=srcPosition.getZ(a)
    const u=srcPosition.getX(b)-ax,v=srcPosition.getY(b)-ay,w=srcPosition.getZ(b)-az
    const x=srcPosition.getX(c)-ax,y=srcPosition.getY(c)-ay,z=srcPosition.getZ(c)-az
    const d=(v*z-w*y)*normal[3*c]+(w*x-u*z)*normal[3*c+1]+(u*y-v*x)*normal[3*c+2]
    ;(groups[tag]??groups[3]).push(a,d<0?c:b,d<0?b:c)
  }
  let offset=0
  const indices=new (srcPosition.count<65536?Uint16Array:Uint32Array)(srcIndex.length)
  for(let i=0;i<groups.length;i++){
    if(!groups[i].length)continue
    dest.addGroup(offset,groups[i].length,i)
    indices.set(groups[i],offset)
    offset+=groups[i].length
  }
  dest.setIndex(new T.BufferAttribute(indices,1))
  dest.computeBoundingBox()
  return dest
}

const fetch=globalThis.fetch
let donors
try{
  globalThis.fetch=async p=>new Response(await readFile(join(root,'public',p.slice(2))))
  donors=await Promise.all([0,1,2].map(id=>vehicleData(id,lite)))
}finally{globalThis.fetch=fetch}

const exporter=new GLTFExporter(),loader=new GLTFLoader()
const manifest=[]
for(const [i,car] of bmwLineup.entries()){
  const data=bmwCoach(i+stockCarCount,donors[car.body.donor],lite)
  const scene=new T.Scene(),group=new T.Group()
  scene.name='Strada Garage Exteriors'
  group.name=car.name
  group.userData={model:car.name,variant:'Unofficial fan-made exterior',gameYear:car.year,gameDrivetrain:car.type}
  scene.add(group)
  const palette=materials(car)
  const body=new T.Mesh(exportGeometry(data.body),palette)
  body.name='Exterior body'
  body.userData={part:'body'}
  group.add(body)
  const wheelGeometry=exportGeometry(data.wheel)
  for(const [axle,z] of [['rear',data.rear],['front',data.front]]){
    for(const [side,direction] of [['left',-1],['right',1]]){
      const wheel=new T.Mesh(wheelGeometry,palette)
      wheel.name=axle+' '+side+' wheel'
      wheel.position.set(direction*data.offset,data.radius,z)
      wheel.rotation.y=direction<0?Math.PI:0
      wheel.userData={part:'wheel',axle,side}
      group.add(wheel)
    }
  }

  const bytes=await exporter.parseAsync(scene,{binary:true})
  const glb=await loader.parseAsync(bytes,'')
  const nodes=glb.scene.children[0].children
  assert.equal(nodes.length,5,'Expected a body and four separate wheel nodes')
  for(const node of nodes){
    let meshes=0
    node.traverse(obj=>{
      if(!obj.isMesh)return
      meshes++
      assert(obj.geometry.attributes.position.count>0)
      assert(obj.geometry.attributes.normal.count>0)
      assert(obj.geometry.attributes.position.array.every(Number.isFinite))
      assert(obj.material.name)
      assert(obj.geometry.index.count%3===0)
    })
    assert(meshes>1,'Expected multiple finish/material primitives in '+node.name)
    assert(['body','wheel'].includes(node.userData.part))
  }
  const size=new T.Box3().setFromObject(glb.scene).getSize(new T.Vector3())
  assert(size.x>1.5&&size.x<2.5&&size.y>1.2&&size.y<1.9&&size.z>4&&size.z<5.2)
  const wheels=nodes.filter(n=>n.userData.part==='wheel')
  assert.equal(wheels.length,4)
  assert.equal(new Set(wheels.map(n=>n.position.toArray().join(','))).size,4)

  const filename=car.name.replaceAll(' ','-')+'.glb'
  const bodyTriangles=data.body.index.count/3
  const wheelTriangles=data.wheel.index.count/3
  manifest.push({file:filename,model:car.name,gameYear:car.year,gameDrivetrain:car.type,
    gamePaint:colours[car.tint][0],bodyTriangles,wheelTrianglesEach:wheelTriangles,
    totalTriangles:bodyTriangles+4*wheelTriangles,bytes:bytes.byteLength})
  await writeFile(join(target,filename),new Uint8Array(bytes))
  console.log(filename,bytes.byteLength+' bytes; verified glTF load')
}

await writeFile(join(target,'models.json'),JSON.stringify(manifest,null,2)+'\n')
await copyFile(join(root,'LICENSE'),join(target,'LICENSE.txt'))
await writeFile(join(target,'README.txt'),`STRADA · BMW Garage Exteriors
============================

Ten individually importable glTF 2.0 binary (.glb) files. Each is the
stylized, fan-made, triangulated exterior from Strada Endless Garage:
the body is at ground level and four named wheel objects are individually
positioned. Wheel meshes reuse original Strada donor geometry. The wheels
use shared geometry inside each file; Blender can make individual copies
if needed.

These are game models, not manufacturer CAD, exact replicas, or officially
licensed BMW assets. There are no detailed interiors, animations, rigs,
physics, UV texture maps, or logos. The plain PBR materials approximate
the game materials. ${lite?'This export uses the lower-detail in-game geometry.':'This export uses the actual player exteriors and normal-detail wheels.'}

Blender: extract this ZIP, then choose File > Import > glTF 2.0 and open
any .glb. Model units are metres, with Y up and the nose toward -Z in the
GLB coordinate system. See models.json for per-model polygon counts.

Model designations identify the vehicles that inspired the fan models.
BMW and its marks belong to their respective owners; no affiliation is
implied. This pack contains original silhouettes and Strada wheel geometry.
The included MIT license preserves the upstream Strada attribution.

Source and reproducible export (from the Strada Endless Garage repo):
  npm ci
  node tools/export-bmw-models.mjs output-folder [--lite]
`)
