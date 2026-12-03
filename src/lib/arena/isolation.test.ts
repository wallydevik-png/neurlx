import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
function sources(dir:string):string[]{return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?sources(join(dir,e.name)):e.name.endsWith('.ts')&&!e.name.endsWith('.test.ts')?[join(dir,e.name)]:[]);}
describe('paper custody boundary',()=>{
 it('all arena modules avoid vault wallet and signing imports including nested modules',()=>{
  const files=sources('src/lib/arena');expect(files.length).toBeGreaterThan(3);
  for(const file of files){const code=readFileSync(file,'utf8');expect(code).not.toMatch(/(?:from\s*|import\s*\()\s*['"][^'"]*(?:vault|wallet|jupiter|crypto\.server)/);expect(code).not.toMatch(/\b(?:sendTransaction|signTransaction|withdraw|reserveVaultSol)\s*\(/);}
 });
});
