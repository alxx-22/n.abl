/* Dark glass, lit from its edges. Every slab is worked out exactly for every pixel: where the ray meets the front, where it meets the side, how far that is from each light. No models, no pictures. */
const N = 40, LF = 4
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
const FS = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 uR,uC;uniform float uF,uTh,uK,uSeed;uniform int uN;uniform vec3 uO,uX,uY,uW;
uniform vec4 uS[${N}];uniform vec2 uSr[${N}];uniform vec2 uL0;             // slabs: centre, half size, corner, and how brightly it is lit from inside. uL0: z, opacity
uniform vec4 uLS[${LF}];uniform vec4 uLP[${LF}];                            // lifted slabs. uLP: corner, z, opacity, how lit from inside
uniform vec4 uP[5];uniform vec4 uQ[5];                                      // lights: where + reach, colour + strength
vec3 box(vec2 p,vec4 s,float r){vec2 q=p-s.xy,a=abs(q),b=s.zw-r,d=a-b,sg=vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.);
  if(d.x>0.&&d.y>0.){float l=length(d);return vec3(l-r,sg*d/max(l,1e-4));}
  return d.x>d.y?vec3(d.x-r,sg.x,0.):vec3(d.y-r,0.,sg.y);}
vec2 gl2;                                                                   // light from every lit slab, added up, so the glow never stops at a line
vec4 field(vec2 p){vec3 m=vec3(1e5,0.,1.);float hot=0.;gl2=vec2(0.);for(int i=0;i<${N};i++){if(i>=uN)break;if(uS[i].z<.5)continue;vec3 b=box(p,uS[i],min(uSr[i].x,min(uS[i].z,uS[i].w)));if(uSr[i].y>.004){float e=max(b.x,0.);gl2+=uSr[i].y*vec2(exp(-e/34.),exp(-e/7.));}
  if(uK<1.){if(b.x<m.x){m=b;hot=uSr[i].y;}}else{float h=clamp(.5+.5*(m.x-b.x)/uK,0.,1.);hot=mix(hot,uSr[i].y,h);m=vec3(mix(m.x,b.x,h)-uK*h*(1.-h),mix(m.yz,b.yz,h));}}return vec4(m,hot);}
const vec3 WARM=vec3(1.,.47,.085);
vec3 lit(vec3 p,float k){vec3 c=vec3(0.);for(int i=0;i<5;i++){vec3 d=uP[i].xyz-p;float r=uP[i].w*k;float k2=1.+dot(d,d)/(r*r);c+=uQ[i].rgb*uQ[i].w/(k2*sqrt(k2));}return c;}
vec3 room(vec3 r){                                                          // what the glass reflects: a dark studio with three long soft lamps
  float a=smoothstep(.50,.62,r.x*.62-r.y*.78)*smoothstep(.92,.74,r.x*.62-r.y*.78),b=smoothstep(.30,.70,-r.x*.9-r.y*.25)*smoothstep(1.,.8,-r.x*.9-r.y*.25),c=smoothstep(.35,.9,r.y),e=r.x*.8-r.y*.6,f=smoothstep(-.16,.12,e)*smoothstep(.30,.14,e);
  return vec3(1.,.93,.84)*a*.55+vec3(.36,.62,.9)*b*.20+vec3(.95,.56,.32)*c*.12+vec3(1.,.90,.80)*f*.24;}
