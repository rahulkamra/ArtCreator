const test=require('node:test'),assert=require('node:assert/strict')
const atlas=require('./research-client')
test('only this machine’s matching tunnel can use loopback',()=>{
 const url='https://example.trycloudflare.com'
 assert.equal(atlas.sameTunnel(url,url+'\n'),true)
 assert.equal(atlas.sameTunnel(url,'https://other.trycloudflare.com'),false)
 assert.equal(atlas.sameTunnel('https://example.org','https://example.org'),false)
})
test('player provides retry and bounded loading',()=>{
 const js=require('node:fs').readFileSync('public/rigs.js','utf8')
 assert.match(js,/Retry clip/)
 assert.match(js,/AbortController/)
})
test('pose sheet persists per asset and frame selection starts description',()=>{
 const js=require('node:fs').readFileSync('public/app.js','utf8')
 assert.match(js,/restorePoseStudy\(/)
 assert.match(js,/describePose\(describe,stillPose\(frame\)\)/)
})
test('poses stay scoped to variant and action, including pending work',()=>{
 const js=require('node:fs').readFileSync('public/app.js','utf8')
 const matches=Function(js.slice(js.indexOf('function matchesPose('),js.indexOf('function pendingPose('))+';return matchesPose')()
 const x={kind:3,name:'Forest Archer · Attack',parent:'one',running:true}
 assert.ok(matches(x,'one','Attack'))
 assert.ok(!matches(x,'one','Move')&&!matches(x,'one','Idle')&&!matches(x,'two','Attack'))
 assert.match(js,/trashPose\(/)
})
