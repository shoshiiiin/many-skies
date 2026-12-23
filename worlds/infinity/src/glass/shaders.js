// The optics. Lengths are CSS pixels, y points down like on the page; colours are linear.
export const MAX_PARTS = 8;

export const COPY = `varying vec2 v; uniform sampler2D t,tSoft; uniform float uDim,uFoot,uCorner,uBlur;
void main(){ vec3 c=mix(texture2D(t,v).rgb,texture2D(tSoft,v).rgb,uBlur); c*=1.-uDim; c*=1.-uFoot*smoothstep(.75,0.,v.y); c*=1.-uCorner*smoothstep(1.05,.05,length(v*vec2(.95,1.1)));
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`;
export const DOWN = `varying vec2 v; uniform sampler2D t; uniform vec2 p;
void main(){ vec3 s=texture2D(t,v).rgb*4.; s+=texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb; gl_FragColor=vec4(s/8.,1.); }`;
export const UP = `varying vec2 v; uniform sampler2D t; uniform vec2 p;
void main(){ vec3 s=(texture2D(t,v+vec2(p.x,p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v-p).rgb)*2.;
s+=texture2D(t,v+vec2(2.*p.x,0.)).rgb+texture2D(t,v-vec2(2.*p.x,0.)).rgb+texture2D(t,v+vec2(0.,2.*p.y)).rgb+texture2D(t,v-vec2(0.,2.*p.y)).rgb; gl_FragColor=vec4(s/12.,1.); }`;

/** Places a quad over a box given in page pixels. */
export const QUAD = `varying vec2 vP; uniform vec4 uBox; uniform vec2 uSize;
void main(){ vP=mix(uBox.xy,uBox.zw,vec2(uv.x,1.-uv.y)); vec2 q=vP/uSize; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.); }`;

const LIGHT = `uniform sampler2D tSharp,tMid,tSoft; uniform vec2 uSize,uSun; uniform vec3 uInk,uGold,uSilver; uniform float uMoon,uAlpha,uTime;
vec2 at(vec2 p){ return vec2(p.x/uSize.x,1.-p.y/uSize.y); }
vec3 seen(vec2 p,float frost){ vec2 q=clamp(at(p),.002,.998); return frost<.5?mix(texture2D(tSharp,q).rgb,texture2D(tMid,q).rgb,frost*2.):mix(texture2D(tMid,q).rgb,texture2D(tSoft,q).rgb,frost*2.-1.); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 bent(vec2 p,vec2 by,float frost){ return vec3(seen(p-by*.9,frost).r,seen(p-by,frost).g,seen(p-by*1.12,frost).b); }`;

export const PANE = `varying vec2 vP; ${LIGHT}
uniform vec4 uShape[${MAX_PARTS}]; uniform vec4 uTrait[${MAX_PARTS}]; uniform vec3 uTone[${MAX_PARTS}]; uniform int uCount; uniform float uMerge,uEdge,uBend,uFrost,uTint,uCap,uPour,uShadow,uSat; uniform vec3 uSlosh;
float box(vec2 p,int i){ vec4 s=uShape[i]; float r=uTrait[i].x, n=r>min(s.z,s.w)-.6?2.:2.5; vec2 q=abs(p-s.xy)-s.zw+r, m=max(q,0.); return pow(pow(m.x,n)+pow(m.y,n)+1e-6,1./n)+min(max(q.x,q.y),0.)-r; }
float field(vec2 p){ float d=1e4; for(int i=0;i<${MAX_PARTS};i++){ if(i>=uCount) break; float b=box(p,i), h=max(uMerge-abs(d-b),0.)/max(uMerge,.001); d=min(d,b)-h*h*uMerge*.25; } return d; }
void main(){
  float d=field(vP); float drop=uShadow*smoothstep(30.,-12.,field(vP-vec2(0.,9.)));
  float cover=smoothstep(.7,-.7,d);
  if(cover<=0.&&drop<.004) discard;
  vec2 n=vec2(field(vP+vec2(1.,0.))-field(vP-vec2(1.,0.)),field(vP+vec2(0.,1.))-field(vP-vec2(0.,1.))); n/=max(length(n),1e-3);
  float inside=clamp(-d/uEdge,0.,1.), bevel=pow(1.-inside,2.6);
  vec3 c=bent(vP,n*bevel*uBend,uFrost);
  float g=lum(c); c=max(mix(vec3(g),c,uSat),0.);
  c=mix(c,uInk,uTint); g=lum(c); c*=uCap/max(g,uCap);
  float facing=dot(n,uSun);
  c+=mix(uGold,uSilver,uMoon)*bevel*bevel*(.02+.1*pow(max(facing,0.),2.));
  for(int i=0;i<${MAX_PARTS};i++){ if(i>=uCount) break; vec4 s=uShape[i], k=uTrait[i]; vec3 tone=uTone[i]; vec2 l=vP-s.xy; float b=box(vP,i);
    c+=tone*k.w*(.1+.5*bevel)*smoothstep(1.,-3.,b);
    if(k.y<0.) continue;
    bool flat_=k.z>.5; float wall=flat_?2.:4., full=step(.995,k.y);
    float along=flat_?l.x:-l.y, across=flat_?l.y:l.x, reach=flat_?s.z:s.w, wide=flat_?s.w:s.z;
    float level=mix(-reach+wall,reach-wall,k.y)+full*20.;
    float ripple=(sin(across*.16+uTime*2.6)+sin(across*.09-uTime*1.7))*(.5+uSlosh.z*2.2)*(flat_?.5:1.);
    float under=level+across*uSlosh.x*(flat_?.35:1.)+ripple-along;
    float wet=smoothstep(.8,-.8,b+wall)*smoothstep(-.7,.7,under)*step(.004,k.y);
    float deep=clamp(under/(2.*reach),0.,1.), dome=clamp(1.+(b+wall)/(min(s.z,s.w)*.8),0.,1.);
    vec3 pool=tone*uPour*(flat_?1.02-.12*(l.y/s.w+1.)*.5:1.12-.5*deep); pool+=tone*.3*uPour*pow(dome,4.)*max(dot(n,-uSun),0.);
    pool+=bent(vP,n*bevel*uBend*.6,.4)*.1;
    pool+=(tone*.7+.25)*uPour*smoothstep(1.8,.2,abs(under-.9))*(1.-full);
    c=mix(c,pool,wet*.95);
    if(!flat_) c+=vec3(.13)*smoothstep(1.,0.,length((l-vec2(-s.z*.34,-s.w*.52))/vec2(s.z*.34,s.w*.15)));
  }
  float line=smoothstep(1.15,.25,abs(d+.8)), shine=.12+.85*pow(abs(facing),4.)*(facing>0.?1.:.4);
  c+=mix(uGold,uSilver,uMoon)*line*shine;
  float a=cover*uAlpha, dark=(1.-cover)*drop*uAlpha, sum=a+dark;
  gl_FragColor=vec4(c*a/max(sum,1e-4),sum);
  #include <colorspace_fragment>
}`;

