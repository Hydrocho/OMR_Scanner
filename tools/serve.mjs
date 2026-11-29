import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.pdf':'application/pdf','.wasm':'application/wasm'};
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost');
 const name=decodeURIComponent(url.pathname);
 const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!file.startsWith(root)||!(await stat(file)).isFile())throw Error();
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
 createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 }catch{res.writeHead(404);res.end()}
});
server.on('error',err=>{console.error(err.code==='EADDRINUSE'?'Port 8173 is in use. Close the other server and try again.':err.message);process.exitCode=1});
server.listen(8173,'127.0.0.1',()=>{
 const url='http://127.0.0.1:8173/';
 console.log('OMR Studio  '+url+'   (Ctrl+C to stop)');
 if(process.platform==='win32'&&!process.argv.includes('--no-open'))spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true});
});
