/* Every picture in the film is one pass to a buffer, then one shared finishing pass. */

export const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; uv.y=1.-uv.y; gl_Position=vec4(p,0.,1.); }`

const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform float t; uniform vec2 res;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
`

/* THE DISH. grow: how far along the paths it has got (same unit as the baked
   arrival map). spill: how far past the glass. cam: zoom and centre. */
export const DISH = HEAD + `
uniform sampler2D growT, widthT; uniform float grow, thick, zoom, pulse, fear; uniform vec2 pan;
const vec2 C=vec2(.5,.47); const float RD=.44;
float arrival(vec2 q){ vec3 c=texelFetch(growT,ivec2(clamp(q,0.,.9999)*vec2(textureSize(growT,0))),0).rgb*255.; return (c.g*256.+c.b)/65535.; }
/* thickness of the colony at q: 0 where it has not arrived */
float body(vec2 q){
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.;
  float d=texture(growT,q).r*3.2, a=arrival(q), w=texture(widthT,q).r;
  float age=(grow-a); if(age<=0.) return 0.;
  float g=smoothstep(0.,.10+.55*w,age)*thick; float e=max(.0001,g);
  float k=1.-(d*d)/(e*e); return k>0.? sqrt(k)*g*(.35+1.9*w) : 0.;
}
void main(){
  float asp=res.y/res.x;
  vec2 q=(uv-vec2(.5,.47))/zoom+vec2(.5,.47)+pan;
  vec2 m=vec2(q.x-C.x,(q.y-C.y)*asp); float r=length(m); vec2 dir=m/max(r,1e-4);
  /* the bench: dark steel under a cold lamp */
  float sh=fbm(q*vec2(3.,9.)); vec3 bench=mix(vec3(.020,.026,.032),vec3(.072,.090,.104),smoothstep(.95,.05,length(m-vec2(-.12,-.34))));
  bench*=.8+.4*sh; bench+=.018*vn(q*vec2(900.,40.));
  bench*=1.-.62*smoothstep(.10,.0,abs(r-RD-.045))*step(RD,r);                 /* the dish's own shadow */
  /* the jelly: lit from below, so the dish is the brightest thing in the frame */
  float lamp=exp(-3.1*dot(m-vec2(.03,-.02),m-vec2(.03,-.02))/(RD*RD));
  vec3 jelly=mix(vec3(.40,.47,.46),vec3(.93,.93,.84),lamp); jelly*=.93+.10*fbm(q*vec2(14.,14.*asp)+3.);
  jelly*=1.-.30*smoothstep(RD*.72,RD,r);
  float in_=smoothstep(RD+.002,RD-.002,r);
  vec3 col=mix(bench,jelly,in_);
  /* the colony */
  float px=1.4/res.x; float h=body(q);
  float hx=body(q+vec2(px*2.,0.))-body(q-vec2(px*2.,0.)), hy=body(q+vec2(0.,px*2./asp))-body(q-vec2(0.,px*2./asp));
  /* it takes the food out of the jelly round it, and casts a shadow */
  float near=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; near+=step(.001,body(q+vec2(cos(a),sin(a)/asp)*.011)); } near/=8.;
  float shd=0.; for(int i=1;i<5;i++) shd+=step(.02,body(q-vec2(.0016,-.0014)*float(i))); shd/=4.;
  col*=1.-.30*near*in_; col*=1.-.34*shd*(1.-smoothstep(0.,.05,h));
  if(h>0.){
    vec3 n=normalize(vec3(-hx*2.1,-hy*2.1,.34)); vec3 L=normalize(vec3(-.45,-.62,.64)); 
    float dif=max(0.,dot(n,L)), sp=pow(max(0.,dot(reflect(-L,n),vec3(0,0,1))),26.);
    vec3 young=vec3(.90,.60,.20), old=vec3(.70,.33,.09), dark=vec3(.30,.105,.03);
    float w=clamp(h*1.25,0.,1.); vec3 base=mix(young,mix(old,dark,smoothstep(.45,1.,w)*.6),smoothstep(.06,.75,w));
    base=mix(base,vec3(.055,.030,.020),fear*(.45+.4*w));                       /* once out, it goes dark */
    vec3 cc=base*(.34+.92*dif)+sp*vec3(1.,.95,.84)*(.55+.3*fear);
    float tip=smoothstep(.030,.0,grow-arrival(q)); cc=mix(cc,vec3(1.,.93,.70),tip*.75);
    float beat=pulse*smoothstep(.085,.0,abs(fract(arrival(q)*2.4-t*.62)-.5)); cc+=beat*vec3(1.,.40,.10)*(.12+.75*w);
    col=mix(col,cc,smoothstep(0.,.045,h));
  }
  /* the glass: two rims and the lamp caught in them */
  float rim=smoothstep(.0085,.0,abs(r-RD-.004)), rim2=smoothstep(.004,.0,abs(r-RD-.021));
  float ang=atan(dir.y,dir.x); float glint=pow(max(0.,cos(ang+2.25)),10.)+.55*pow(max(0.,cos(ang-.75)),22.);
  col=mix(col,col*.42+vec3(.22,.27,.28),rim*.75); col+=rim*glint*vec3(.95,1.,1.)*.85+rim2*(.09+.65*glint)*vec3(.72,.86,.92);
  float sheet=smoothstep(.20,.0,abs(dot(m,normalize(vec2(.62,.78)))+.17))*in_; col+=sheet*.035*vec3(.8,.95,1.);
  o=vec4(col,1.);
}`

