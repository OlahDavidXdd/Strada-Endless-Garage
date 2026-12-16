import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {bmwAt,bmwLineup,playerCarCount,stockCarCount} from '../src/bmw.js'
import {bmwCoach} from '../src/bmw-coach.js'
import {lineup,Motor,vehicleData} from '../src/motor.js'
import {Drive,TICK} from '../src/drive.js'
import {setup} from '../src/chassis.js'
import {LENGTH} from '../src/route.js'
import {GhostLine,Recorder} from '../src/trial.js'

test('garage keeps the original slots and gives ten BMWs distinct shapes and tuning',()=>{
  assert.equal(lineup.length,13)
  assert.equal(lineup.length,playerCarCount)
  assert.deepEqual(lineup.slice(0,stockCarCount).map(v=>v.name),['Corsa 6S','Falco R','Strale 82'])
  assert.equal(new Set(bmwLineup.map(v=>v.name)).size,10)
  assert.equal(new Set(bmwLineup.map(v=>JSON.stringify(v.body))).size,10)
  assert.equal(new Set(bmwLineup.map(v=>JSON.stringify(v.setup))).size,10)
  assert(bmwLineup.some(v=>!v.setup.drive)&&bmwLineup.some(v=>v.setup.drive>0))
})

test('each BMW accepts throttle, shifts, brakes and recovers without non-finite chassis state',()=>{
  const results=[]
  for(let id=stockCarCount;id<playerCarCount;id++){
    const s=new Drive()
    s.trafficEnabled=false
    s.select(id)
    assert.equal(s.car,bmwAt(id))
    assert.equal(s.maxRPM,setup[id].redline)
    for(let i=0;i<620;i++)s.tick({throttle:1},TICK)
    assert(s.kmh>27,s.car.name)
    results.push(Math.round(s.kmh))
    for(let i=0;i<95;i++)s.tick({brake:.74,turn:.024},TICK)
    s.impact(9,1)
    s.recover()
    assert([s.d,s.l,s.vel,s.rpm,s.ride.wingDragN,...s.ride.wheels.map(w=>w.rotorC)].every(Number.isFinite),s.car.name)
  }
  assert(new Set(results).size>=6,results.join(','))
})

test('BMW meshes use the game shader and produce complete inert ghost and reflection model data',async()=>{
  const fetch=globalThis.fetch
  globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+path.slice(2),import.meta.url)))
  try{
    const donors=await Promise.all([0,1,2].map(id=>vehicleData(id)))
    const wheels=donors.map(d=>Array.from(d.wheel.attributes.position.array.slice(0,24)))
    for(let id=stockCarCount;id<playerCarCount;id++){
      const v=bmwAt(id),d=donors[v.body.donor]
      for(const lite of [true,false]){
        const data=bmwCoach(id,d,lite)
        assert.equal(data.lite,lite)
        assert.equal(data.label,v.name)
        assert.equal(data.front,v.body.front)
        assert.equal(data.rear,v.body.rear)
        assert(data.body.index.count>2500)
        assert(data.body.attributes.position.array.every(Number.isFinite))
        assert(data.body.attributes.normal.normalized)
        assert(data.body.boundingSphere.radius>data.tail)
        const m=new Motor(data,{},'',v.tint)
        assert.equal(m.rims.length,4)
        assert.equal(m.shell.name,v.name)
        m.setDesign([2,1,3])
        m.pose(0,0,0,0,0,0,0)
        m.material.dispose()
      }
      const s=new Drive()
      s.select(id)
      const rec=new Recorder(s)
      s.d=LENGTH
      rec.write(s,600)
      const ghost=new GhostLine(rec.bytes(id))
      assert.equal(ghost.id,id)
    }
    assert.deepEqual(donors.map(d=>Array.from(d.wheel.attributes.position.array.slice(0,24))),wheels)
  }finally{globalThis.fetch=fetch}
})