vec4 slab(vec3 rd,int id,float z){                                          // one layer of glass: colour, and how much of it covers what's behind
  float zf=z-uTh*.5,zb=z+uTh*.5,tf=(zf-uO.z)/rd.z,tb=(zb-uO.z)/rd.z;if(tf<0.)return vec4(0.);vec3 a=uO+rd*tf,b=uO+rd*tb;float px=tf/uF;
  vec3 f,g;float own;vec2 sp;if(id<0){vec4 q=field(a.xy);f=q.xyz;own=q.w;sp=gl2;g=field(b.xy).xyz;}else{own=uLP[id].w;float r=min(uLP[id].x,min(uLS[id].z,uLS[id].w));f=box(a.xy,uLS[id],r);g=box(b.xy,uLS[id],r);sp=own*vec2(exp(-max(f.x,0.)/34.),exp(-max(f.x,0.)/7.));}
  float hot=1.;vec3 V=normalize(-rd);
  float fc=smoothstep(.75,-.75,f.x/px),sc=smoothstep(.75,-.75,g.x/px)*(1.-fc);
  vec3 gl=lit(a,.55)*exp(-max(f.x,0.)/40.)*.10*hot+lit(a,.8)*exp(-max(f.x,0.)/7.)*.08*hot+WARM*(sp.x/(1.+sp.x*.35)*.075+sp.y/(1.+sp.y*.35)*.10);   // light spilling off the edge
  vec3 col=vec3(0.);
  if(fc>0.){float d=max(-f.x,0.),bv=clamp(d/9.,0.,1.),q=1.-bv;q=q*q*1.05;vec3 n=normalize(vec3(f.yz*sin(q),-cos(q))),R=reflect(normalize(rd),n);
    vec3 L=lit(a,.62),Lw=lit(a,1.35);float fr=.05+.95*pow(1.-max(dot(n,V),0.),5.);
    col=vec3(.0070,.0058,.0048)+Lw*.020*(.45+.55*exp(-d/60.));                                               // the body of the glass
    col+=room(R)*(fr*.8+.045+q*.35);                                                                           // the lamps
    for(int i=0;i<5;i++){vec3 l=normalize(uP[i].xyz-a),h=normalize(l+V);vec3 dd=uP[i].xyz-a;col+=uQ[i].rgb*uQ[i].w*pow(max(dot(n,h),0.),90.)*q*2.2/(1.+dot(dd,dd)/(uP[i].w*uP[i].w));}
    col+=(L*1.15*hot+vec3(.040,.034,.028))*exp(-d/(1.0+px*.7))+L*hot*.30*exp(-d/9.)+L*hot*.10*exp(-d/34.)+WARM*own*(exp(-d/(1.2+px*.8))*1.5+exp(-d/10.)*.36+exp(-d/44.)*.12+.016);}                         // the lit rim, and the glow just inside it
  vec3 sd=vec3(0.);
  if(sc>0.){float s0=max(f.x,0.),s1=min(g.x,0.),k=clamp(s0/max(s0-s1,1e-4),0.,1.);vec3 h=mix(a,b,k);vec3 n=vec3(normalize(mix(f.yz,g.yz,k)+1e-5),0.),R=reflect(normalize(rd),n);
    vec3 L=lit(h,.8);float e=exp(-k*9.)+exp(-(1.-k)*9.)*.55;sd=vec3(.010,.0085,.0075)+L*(.30+1.25*e)*hot+room(R)*.30+vec3(.05,.044,.038)*e+WARM*own*(.35+1.1*e);}
  float al=max(fc,sc);vec3 c=col*fc+sd*sc;return vec4(c+gl*(1.-al),al);}
void main(){vec2 p=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y)-uC;vec3 rd=uX*(p.x/uF)+uY*(p.y/uF)+uW;
  vec3 c=vec3(.0013,.0010,.0008);vec3 w=uO+rd*((520.-uO.z)/rd.z);c+=lit(w,2.4)*.007;                          // a wall a long way back, only just catching the light
  int ord[${LF}];vec4 s=slab(rd,-1,uL0.x);bool done=false;
  for(int i=0;i<${LF};i++)if(uLP[i].z>.003&&uLP[i].y>uL0.x){vec4 q=slab(rd,i,uLP[i].y);c=mix(c,c*(1.-q.a)+q.rgb,uLP[i].z);}
  if(uL0.y>.003)c=mix(c,c*(1.-s.a)+s.rgb,uL0.y);
  for(int i=0;i<${LF};i++)if(uLP[i].z>.003&&uLP[i].y<=uL0.x){vec4 q=slab(rd,i,uLP[i].y);c=mix(c,c*(1.-q.a)+q.rgb,uLP[i].z);}
  o=vec4(min(c,vec3(9.)),1.);}`
const DS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uT;uniform vec2 uD,uR;uniform float uM;                     // uM: 0 shrink, 1 blur along uD
void main(){vec2 u=gl_FragCoord.xy/uR;if(uM<.5){vec3 c=vec3(0.);for(int x=0;x<4;x++)for(int y=0;y<4;y++)c+=texture(uT,u+(vec2(x,y)-1.5)*uD).rgb;c/=16.;o=vec4(max(c-.05,0.),1.);return;}
  vec3 c=vec3(0.);float w=0.;for(int i=-12;i<=12;i++){float g=exp(-float(i*i)/60.);c+=texture(uT,u+uD*float(i)).rgb*g;w+=g;}o=vec4(c/w,1.);}`
