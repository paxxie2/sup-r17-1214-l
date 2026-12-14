import {existsSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
test('local adjustment totals with refunds and redaction',async()=>{
  if (!existsSync(new URL('../src/adjustments.mjs',import.meta.url))) return
  const {sumAdjustments}=await import('../src/adjustments.mjs')
  for (const sign of [-1,1]) {
    const M=sign*Number.MAX_SAFE_INTEGER
    for(const entries of [[M,sign*2,-M],[-M,sign*2,M],[M,-M,sign*2]]) {
      assert.equal(sumAdjustments(Object.freeze(entries)),sign*2)
    }
  }
  const a=[5,,2,-4]
  const fallback=Object.create(Array.prototype)
  Object.defineProperty(fallback,'1',{get(){assert.fail('read a redacted adjustment')}})
  Object.setPrototypeOf(a,fallback)
  a.forEach='reserved';a.reduce='reserved'
  assert.equal(sumAdjustments(Object.freeze(a)),3)
})
