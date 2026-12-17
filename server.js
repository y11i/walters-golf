import {createServer} from 'node:http'
import {WebSocketServer} from 'ws'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const play=process.argv.includes('--play'),port=play?4173:5173
let host=''
try{host=JSON.parse(execFileSync('/Applications/Tailscale.app/Contents/MacOS/Tailscale',['status','--json'])).Self.DNSName.replace(/\.$/,'')}catch{}
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 if(path==='/pair-config'){res.end(JSON.stringify({origin:play&&host?'https://'+host+':8443':''}));return}
 if(!play)return vite.middlewares(req,res)
 const mime={glb:'model/gltf-binary',html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg',woff2:'font/woff2',woff:'font/woff'}
 if(path==='/')res.setHeader('Cache-Control','no-store')
 const file=path==='/'?'/index.html':path
 try{
 if(!/^\/(assets\/)?[\w.-]+$/.test(file)||!mime[file.split('.').pop()])throw Error()
 const bytes=await readFile('dist'+file);res.setHeader('Content-Type',mime[file.split('.').pop()]);res.end(bytes)
 }catch{res.writeHead(404);res.end()}
})
const vite=play?null:await (await import('vite')).createServer({server:{middlewareMode:true,hmr:{server}}})
const ws=new WebSocketServer({noServer:true,maxPayload:4096}), rooms=new Map()
server.on('upgrade',(req,sock,head)=>{
 const u=new URL(req.url,'http://localhost')
 if(u.pathname!='/swing')return
 const key=u.searchParams.get('room'),role=u.searchParams.get('role'),other=role==='tv'?'phone':'tv'
 if(!/^[a-f0-9-]{36}$/.test(key)||!['tv','phone'].includes(role)||!['http://localhost:'+port,'http://127.0.0.1:'+port,'https://'+host+':8443'].includes(req.headers.origin))return sock.destroy()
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
server.listen(port,'127.0.0.1',()=>console.log('Walter’s Golf http://127.0.0.1:'+port))
