import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Drive} from '../src/drive.js'
import {Journey} from '../src/journey.js'
import {LENGTH} from '../src/route.js'

test('Endless drives cross Punta Stella repeatedly without finishing or repairing the car',()=>{
  const events=[]
  const s=new Drive((type,data)=>events.push([type,data]))
  s.trafficEnabled=false
  s.reset(LENGTH-.016,'endless')
  s.vel=24
  s.engineDamage=.2
  s.bodyWear=.35
  s.tyreDamage[0]=.24
  s.autopilot=true
  s.tick()
  assert.equal(s.endlessLaps,1)
  assert.ok(s.d>0&&s.d<1)
  assert.ok(s.vel>20)
  assert.equal(s.engineDamage,.2)
  assert.equal(s.bodyWear,.35)
  assert.equal(s.tyreDamage[0],.24)
  assert.ok(s.endlessDistance>.016)
  assert.equal(s.sector,0)
  assert.equal(s.autopilot,true)
  const previousDistance=s.endlessDistance,previousTime=s.runTime
  s.d=LENGTH-.016
  s.tick()
  assert.equal(s.endlessLaps,2)
  assert.ok(s.endlessDistance>previousDistance)
  assert.ok(s.runTime>previousTime)
  assert.equal(s.finished,false)
  assert.deepEqual(s.sectorTimes,[])
  assert.deepEqual(events.filter(([type])=>type==='endlessLap'),[['endlessLap',1],['endlessLap',2]])
  assert.equal(events.some(([type])=>type==='finish'),false)
})

test('Original free drive and time trial still finish; restarting resets the endless odometer',()=>{
  for(const mode of ['drive','trial']){
    const s=new Drive()
    s.trafficEnabled=false
    s.reset(LENGTH-.016,'endless')
    s.vel=24;s.tick()
    assert.equal(s.endlessLaps,1)
    s.reset(LENGTH-.016,mode)
    assert.equal(s.endlessLaps,0)
    assert.equal(s.endlessDistance,0)
    s.vel=24;s.tick()
    assert.equal(s.d,LENGTH)
    assert.equal(s.finished,true)
  }
})

test('Endless mileage never overwrites the separate original free-drive bookmark',()=>{
  const s=new Drive()
  s.reset(300,'endless')
  const j=new Journey(true)
  j.staging=false;j.saved=1000;j.available=true
  j.begin(s)
  s.d=520;s.started=true;s.vel=24
  assert.equal(j.option(s),0)
  j.checkpoint(s,true)
  assert.equal(j.last,300)
  assert.equal(j.saved,1000)
})