const CS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uA,uB,uE;uniform vec2 uR;uniform float uSeed,uG;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 u=gl_FragCoord.xy/uR;vec3 c=texture(uA,u).rgb+texture(uB,u).rgb*.34+texture(uE,u).rgb*.24;c*=uG;
  c=c*(1.+c*.10)/(1.+c*.62);c=pow(max(c,0.),vec3(1./2.2));float n=h(gl_FragCoord.xy+uSeed)+h(gl_FragCoord.xy+uSeed+71.3)-1.;o=vec4(c+n*(1.6/255.)+n*.010*(1.-c.g),1.);}`
export function glass(cv) {
  const g = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false }), W = cv.width, H = cv.height; if (!g) throw new Error('no webgl2')
  if (!g.getExtension('EXT_color_buffer_float')) throw new Error('no float buffers'); g.getExtension('OES_texture_float_linear')
  const prog = f => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); g.attachShader(p, x) } g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); const u = {}; return { p, u: n => u[n] ??= g.getUniformLocation(p, n) } }
  const tex = (w, h) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.HALF_FLOAT, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w, h } }
  const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
  const A = prog(FS), D = prog(DS), C = prog(CS), q = W >> 2, r = H >> 2, q2 = W >> 4, r2 = H >> 4, S = tex(W, H), a1 = tex(q, r), a2 = tex(q, r), b1 = tex(q2, r2), b2 = tex(q2, r2)
  const go = (to, w, h) => { g.bindFramebuffer(g.FRAMEBUFFER, to); g.viewport(0, 0, w, h); g.drawArrays(g.TRIANGLES, 0, 3) }, bind = (i, t) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t) }
  const pass = (src, dst, dx, dy, m) => { g.useProgram(D.p); bind(0, src.t); g.uniform1i(D.u('uT'), 0); g.uniform2f(D.u('uD'), dx, dy); g.uniform2f(D.u('uR'), dst.w, dst.h); g.uniform1f(D.u('uM'), m); go(dst.f, dst.w, dst.h) }
  return s => {
    g.useProgram(A.p); g.uniform2f(A.u('uR'), W, H); g.uniform2f(A.u('uC'), s.cam.cx * W / 1080, s.cam.cy * W / 1080); g.uniform1f(A.u('uF'), s.cam.f * W / 1080); g.uniform3fv(A.u('uO'), s.cam.o); g.uniform3fv(A.u('uX'), s.cam.r); g.uniform3fv(A.u('uY'), s.cam.d); g.uniform3fv(A.u('uW'), s.cam.w)
    const n = Math.min(N, s.slabs.length), F = new Float32Array(N * 4), R = new Float32Array(N * 2); s.slabs.slice(0, N).forEach((x, i) => { F.set([x.x, x.y, Math.max(0, x.w / 2), Math.max(0, x.h / 2)], i * 4); R.set([x.r, x.hot ?? 0], i * 2) })
    g.uniform4fv(A.u('uS'), F); g.uniform2fv(A.u('uSr'), R); g.uniform1i(A.u('uN'), n); g.uniform1f(A.u('uK'), s.k); g.uniform1f(A.u('uTh'), s.th); g.uniform2f(A.u('uL0'), s.z, s.o)
    const P = new Float32Array(LF * 4), Q = new Float32Array(LF * 4); s.lifts.slice(0, LF).forEach((x, i) => { P.set([x.x, x.y, Math.max(1, x.w / 2), Math.max(1, x.h / 2)], i * 4); Q.set([x.r, x.z, x.o, x.hot ?? 0], i * 4) }); g.uniform4fv(A.u('uLS'), P); g.uniform4fv(A.u('uLP'), Q)
    const lp = new Float32Array(20), lc = new Float32Array(20); s.lights.slice(0, 5).forEach((l, i) => { lp.set([l.x, l.y, l.z, l.r], i * 4); lc.set([...l.c, l.i], i * 4) }); for (let i = s.lights.length; i < 5; i++) lp[i * 4 + 3] = 1; g.uniform4fv(A.u('uP'), lp); g.uniform4fv(A.u('uQ'), lc)
    go(S.f, W, H); pass(S, a1, 1 / W, 1 / H, 0); pass(a1, b1, 1 / q, 1 / r, 0); pass(a1, a2, 1 / q, 0, 1); pass(a2, a1, 0, 1 / r, 1); pass(b1, b2, 1.6 / q2, 0, 1); pass(b2, b1, 0, 1.6 / r2, 1)
    g.useProgram(C.p); bind(0, S.t); bind(1, a1.t); bind(2, b1.t); g.uniform1i(C.u('uA'), 0); g.uniform1i(C.u('uB'), 1); g.uniform1i(C.u('uE'), 2); g.uniform2f(C.u('uR'), W, H); g.uniform1f(C.u('uSeed'), s.seed); g.uniform1f(C.u('uG'), s.gain); go(null, W, H); g.finish()
  }
}
