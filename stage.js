// The film, drawn in WebGL: frames follow the scroll, with live rain, light and dust on top.
export const FW = 1344, FH = 768, LAST = 361;
const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D A, B; uniform float mixAB, T, rain, inside, power, flash, still; uniform vec2 res, scale, off, px, mouse; uniform sampler2D N; uniform vec4 nm; uniform vec2 nOff; uniform vec4 glow[4]; uniform vec3 glowC[4];
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h3(vec2 p){ return vec3(h1(p),h1(p+17.3),h1(p+41.7)); }
float S(float a,float b,float t){ return smoothstep(a,b,t); }
// Drops running down the lens, each leaving a trail of small beads
vec2 slide(vec2 u,float t){ vec2 a=vec2(7.,1.); vec2 g=u*a; float c=floor(g.x); u.y+=t*.55+h1(vec2(c,3.))*9.; g=u*a; vec2 id=floor(g); vec3 n=h3(id*vec2(35.2,2376.1)); vec2 s=fract(g)-vec2(.5,0.);
  float x=n.x-.5; float wob=sin(u.y*20.+sin(u.y*20.)); x+=wob*(.5-abs(x))*(n.z-.5); x*=.7; float ti=fract(t+n.z); float y=(S(0.,.85,ti)*S(1.,.85,ti)-.5)*.9+.5;
  float d=length((s-vec2(x,y))*a.yx); float drop=S(.36,0.,d); float r=sqrt(S(1.,y,s.y)); float cd=abs(s.x-x); float tr=S(.2*r,.12*r*r,cd)*S(-.02,.02,s.y-y); float by=fract(u.y*10.)+(s.y-.5); float bead=S(.28,0.,length(s-vec2(x,by)))*r*S(-.02,.02,s.y-y)*n.y; return vec2(drop+bead*step(.35,n.y), tr*r); }