/* THE WORLD. The same thing, seen from far above at night. */
export const WORLD = HEAD + `
uniform sampler2D growT, widthT; uniform float zoom, up, hole; uniform vec2 pan;
void main(){
  vec2 q=(uv-vec2(.5,.47))/zoom+vec2(.5,.47)+pan; vec3 c=texelFetch(growT,ivec2(clamp(q,0.,.9999)*vec2(textureSize(growT,0))),0).rgb*255.;
  float a=(c.g*256.+c.b)/65535., d=texture(growT,q).r*3.2, w=texture(widthT,q).r;
  float line=exp(-d*d*1.6)*(.10+1.5*w), halo=exp(-d*1.15)*(.02+.42*w);
  vec2 cell=floor(q*res/5.); float lamp=step(.70,h1(cell))*smoothstep(1.5,.2,d)*(.55+.45*sin(t*1.3+h1(cell+3.)*40.));
  float run=smoothstep(.030,.0,abs(fract(a*1.7-t*.36)-.5))*exp(-d*d*2.)*(.06+1.5*w);
  vec3 col=vec3(.012,.011,.012)+line*vec3(.86,.50,.20)+halo*vec3(.60,.26,.09)+lamp*vec3(1.,.83,.55)*.50+run*vec3(.55,.80,1.)*1.1;
  col*=smoothstep(.98,.25,length((uv-.5)*vec2(1.,1.25))); col*=1.-hole*smoothstep(.30,.0,length((uv-vec2(.5,.475))*vec2(.62,1.9)));
  o=vec4(col*up,1.);
}`

/* THE FINISH: the signal breaking, the lens, the grain. g is how broken it is. */
export const POST = HEAD + `
float gr(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; return float(v.x>>8)/16777215.; }
uniform sampler2D src; uniform float g, seed, fade, vig, shake, crt, flip;
vec3 S(vec2 q){ q=clamp(q,.001,.999); if(flip>.5) q.y=1.-q.y; return texture(src,q).rgb; }
void main(){
  vec2 q=uv; float fr=floor(t*30.);
  q+=shake*vec2(vn(vec2(t*9.,1.))-.5,vn(vec2(3.,t*8.))-.5);
  float row=floor(q.y*mix(18.,70.,h1(vec2(fr,seed)))), n=h1(vec2(row,fr+seed));
  q.x+=step(1.-.55*g,n)*(h1(vec2(row,fr+seed+9.))-.5)*.46*g;
  vec2 bl=floor(q*vec2(7.,18.)); float b=step(1.-.34*g*g,h1(bl+fr*.37+seed));
  q+=b*(vec2(h1(bl+1.+fr),h1(bl+2.+fr))-.5)*.36*g;
  float ca=.0011+.020*g*(.3+n);
  vec3 c=vec3(S(q+vec2(ca,0.)).r,S(q).g,S(q-vec2(ca,0.)).b);
  float ln=.5+.5*sin(uv.y*res.y*1.5708); c*=1.-(crt*.13+.34*min(1.,g))*ln;
  c+=g*step(.985-.02*g,h1(vec2(row*3.,fr*1.7+seed)))*vec3(.55,.62,.66);
  c*=1.-vig*smoothstep(.24,.80,length((uv-.5)*vec2(.92,1.)));
  c+=(gr(uvec3(uv*res,uint(fr)))-.5)*.040;
  o=vec4(clamp(c,0.,1.)*fade,1.);
}`
