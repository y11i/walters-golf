import {Lobby, validCode} from './lobby.js'
import {networkInterfaces} from 'node:os'
import {createServer} from 'node:http'
import {WebSocketServer} from 'ws'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const play=process.argv.includes('--play'),port=Number(process.env.PORT)||(play?4173:5173)
let host=''
try{host=JSON.parse(execFileSync('/Applications/Tailscale.app/Contents/MacOS/Tailscale',['status','--json'])).Self.DNSName.replace(/\.$/,'')}catch{}
const allowedOrigins=new Set([
 ...Object.values(networkInterfaces()).flat().filter(a=>a.family==='IPv4').map(a=>'http://'+a.address+':'+port),
 'http://localhost:'+port,
 'http://127.0.0.1:'+port,
 ...(host?[`http://${host}:${port}`]:[]),
 ...(host?[`https://${host}:8443`]:[]),
])
async function body(req, limit=8*1024*1024){
 let data=''
 for await(const chunk of req){data+=chunk;if(data.length>limit)throw Error('payload too large')}
 return data
}
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 if(path==='/pair-config'){
  const origin=host?'https://'+host+':8443':''
  res.end(JSON.stringify({origin}))
  return
 }
 if(path==='/debug-sessions'&&req.method==='POST'){
  try{
   const data=JSON.parse(await body(req))
   const stamp=new Date().toISOString().replace(/[.:]/g,'-')
   const file='debug-sessions/motion-'+stamp+'-'+Math.random().toString(36).slice(2,8)+'.json'
   await mkdir('debug-sessions',{recursive:true})
   await writeFile(file,JSON.stringify(data,null,2))
   res.setHeader('Content-Type','application/json');res.end(JSON.stringify({file}))
  }catch(e){res.writeHead(e.message==='payload too large'?413:400);res.end(e.message)}
  return
 }
 if(!play)return vite.middlewares(req,res)
 const mime={glb:'model/gltf-binary',html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg',woff2:'font/woff2',woff:'font/woff'}
 if(path==='/')res.setHeader('Cache-Control','no-store')
 const file=path==='/'?'/index.html':path
 try{
 if(!/^\/(assets\/)?[\w.-]+$/.test(file)||!mime[file.split('.').pop()])throw Error()
 const bytes=await readFile('dist'+file);res.setHeader('Content-Type',mime[file.split('.').pop()]);res.end(bytes)
 }catch{res.writeHead(404);res.end()}
})
const vite=play?null:await (await import('vite')).createServer({
 server:{middlewareMode:true,hmr:{server},allowedHosts:host?[host]:[],fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/debug-sessions/**']}}
})
const ws=new WebSocketServer({noServer:true,maxPayload:4096}), rooms=new Map()
const lobbies = new Map()
server.on('upgrade',(req,sock,head)=>{
 const u=new URL(req.url,'http://localhost')
 if(u.pathname==='/lobby'){
  const code=u.searchParams.get('code')
  if(!validCode(code)||!allowedOrigins.has(req.headers.origin))return sock.destroy()
  return ws.handleUpgrade(req,sock,head,client=>{
   const lobby=lobbies.get(code)||new Lobby()
   lobbies.set(code,lobby)
   lobby.connect(client,u.searchParams.has('create'))
   client.on('close',()=>{
    if(!lobby.clients.size)setTimeout(()=>{
     if(!lobby.clients.size && lobbies.get(code)===lobby)lobbies.delete(code)
    },120000).unref()
   })
  })
 }
 if(u.pathname!='/swing')return
 const key=u.searchParams.get('room'),role=u.searchParams.get('role'),other=role==='tv'?'phone':'tv'
 if(!/^[a-f0-9-]{36}$/.test(key)||!['tv','phone'].includes(role)||!allowedOrigins.has(req.headers.origin))return sock.destroy()
 ws.handleUpgrade(req,sock,head,client=>{
 const room=rooms.get(key)||{};rooms.set(key,room)
 room[role]?.terminate();room[role]=client
 function notify(){for(const p of Object.values(room))p.send(JSON.stringify({linked:!!(room.tv&&room.phone)}))}
 notify()
 client.on('error',()=>client.terminate())
 client.on('message',data=>{if(room[role]!==client)return
 try{const msg=JSON.parse(data.toString());if(msg.ping)client.send(JSON.stringify({pong:msg.ping}));else if(msg&&typeof msg==='object'&&!('linked' in msg))room[other]?.send(JSON.stringify(msg))}catch{}})
 client.on('close',()=>{if(room[role]===client){delete room[role];notify();if(!Object.keys(room).length)rooms.delete(key)}})
 })
})
const bind=process.env.WALTERS_HOST||'127.0.0.1'
server.listen(port,bind,()=>console.log('Walter’s Golf http://'+(host||'127.0.0.1')+':'+port))