float beads(vec2 u,float t){ u*=26.; vec2 i=floor(u); u=fract(u)-.5; vec3 n=h3(i*13.7); float f=fract(t*.6+n.z); return S(.32,0.,length(u-(n.xy-.5)*.7))*fract(n.z*10.)*S(0.,.03,f)*S(1.,.05,f); }
float drops(vec2 u,float t){ return S(.28,1.,beads(u,t)*1.1*rain+slide(u*1.15,t).x*rain+slide(u*2.1+3.7,t*1.15).x*rain*.85); }
vec3 film(vec2 u){ return mix(texture(A,u).rgb,texture(B,u).rgb,mixAB); }
float streak(vec2 u,float k){ u=vec2(u.x+u.y*.06,u.y); vec2 g=u*vec2(90.*k,2.6*k); float c=floor(g.x); g.y+=T*(7.+h1(vec2(c,k))*5.)+h1(vec2(c,9.))*20.; vec2 id=floor(g); float n=h1(id+k*7.); float f=fract(g.y); return step(.91,n)*S(0.,.08,f)*S(.5,.1,f)*S(.5,.1,abs(fract(g.x)-.5)); }
void main(){
  float asp=res.x/res.y; vec2 s=vec2(uv.x*asp,uv.y); vec2 q=vec2(uv.x,1.-uv.y); float t=T*.22;
  vec2 bend=vec2(0.); float wet=0.;
  if(rain>.01){ float e=.0016; float c=drops(s,t); bend=vec2(drops(s+vec2(e,0.),t)-c, drops(s+vec2(0.,e),t)-c); wet=c; }
  vec2 sway=still*vec2(sin(T*.31)*.0012,cos(T*.23)*.0010)+mouse*.0045;
  vec2 f=q*scale+off+sway+vec2(-bend.x,bend.y)*.10;
  vec3 c=film(f);
  // a light unsharp pass keeps the picture crisp on large screens
  vec3 bl=(film(f+vec2(px.x,0.))+film(f-vec2(px.x,0.))+film(f+vec2(0.,px.y))+film(f-vec2(0.,px.y)))*.25; c=max(c+(c-bl)*.55,0.);
  float warm=clamp((c.r-c.b)*2.6+dot(c,vec3(.33))*.8,0.,1.);
  c*=mix(1.,mix(.10,1.,power),clamp(warm*1.8+.15,0.,1.));                 // the studio lights
  vec2 a2=vec2(FWH);
  for(int i=0;i<4;i++){ if(glow[i].w<.01) continue; vec2 d=(f-glow[i].xy)*a2; float r=glow[i].z; float fall=1./(1.+dot(d,d)/(r*r)*6.); c+=(c*2.2+.012)*glowC[i]*fall*glow[i].w; }
  if(nm.x>.003){ // big lettering: seen through the wet lens, mirrored in the wet ground
    vec2 o=vec2(.5,nm.z), nb=vec2(-bend.x,bend.y)*.10, nq=(q-o)/nm.y+o-nOff+nb*mix(.0008,.011,smoothstep(.3,.85,wet))*smoothstep(.0035,.014,length(nb))/max(length(nb),1e-5); float base=nm.z, dn=q.y-nOff.y-base;
    if(dn>-.02){ float d=max(dn,0.); float rp=sin(q.x*asp*90.+T*2.2+sin(q.y*140.-T*3.)*2.)*.0016+(h1(floor(q*vec2(500.,260.)))-.5)*.0022; float g=0.; for(int i=0;i<5;i++){ float k=float(i)-2.; g+=texture(N,vec2(nq.x+rp*(1.+d*20.)+k*.0008,2.*base-nq.y+k*(.004+d*.10))).r; } c+=vec3(.95,.86,.74)*g*.2*nm.x*exp(-d*7.)*.34*smoothstep(-.02,.01,dn)*(.35+dot(c,vec3(1.6)))*nm.w; }
    float n=texture(N,nq).r*nm.x; vec3 lc=mix(vec3(.90,.92,.94),vec3(.98,.93,.86),smoothstep(base-.22,base,q.y))*(.93+flash*.25); c=mix(c,lc,n); }
  vec2 m=(uv-(mouse*vec2(.5,-.5)+.5))*vec2(asp,1.); c*=1.+.42*exp(-dot(m,m)*7.);              // a lamp in the visitor's hand
  if(rain>.01){ float k=streak(s,1.)*.5+streak(s*1.0+4.,1.7)*.32+streak(s+9.,2.8)*.2; c+=k*rain*vec3(.30,.35,.40)*(.35+flash*2.); c+=flash*rain*vec3(.24,.30,.40)*(.25+S(.35,1.,uv.y))*(1.-warm*.7); c+=wet*rain*.035; }
  if(inside>.01){ for(int i=0;i<3;i++){ float k=float(i); vec2 u=s*(5.+k*3.5)+vec2(sin(T*.09+k*2.)*.6+k*3.1,T*(.035+k*.012)); vec2 id=floor(u); vec3 n=h3(id+k*31.); vec2 w=fract(u)-.5-(n.xy-.5)*.7; float tw=.5+.5*sin(T*(.5+n.z)+n.x*30.); c+=step(.62,n.z)*S(.022+.02*k*.4,0.,length(w))*tw*inside*vec3(1.,.78,.5)*(.10+dot(c,vec3(.5))); } }
  vec2 v=uv-.5; c*=1.-dot(v,v)*.62; c+=(h1(gl_FragCoord.xy+fract(T)*91.)-.5)*.026; o=vec4(c,1.);
}`.replace('FWH', FW + '.,' + FH + '.');

export function createStage(canvas, { small, calm }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(P, 0, 'p'); gl.linkProgram(P); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['A', 'B', 'mixAB', 'T', 'rain', 'inside', 'power', 'flash', 'still', 'res', 'scale', 'off', 'px', 'mouse', 'glow', 'glowC', 'N', 'nm', 'nOff']) U[n] = gl.getUniformLocation(P, n);
  const slots = [0, 1, 2].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([5, 7, 9])); return { t, f: -1, used: 0 }; });

  // Frames arrive coarse to fine, so the walk works long before everything is loaded.
  const step = small ? 2 : 1, dir = small ? 'm' : 'd', blobs = new Map(), bmps = new Map(), pending = new Set(), order = []; const seen = new Set();
  for (const k of [32, 16, 8, 4, 2, 1]) for (let i = 0; i <= LAST; i += k) if (i % step === 0 && !seen.has(i)) { seen.add(i); order.push(i); }
  let onProgress = () => {}, at = 0, stamp = 0; const total = order.length;
  const grab = async () => { while (order.length) { let j = 0; if (order.length < total * .9) { let b = 1e9; for (let k = 0; k < Math.min(order.length, 60); k++) { const d = Math.abs(order[k] - at) + k * .6; if (d < b) { b = d; j = k; } } } const i = order.splice(j, 1)[0]; for (let n = 0; n < 3; n++) try { const r = await fetch(`assets/${dir}/${String(i).padStart(3, '0')}.webp`); if (!r.ok) throw 0; blobs.set(i, await r.blob()); break; } catch { await new Promise(r => setTimeout(r, 500)); } onProgress(blobs.size / total); } };
  for (let k = 0; k < 6; k++) grab();
  const decode = i => { if (bmps.has(i) || pending.has(i) || !blobs.has(i) || pending.size > 5) return; pending.add(i); createImageBitmap(blobs.get(i)).then(b => { bmps.set(i, b); pending.delete(i); if (bmps.size > 34) { let w = -1, d = -1; for (const k of bmps.keys()) if (Math.abs(k - at) > d) { d = Math.abs(k - at); w = k; } bmps.get(w).close(); bmps.delete(w); } }, () => pending.delete(i)); };
  const near = i => { if (bmps.has(i)) return i; for (let d = 1; d < 40; d++) { if (bmps.has(i - d)) return i - d; if (bmps.has(i + d)) return i + d; } return -1; };
  const bind = (unit, i, keep) => { let s = slots.find(s => s.f === i); if (!s) { s = slots.filter(s => s !== keep).sort((a, b) => a.used - b.used)[0]; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bmps.get(i)); s.f = i; } s.used = ++stamp; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, s.t); return s; };
  const words = [0, 1].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0])); return t; });
  gl.uniform1i(U.N, 3); gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
  const g4 = new Float32Array(16), g3 = new Float32Array(12); let dpr = 1, last = -1;
  return {
    set onProgress(f) { onProgress = f; }, get ready() { return bmps.size > 0; }, get loaded() { return blobs.size / total; },
    resize(w, h, q) { dpr = q; canvas.width = Math.round(w * q); canvas.height = Math.round(h * q); gl.viewport(0, 0, canvas.width, canvas.height); },
    setWords(i, cv) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, words[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, cv); },
    draw(s) {
      const f = Math.max(0, Math.min(LAST, s.frame)); const dirn = f >= last ? 1 : -1; last = f; at = Math.round(f / step) * step;
      for (let k = 0; k < 9; k++) { decode(at + dirn * k * step); if (k < 4) decode(at - dirn * k * step); }
      const lo = Math.floor(f / step) * step, a = near(lo), b = bmps.has(lo + step) ? lo + step : a; if (a < 0) return false;
      const sa = bind(0, a, null); bind(1, b, sa); gl.uniform1f(U.mixAB, a === lo && b !== a ? (f - lo) / step : 0);
      for (const n of ['T', 'rain', 'inside', 'power', 'flash', 'still']) gl.uniform1f(U[n], s[n]);
      gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform2f(U.scale, s.vw / s.S / FW, s.vh / s.S / FH); gl.uniform2f(U.off, -s.ox / s.S / FW, -s.oy / s.S / FH); gl.uniform2f(U.px, 1 / FW, 1 / FH); gl.uniform2f(U.mouse, calm ? 0 : s.mx, calm ? 0 : s.my);
      const w = s.words; gl.uniform4f(U.nm, w ? w.a : 0, w ? w.s : 1, w ? w.base : 1, w ? w.wet : 0); if (w) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, words[w.i]); gl.uniform2f(U.nOff, 0, w.y); }
      g4.fill(0); s.glows.forEach((g, i) => { g4.set([g.x / FW, g.y / FH, g.r, g.a], i * 4); g3.set(g.c, i * 3); }); gl.uniform4fv(U.glow, g4); gl.uniform3fv(U.glowC, g3);
      gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
    },
  };
}
