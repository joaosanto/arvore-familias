// Junta casas.js (sem dados da família). Correr só quando se muda algo nesta pasta:
//   npm i --prefix <pasta temporária> three@0.188 esbuild ; NODE_PATH não serve: ligar node_modules aqui (fora do git)
import {build} from 'esbuild';import {fileURLToPath} from 'url';import path from 'path';
const d=path.dirname(fileURLToPath(import.meta.url));
await build({entryPoints:[d+'/casas.js'],bundle:true,minify:true,format:'iife',globalName:'CasasCodigo',loader:{'.css':'text'},legalComments:'inline',charset:'utf8',outfile:d+'/../casas.js'});
