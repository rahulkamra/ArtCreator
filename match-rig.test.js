const test=require('node:test'),assert=require('node:assert/strict')
test('rig replay uses saved artwork with matching owner and bone order',()=>{
 const {rigParts}=require('./public/match.js')
 const bones=[{name:'Hand',img:'data:image/png;base64,AA=='}]
 const rig={source:{id:'unit'},bones},meta={entity:'unit',parts:[{name:'Hand'},{name:'Shield'}]}
 assert.equal(rigParts(rig,meta)[0].img,bones[0].img)
 assert.throws(()=>rigParts(rig,{...meta,entity:'other'}))
 assert.throws(()=>rigParts({...rig,bones:[]},meta))
})
