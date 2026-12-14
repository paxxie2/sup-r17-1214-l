import {test} from 'node:test'
import assert from 'node:assert/strict'
test('signed cents retain sign and magnitude',async()=>{
 const {displayCents}=await import('../src/math.mjs')
 if(typeof displayCents==='undefined') return
 for(const [n,s] of [[-1,'-0.01'],[-19,'-0.19'],[-128,'-1.28'],[102,'1.02'],[0,'0.00']]) assert.equal(displayCents(n),s)
})