/** Letters as solid glass that shows the same world under the other sky: night by day, day by night.
    tText: the text, sharp; tDome: the same blurred, read as height. */
export const LETTERS = `varying vec2 vP; ${LIGHT} uniform sampler2D tText,tDome; uniform vec4 uBox; uniform vec3 uNight,uDusk,uDawn,uDay;
vec2 on(vec2 p){ vec2 q=(p-uBox.xy)/(uBox.zw-uBox.xy); return vec2(q.x,1.-q.y); }
float dome(vec2 p){ return texture2D(tDome,on(p)).r; }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float stars(vec2 p,float cell,float rare){ vec2 i=floor(p/cell), f=p/cell-i, o=vec2(hash(i),hash(i+7.))*.6+.2; float k=hash(i+3.); return step(rare,k)*smoothstep(.95/cell*(1.+k),0.,length(f-o))*(.65+.35*sin(uTime*1.7+k*90.)); }
void main(){
  float a=texture2D(tText,on(vP)).r, drop=texture2D(tDome,on(vP-vec2(0.,8.))).r*.34;
  if(a<.004&&drop<.004) discard;
  vec2 g=vec2(dome(vP+vec2(1.5,0.))-dome(vP-vec2(1.5,0.)),dome(vP+vec2(0.,1.5))-dome(vP-vec2(0.,1.5)));
  float slope=smoothstep(.05,.2,length(g))*smoothstep(1.,.62,dome(vP)); vec2 n=-g/max(length(g),1e-4);
  vec2 by=n*slope*40.; vec3 world=bent(vP,by,.22); float w=lum(world), facing=dot(n,uSun);
  float down=clamp((vP.y-uBox.y-40.)/max(uBox.w-uBox.y-80.,1.),0.,1.);
  vec3 night=mix(uNight,uDusk,down*down)*(.45+1.5*w)+(stars(vP-by*.5,17.,.62)*uSilver+stars(vP-by*.3,9.,.8)*uSilver*.7)*(1.-down*.5);
  vec3 day=mix(uDay,uDawn,down)*(.75+min(w*2.5,.5));
  vec3 c=mix(night,day,uMoon), rim=mix(uSilver,uGold,uMoon);
  c+=rim*slope*(.02+.22*pow(max(facing,0.),2.));
  float edge=smoothstep(.35,.75,a)*(1.-smoothstep(.75,1.,texture2D(tText,on(vP+n*-1.6)).r)); c+=rim*edge*(.1+.85*pow(max(facing,0.),1.5)+.25*pow(max(-facing,0.),3.));
  float sum=max(a,drop)*uAlpha; gl_FragColor=vec4(c*a/max(max(a,drop),1e-4),sum);
  #include <colorspace_fragment>
}`;
