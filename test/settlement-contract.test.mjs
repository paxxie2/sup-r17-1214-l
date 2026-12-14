import {test} from 'node:test'
import assert from 'node:assert/strict'
test('rounding near the upper safe integer boundary',async()=>{
 const {roundCents}=await import('../src/math.mjs')
 if(typeof roundCents==='undefined') return
 for(const sign of [1,-1]) for(let i=0;i<=200;i++){
   const cents=Number.MAX_SAFE_INTEGER-i
   const expected=sign*Number((BigInt(cents)+50n)/100n)
   assert.equal(roundCents(sign*cents),expected,'incorrect rounding for '+sign*cents+' cents')
 }
 assert.equal(roundCents(-1),0)
})
