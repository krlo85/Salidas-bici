/* Servidor MQTT simulado para pruebas (reemplaza a mqtt.min.js del CDN): las páginas de un mismo contexto del navegador se hablan
   por BroadcastChannel y los mensajes «retenidos» quedan en localStorage, como en el servidor real. window.__mqttDown = true simula
   que el servidor no responde. Solo para tests/e2e; nunca se carga en la app. */
(function(){const ch=new BroadcastChannel('fake-mqtt'),RK='fake-mqtt-retenidos',clients=[];
  const rd=()=>{try{return JSON.parse(localStorage.getItem(RK)||'{}')}catch(e){return {}}},wr=o=>localStorage.setItem(RK,JSON.stringify(o));
  const match=(f,t)=>{const a=f.split('/'),b=t.split('/');if(a[a.length-1]==='#')return b.slice(0,a.length-1).join('/')===a.slice(0,-1).join('/');return a.length===b.length&&a.every((x,i)=>x==='+'||x===b[i])};
  const buf=s=>({toString:()=>s});
  function deliver(topic,payload,retain){clients.forEach(c=>{if(c.connected&&c.subs.some(f=>match(f,topic)))c.emit('message',topic,buf(payload),{retain})})}
  ch.onmessage=e=>deliver(e.data.topic,e.data.payload,false);
  window.mqtt={connect(url,opts){const c={connected:false,subs:[],h:{},
    on(ev,fn){(this.h[ev]=this.h[ev]||[]).push(fn);return this},emit(ev,...a){(this.h[ev]||[]).forEach(f=>{try{f(...a)}catch(e){console.error(e)}})},
    subscribe(f){this.subs.push(f);const R=rd();Object.keys(R).forEach(t=>{if(match(f,t))setTimeout(()=>this.emit('message',t,buf(R[t]),{retain:true}),5)})},
    publish(topic,payload,o){if(!this.connected)return;const s=String(payload);if(o&&o.retain){const R=rd();if(s)R[topic]=s;else delete R[topic];wr(R)}
      ch.postMessage({topic,payload:s});deliver(topic,s,false)},
    end(){this.connected=false;const i=clients.indexOf(this);if(i>=0)clients.splice(i,1)}};
    clients.push(c);setTimeout(()=>{if(window.__mqttDown){c.emit('offline');return}c.connected=true;c.emit('connect')},50);return c}};
})();
