/* Optional audit. Run tools/speech/legacy.py first, then pass its output folder. */
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {makeCommands}=require('../web/acoustics.js');
const dir=path.resolve(process.argv[2]||'sound');
const load=name=>fs.readFileSync(path.join(__dirname,'../assets/audio/',name));
const expected=require('../evidence/commands.json').evaluation.old_test;
const labels=JSON.parse(fs.readFileSync(path.join(dir,'all.json')));
const predict=makeCommands(load('commands.f32'),load('commands.wasm'),load('commands-base.wasm'));
const bytes=fs.readFileSync(path.join(dir,'test.i16'));
assert.equal(bytes.length,labels.length*32000);
assert.equal(labels.length,expected.n);
for(const word of ['stop','up'])assert.deepEqual(fs.readFileSync(path.join(dir,word+'.wav')),load(word+'.wav'));
const pcm=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
const matrix=Array.from({length:12},()=>Array(12).fill(0));
const samples=new Float32Array(16000);
for(let i=0;i<labels.length;i++){
  for(let j=0;j<16000;j++)samples[j]=pcm[i*16000+j]/32768;
  matrix[labels[i][1]][predict(samples).best]++;
}
const hits=matrix.reduce((n,row,k)=>n+row[k],0);
assert.deepEqual(matrix,expected.matrix);
console.log('Speech Commands v0.01, model only:',hits,'/',labels.length,'— matrix matches and both WAVs match.');
