import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGeneratedUi,validateGeneratedUi,UI_KINDS} from './generatedUi.ts';
const fence=(x:unknown)=>'\x60\x60\x60shadow-ui\n'+JSON.stringify(x)+'\n\x60\x60\x60';
test('all catalog kinds validate, unknown kinds do not',()=>{for(const kind of UI_KINDS)assert.equal(validateGeneratedUi({kind})?.kind,kind);assert.equal(validateGeneratedUi({kind:'script'}),null);});
test('parses optional widgets without losing prose; ignores executable keys',()=>{const r=parseGeneratedUi('Opis\n'+fence({kind:'chart',title:'Wyniki',points:[{label:'x',value:3}],script:'alert(1)',url:'https://example.com'})+'\nDalej');assert.equal(r.text,'Opis\n\nDalej');assert.equal(r.widgets.length,1);assert.equal(r.widgets[0].points[0].value,3);assert.equal('script' in r.widgets[0],false);assert.equal('url' in r.widgets[0],false);});
test('malformed or unsupported blocks stay text, limits payloads',()=>{const invalid=fence({kind:'unknown'});assert.equal(parseGeneratedUi(invalid).text,invalid);assert.equal(parseGeneratedUi(invalid).widgets.length,0);assert.equal(validateGeneratedUi({kind:'table',rows:Array.from({length:400},()=>['x'])})?.rows.length,200);assert.equal(parseGeneratedUi(fence(Array.from({length:10},()=>({kind:'timer'})))).widgets.length,8);});
