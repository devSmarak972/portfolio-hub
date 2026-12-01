/* WebGL2 renderer for the studio car: paint, clear coat scratches, film, water, glass and the inspection lamp. No libraries. */
import { buildBody, buildCabin, buildWheel, buildParts, buildPolisher, buildLamp, buildSqueegee, buildBay, buildLaneProps, buildPlotter, buildCarriage, buildFilmWeb, buildBench, buildBlockMesh, bodyPoint, bodyX, BODY_COLS, BODY_ROWS, WHEELS, wheelZ, ARCH } from './car-model.js';

export const PANEL_IDS = { hood: 1, frontBumper: 2, fenderL: 3, fenderR: 4, doorL: 5, doorR: 6, quarterL: 7, quarterR: 8, roof: 9, trunk: 10, rearBumper: 11, rockerL: 12, rockerR: 13, headlights: 14, mirrors: 15, frontGlass: 16, rearGlass: 17, backGlass: 18, windshield: 19 };
export const PANEL_NAMES = Object.fromEntries(Object.entries(PANEL_IDS).map(([k, v]) => [v, k]));

const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aMat; layout(location=3) in vec2 aAux;
uniform mat4 uVP, uM; uniform float uMirror;
out vec3 vP, vN, vL; flat out float vMat; out vec2 vA;
void main(){
  vL = aPos;
  vec4 w = uM * vec4(aPos,1.);
  vP = w.xyz; vN = mat3(uM) * aNor; vMat = aMat; vA = aAux;
  gl_Position = uVP * vec4(w.x, w.y*uMirror, w.z, 1.);
}`;

const COMMON = `#version 300 es
precision highp float;
uniform vec3 uEye; uniform float uDim, uTime; uniform vec3 uLamp; uniform vec3 uLampAxis; uniform float uLampOn;
uniform vec3 uWall;
float sat(float x){ return clamp(x,0.,1.); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
// a light bar: hard core, soft edge
float bar(float d, float w, float soft){ return 1. - smoothstep(w, w + soft, abs(d)); }
// what the paint sees: broad light panels on a dark ceiling, a wall tube, a dark horizon and a lit floor
uniform float uBayX, uArch;
float archBar(vec3 p, vec3 r, float ax, float soft){ float t = (ax-p.x)/(abs(r.x)<.01?.01:r.x); if(t<0.) return 0.; vec2 q = vec2(p.z+r.z*t, (p.y+r.y*t)/1.25); return q.y<0.?0.:bar(length(q)-1.72,.05,soft*1.5); }
vec3 room(vec3 p, vec3 r, float blur){
  float soft = .035 + blur*.8;
  vec3 c;
  if(r.y > .0){
    float t = (3.1 - p.y)/max(r.y,.015);
    vec2 q = p.xz + r.xz*t;
    float gx = abs(fract((q.x+uBayX)/3.2)-.5)*3.2;
    float seg = smoothstep(1.52,1.52-.05-blur,gx) * (1. - smoothstep(6.,9.,abs(q.x)));
    float b = 0.;
    for(int i=-1;i<=1;i++) b += bar(q.y - float(i)*1.75, .20, soft);
    vec3 ceilc = uWall*.06 + vec3(.95,.985,1.)*b*seg*5.2*uDim/(1.+blur*2.6);
    float tz = 4.4/max(abs(r.z),.03);
    float y = p.y + r.y*tz, x = p.x + r.x*tz;
    float wf = smoothstep(1.45,1.40-blur,abs(fract((x+uBayX)/3.2)-.5)*3.2) * (1.-smoothstep(6.,9.,abs(x)));
    vec3 wallc = uWall*mix(.03,.15,smoothstep(.2,3.,y)) + vec3(.95,.985,1.)*bar(y-2.0,.34,soft)*wf*2.2*uDim/(1.+blur*3.);
    c = mix(wallc, ceilc, smoothstep(2.95,3.2,y));
    if(abs(r.z) < .03) c = ceilc;
    if(uArch > .5) c += vec3(.95,.985,1.)*4.*(archBar(p,r,13.4-uBayX,soft)+archBar(p,r,18.6-uBayX,soft));
  } else {
    float t = p.y / max(-r.y, .03);
    vec2 q = p.xz + r.xz*t;
    vec2 e = abs(q) - vec2(1.95,.62);
    float d = length(max(e,0.)) + min(max(e.x,e.y),0.);
    vec3 fl = uWall*.24*mix(.03, 1., smoothstep(-.15, .9, d))*mix(1.,2.2,smoothstep(1.,4.,d));
    c = mix(uWall*.05, fl, smoothstep(0.02,.16,-r.y));
  }
  return c;
}
// nearest point of the lamp bar to a ray: returns angle distance and the point
vec2 lampRay(vec3 p, vec3 r, out vec3 best){
  best = uLamp; if(uLampOn < .01) return vec2(9.);
  float bd = 9.;
  for(int i=0;i<7;i++){
    vec3 q = uLamp + uLampAxis * (float(i)/6.*2.-1.) * .34;
    vec3 l = q - p; float L = length(l);
    float d = acos(clamp(dot(l/L, r),-1.,1.));
    if(d < bd){ bd = d; best = q; }
  }
  // perpendicular distance to the bar segment, in angle units
  vec3 l = uLamp - p; float L = length(l);
  vec3 ax = uLampAxis; 
  vec3 nrm = normalize(cross(cross(l,ax),l) + 1e-5);
  float tt = dot(l, l) / max(dot(r, l), 1e-3);
  vec3 hit = p + r*tt - uLamp;
  float al = clamp(dot(hit, nrm), -.34, .34);
  float pd = length(hit - nrm*al) / L;
  if(dot(r,l) < 0.) pd = 9.;
  return vec2(pd, L);
}
vec3 tone(vec3 c){ c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.), vec3(1./2.2)); }
`;

const FS = COMMON + `
in vec3 vP, vN, vL; flat in float vMat; in vec2 vA;
uniform float uLift, uExplode, uMacro, uMirrorF, uSplit;
uniform float uPass; // 0 opaque, 1 glass, 2 pick
uniform vec3 uPaint; uniform float uFlake;
uniform float uPolish[20]; uniform float uMark[20]; uniform vec3 uMarkCol[20]; uniform float uHover; uniform float uDefect;
uniform float uFilmLay, uFilmSq, uFilmOn, uWet, uRoll, uMaskX; uniform vec3 uTint;
uniform sampler2D uScr;
out vec4 o;

const vec2 W1 = vec2(1.38,.345), W2 = vec2(-1.36,.345);
float gA(float d){ float w = fwidth(d); return 1. - smoothstep(.0016, .0016 + max(w,.0012), abs(d)); }

float frontShut(float y){ return .72 - .10*smoothstep(.35,.85,y); }
float rearShut(float y){ return -.62 + .30*pow(sat((.95-y)/.65),1.6); }
float bumpF(float y){ return 1.80 + .20*smoothstep(.48,.68,y); }
float bumpR(float y){ return -1.80 - .16*smoothstep(.5,.75,y); }

struct Surf { float id; float gap; float trim; float lamp; };

Surf classify(vec3 p, vec3 n, vec2 a){
  Surf s; s.id = 0.; s.gap = 0.; s.trim = 0.; s.lamp = 0.;
  bool left = p.z < 0.;
  if(vMat < .5){
    float v = a.x, x = p.x, y = p.y, az = abs(p.z);
    float front = frontShut(y), rear = rearShut(y);
    if(v > .735 && x > -0.2){
      s.id = x > 2.06 - .16*az*az*3. ? 2. : 1.;
      s.gap = max(s.gap, gA((v-.735)*.5) * step(x, 2.06 - .48*az*az));
      s.gap = max(s.gap, gA(x - (2.06 - .16*az*az*3.)) );
    } else if(v > .74 && x < -1.5){
      s.id = 10.;
      s.gap = max(s.gap, gA((v-.74)*.35)*step(-2.14,x));
    } else {
      s.id = left ? (x > front ? 3. : x > rear ? 5. : 7.) : (x > front ? 4. : x > rear ? 6. : 8.);
      if(x > bumpF(y) ) s.id = 2.;
      if(x < bumpR(y) && y < .80) s.id = 11.;
      if(y < .285 && x < 1.0 && x > -.98) s.id = left ? 12. : 13.;
      float body = step(.285, y);
      s.gap = max(s.gap, gA(x-front)*body*step(y,.9));
      s.gap = max(s.gap, gA(x-rear)*body*step(y,.97));
      s.gap = max(s.gap, gA(y-.285)*step(x,.98)*step(-.96,x));
      s.gap = max(s.gap, gA(x-bumpF(y))*step(.45,y)*step(y,.60));
      s.gap = max(s.gap, gA(x-bumpR(y))*step(.4,y)*step(y,.80));
      s.gap = max(s.gap, gA(y-.80)*step(x,bumpR(.8)));
      s.gap = max(s.gap, gA((v-.735)*.5)*step(.9,x)*step(x,2.06 - .48*az*az));
    }
    // sills and underside
    if(n.y < -.35 && y < .3 && abs(x) < 2.16) s.trim = 1.;
    // fuel door, right rear
    if(!left){ vec2 f = abs(vec2(x+1.62, y-.80)) - vec2(.055,.04); float d = length(max(f,0.))-.02; s.gap = max(s.gap, gA(d)); }
    // front face
    if(x > 1.75){
      // intake
      vec2 q = vec2(az, y);
      vec2 g = abs(q - vec2(.0,.315)) - vec2(.50 - (q.y-.3)*.35, .075);
      float dg = length(max(g,0.)) + min(max(g.x,g.y),0.) - .02;
      vec2 g2 = abs(q - vec2(.70,.31)) - vec2(.075 + (q.y-.3)*.3, .085);
      float d2 = length(max(g2,0.)) + min(max(g2.x,g2.y),0.) - .015;
      float d = min(dg, d2);
      if(d < 0. && x > 1.9) s.trim = 1.6;
      s.gap = max(s.gap, gA(d)*.8);
      // headlamp: slim, swept up towards the fender
      float t = (az - .44)/.40;
      float lo = .532 + .062*t, hi = .556 + .118*t;
      float hd = max(max(lo - y, y - hi), max(.44 - az, az - .835));
      if(hd < 0.006 && x > 1.78){ s.lamp = 1.; s.id = 14.; if(hd > 0.) { s.trim = 1.; s.lamp = 0.; } }
    }
    if(x < -1.95){
      float tl = max(abs(y - (.845 - .02*az)) - .017, az - .80);
      if(tl < .0) s.lamp = 2.;
      else if(tl < .008) s.trim = 1.;
      if(y < .43 - .04*smoothstep(.5,.8,az) ) s.trim = 1.;
      vec2 g = abs(vec2(az, y-.60)) - vec2(.27,.062);
      float d = length(max(g,0.)) + min(max(g.x,g.y),0.) - .012;
      s.gap = max(s.gap, gA(d));
      if(d < 0.) s.trim = max(s.trim, .35);
    }
  } else {
    float f = a.x, x = a.y, y = p.y;
    float fd = frontShut(.95) - .0;
    // where the side glass ends and the roof skin begins
    float rail = .40 - .03*smoothstep(-.6,-1.5,x);
    bool side = f < rail;
    s.id = 9.; s.trim = 0.;
    float screenTop = .30, backTop = -.66;
    float beltY = .925 + .05*smoothstep(-.2,-1.4,x);
    if(side){
      s.trim = 1.; s.id = left ? 5. : 6.;
      float dl = min(y - beltY, (rail - .025 - f)*.8);
      float bp = abs(x + .62 - (y-.95)*.35) - .032;          // B pillar
      dl = min(dl, bp);
      dl = min(dl, (.86 - x) - (y-.95)*.0);
      dl = min(dl, (x + 1.50) - (y-.95)*1.2);
      if(dl > 0.) { s.trim = 2.; s.id = x > -.62 + (y-.95)*.35 ? 16. : 17.; }
      else if(dl > -.012) s.trim = 1.2;
      if(x < -1.2 && dl < 0.) { s.trim = 0.; s.id = left ? 7. : 8.; }
      if(f > rail - .025) s.trim = 0., s.id = 9.;
    } else {
      float edge = rail + .075;
      if(x > screenTop){ 
        s.id = 9.;
        if(f > edge) { s.trim = 2.; s.id = 19.; } else if (f > edge - .02) s.trim = 1.;
        if(x < screenTop + .02 && f > edge) s.trim = 1.;
      } else if(x < backTop){
        if(f > edge) { s.trim = 2.; s.id = 18.; } else if (f > edge - .02) s.trim = 1.;
        if(x > backTop - .02 && f > edge) s.trim = 1.;
        if(x < -1.70) { s.trim = f > edge ? 1. : 0.; s.id = 10.; }
      }
    }
  }
  return s;
}

// --- water beads: returns normal offset (xy) and coverage (z)
vec3 beads(vec2 uv, float seed, float density, float rollY){
  vec3 res = vec3(0.);
  for(int L=0; L<3; L++){
    float sc = L==0 ? 17. : L==1 ? 34. : 74.;
    vec2 q = uv*sc + float(L)*17.3 + seed;
    vec2 id = floor(q);
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
      vec2 c = id + vec2(i,j);
      float h = hash(c), h2 = hash(c+7.7), h3 = hash(c+3.1);
      if(h3 > density*(L==0 ? .5 : L==1 ? .62 : .30)) continue;
      vec2 ctr = c + .5 + (vec2(h,h2)-.5)*.75;
      float r = mix(.16,.46, h2*h2) * smoothstep(h3*.9, h3*.9+.25, density+.1);
      vec2 d = (q - ctr)/r; float l = length(d);
      if(l < 1.){ float k = smoothstep(1.,.86,l); res = vec3(d*(.35+.85*l), k); }
    }
  }
  return res;
}

vec3 glassCol(vec3 p, vec3 n, vec3 V){ return vec3(0.); }

void main(){
  vec3 N = normalize(vN), V = normalize(uEye - vP);
  bool back = dot(N,V) < 0.;
  int mat = int(vMat+.5);
  if(mat <= 1){
    Surf s = classify(vL, N, vA);
    if(mat == 0){
      if(vA.x < .72){
        if(length(vL.xy - W1) < .3855 || length(vL.xy - W2) < .3855) { if(abs(vL.z) > .45) discard; }
      }
      // cabin opening
      if(vA.x > .80 && vL.x < .80 && vL.x > -1.55) discard;
    }
    bool isGl = mat == 1 && s.trim > 1.9;
    if(uLift > .5){ // a chosen panel as a clear skin floating just off the paint
      if(back || abs(s.id-uLift) > .5 || isGl || s.trim > .5 || uLift < 1.5 && vL.x < .84 || mat==1 && uLift > 9.5) discard;
      vec3 Vv = V, Rr = reflect(-V,N); float nv = sat(dot(N,V)), Ff = .06+.94*pow(1.-nv,4.);
      float ed = max(s.gap, smoothstep(.35,.10,nv)*.7);
      vec3 mc = uMarkCol[int(uLift+.5)];
      vec3 cc = mc*(uWall*.55+.2*uDim) + room(vP,Rr,.04)*Ff*1.3 + vec3(.85,.95,1.)*ed*.6*uDim;
      float al = clamp(.46 + Ff*.45 + ed*.5, 0., .96);
      o = vec4(tone(cc)*al, al); return;
    }
    if(uPass > 1.5){
      if(back) discard;
      o = vec4(s.id/255., 0., 0., 1.); return;
    }
    bool isGlass = mat == 1 && s.trim > 1.9;
    float masked = mat==1 ? step(vP.x, uMaskX) * step(-1.72, vP.x) : 0.;
    if(masked > .5 && (isGlass || s.trim > .9) && uPass < 1.5){
      if(uPass > .5) discard;
      if(back) N = -N;
      bool tape = !isGlass || s.trim < 1.5;
      float cr = noise(vP.xy*vec2(5.,9.)+vP.z*4.) - .5, cr2 = noise(vP.zx*vec2(16.,7.)) - .5;
      vec3 Nm = normalize(N + vec3(cr,cr2,-cr)*.28);
      float up = Nm.y*.5+.5;
      vec3 am = uWall*(.35+.65*up) + vec3(.35)*uDim*smoothstep(0.,1.,Nm.y);
      vec3 b; vec3 L = uLamp - vP; float Ld = length(L);
      am += vec3(1.,.97,.92)*uLampOn*sat(dot(Nm,L/Ld))/(.5+Ld*Ld);
      vec3 pc = tape ? vec3(.86,.70,.16) : vec3(.56,.38,.20)*(.92+.08*noise(vP.xy*140.));
      if(!tape){ float edge = smoothstep(.012,.0,abs(fract(vP.x*1.25)-.5)*.8); pc = mix(pc, vec3(.86,.70,.16), smoothstep(.03,.026,abs(fract(vP.x*1.25)-.5))); }
      o = vec4(tone(pc*am*.82),1.); return;
    }
    if(uPass > .5 != isGlass) { discard; }
    if(!isGlass && back){ o = vec4(tone(vec3(.012,.014,.014)+uWall*.015),1.); return; }
    if(back) N = -N;
    float ndv = sat(dot(N,V));
    vec3 R = reflect(-V, N);

    if(isGlass){
      float F = .075 + .925*pow(1.-ndv, 5.);
      float vlt = s.id > 18.5 ? .72 : s.id > 17.5 ? uTint.z : s.id > 16.5 ? uTint.y : uTint.x;
      vec3 c = room(vP, R, .02) * (F*1.1 + .03);
      vec3 b; vec2 lr = lampRay(vP, R, b);
      c += vec3(1.,.97,.9)*uLampOn*(smoothstep(.05,.03,lr.x)*1.5 + .12*exp(-lr.x*9.)) * (F+.1);
      float alpha = 1. - vlt*.92*(1.-F);
      vec3 body = vec3(.008,.011,.011);
      int gi = int(s.id+.5);
      float mk = uMark[min(gi,19)];
      body = mix(body, uMarkCol[min(gi,19)]*.5, mk*.75);
      alpha = max(alpha, mk*.7);
      if(abs(uHover - s.id) < .5){ body += vec3(.25,.14,.04); alpha = max(alpha,.5); }
      o = vec4(tone((body*alpha + c)/max(alpha,.001)) * alpha, alpha); // premultiplied
      return;
    }

    // --- painted panel
    int id = int(s.id+.5);
    bool painted = s.trim < .5 && s.lamp < .5;
    vec3 an = abs(N);
    vec2 uv = an.y > max(an.x,an.z)*.95 ? vP.xz : (an.x > an.z ? vP.zy : vP.xy);

    // film state: one piece, cut to the hood
    float fx = vP.x;
    float haze2 = 0.; float filmed = 0., wetFilm = 0., filmLine = 0., ridge = 0.;
    float az2 = abs(vP.z);
    if(mat==0 && id==1 && vA.x > .742 && fx < 2.04 - .48*az2*az2){
      filmed = uFilmOn * smoothstep(uFilmLay - .004, uFilmLay + .004, fx);
      wetFilm = filmed * (1. - smoothstep(uFilmSq - .02, uFilmSq + .02, fx));
      float fe = min((vA.x-.742)*.9, 2.04 - .48*az2*az2 - fx);
      filmLine = uFilmOn*step(uFilmLay,fx)*(1.-smoothstep(.003,.007,fe));
      ridge = wetFilm*exp(-pow((fx-uFilmSq+.05)/.045,2.));
    }
    if(wetFilm > 0.){
      vec2 q = uv*vec2(5.,6.);
      vec2 g = vec2(noise(q+.1)-noise(q-.1+vec2(.2,0.)), noise(q+vec2(0.,.15))-noise(q-vec2(0.,.15)));
      float bub = 0.; vec2 bq = uv*38.; vec2 bi = floor(bq); vec2 bf = fract(bq)-.5 + (vec2(hash(bi),hash(bi+4.))-.5)*.5;
      float br = hash(bi+9.); float bl = length(bf)/(.1+.3*br);
      vec2 bn = br > .55 && bl < 1. ? bf*2.2*(1.-bl*.2) : vec2(0.);
      vec2 tot = g*.9 + bn;
      vec3 off = an.y > max(an.x,an.z)*.95 ? vec3(tot.x,0.,tot.y) : (an.x>an.z ? vec3(0.,tot.y,tot.x) : vec3(tot.x,tot.y,0.));
      N = normalize(N + off*(.20+ridge*.5)*wetFilm);
    }
    // water
    float wcov = 0.; vec3 wn = vec3(0.);
    if(uWet > 0.){
      vec2 wuv = uv;
      float side = 1.-smoothstep(.45,.75,an.y);
      // everything behind the roll front has slid off
      float cleared = smoothstep(uRoll-.10, uRoll+.04, vP.x + .35*noise(uv*vec2(14.,1.3)) );
      float dens = uWet * (1. - cleared);
      float edge = exp(-pow((vP.x + .35*noise(uv*vec2(14.,1.3)) - uRoll)/.13,2.));
      wuv.y += side * uTime * .02 * edge;
      // gravity pulls beads into tails close to the front
      if(side > .5) wuv.y = mix(wuv.y, wuv.y*.45 + uTime*.15, sat(edge*.9));
      wn = beads(wuv, 0., dens, 0.);
      if(uSplit > .5 && vP.z < 0.){
        vec2 q = uv*vec2(3.4,5.2); float e2 = .08;
        #define WF(v) (noise((v)*1.)*.62 + noise((v)*2.3+4.)*.38)
        float f0 = WF(q), lev = mix(.95,.40,uWet);
        float cv = smoothstep(lev, lev+.03, f0);
        vec2 gr = vec2(WF(q+vec2(e2,0.))-f0, WF(q+vec2(0.,e2))-f0)/e2;
        float rimw = smoothstep(lev+.10,lev,f0)*cv;
        vec2 rip = vec2(noise(uv*30.+uTime*.4)-.5, noise(uv*30.+9.-uTime*.3)-.5);
        wn = vec3(-gr*rimw*1.5 + rip*.12*cv, cv);
      }
      wcov = wn.z;
      vec3 off = an.y > max(an.x,an.z)*.95 ? vec3(wn.x,0.,wn.y) : (an.x>an.z ? vec3(0.,wn.y,wn.x) : vec3(wn.x,wn.y,0.));
      N = normalize(N + off*wcov*.62);
    }

    // defects
    float pol = 1.;
    if(painted || filmed > 0.){
      vec2 ext = id==1 ? vec2(.8,2.1) : id==2 ? vec2(1.75,2.3) : (id==3||id==4) ? vec2(.6,1.95) : (id==5||id==6) ? vec2(-.65,.72) : (id==7||id==8) ? vec2(-2.05,-.35) : id==9 ? vec2(-1.7,1.) : id==10 ? vec2(-2.2,-1.4) : id==11 ? vec2(-2.25,-1.75) : vec2(-1.,1.);
      float lt = (ext.y - vP.x)/(ext.y-ext.x);
      float edge = lt + .07*sin(uv.y*26.) + .04*noise(uv*22.);
      pol = smoothstep(edge-.05, edge+.05, uPolish[min(id,19)]*1.25-.12);
      if(id < 1 || id > 13) pol = max(pol, uPolish[1]);
    }
    float defect = painted ? uDefect*(1.-pol)*(1.-filmed*.0) : 0.;

    float chip = 0., rim = 0., spot = 0., holo = 0.; float rust = 0.;
    if(uMacro > .5 && painted && an.z > .4){
      float kx = (.675 - vP.x)/.27; float wn2 = 1.;
      #define WIN(k) (smoothstep(-.10,.06,kx-float(k))*smoothstep(1.10,.94,kx-float(k)))
      defect = uDefect*(.12 + .95*WIN(0));
      holo = WIN(1);
      float ws = WIN(2);
      for(int L=0;L<2;L++){ vec2 q = uv*(L==0?26.:48.)+float(L)*9.; vec2 id2=floor(q); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 cc=id2+vec2(i,j); float h=hash(cc),h2=hash(cc+3.); if(h>.5) continue; vec2 dd=q-(cc+.5+(vec2(h2,hash(cc+8.))-.5)*.7); float rr=.12+.30*h2; float l=length(dd)/rr+.10*noise(dd*9.+h*20.); spot=max(spot, ws*(smoothstep(.16,.0,abs(l-.92))+.45*smoothstep(.12,.0,abs(l-.62))+.16*step(l,.92))); } }
      float we = WIN(3);
      vec2 ec = vec2(vP.x+.265, vP.y-.60);
      float eb = min(length(ec*vec2(1.,1.35))-.062, min(length(ec-vec2(.052,-.058))-.024, length(ec-vec2(-.06,-.03))-.018)) + .030*(noise(uv*34.)-.5)+.016*(noise(uv*90.)-.5);
      float et = we*smoothstep(.004,-.004,eb);
      mat2 rm = mat2(.8,.6,-.6,.8); vec2 wq = uv*70. + 2.5*vec2(noise(uv*30.),noise(uv*30.+7.)); vec2 wq2 = rm*wq*1.9; vec2 wr = vec2(noise(wq+vec2(.6,0.))-noise(wq-vec2(.6,0.)), noise(wq+vec2(0.,.6))-noise(wq-vec2(0.,.6))) + .7*vec2(noise(wq2+vec2(.6,0.))-noise(wq2-vec2(.6,0.)), noise(wq2+vec2(0.,.6))-noise(wq2-vec2(0.,.6)));
      N = normalize(N + vec3(wr,0.)*et*.20 + vec3(normalize(ec+1e-4),0.)*smoothstep(.010,.0,abs(eb))*we*.30);
      rim = smoothstep(.006,.0,abs(eb))*we*.5 ; haze2 = et;
      float wc = WIN(4);
      for(int L=0;L<2;L++){ vec2 q = uv*(L==0?17.:38.)+float(L)*5.; vec2 id2=floor(q); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 cc=id2+vec2(i,j); float h=hash(cc+1.); if(h>.30) continue; vec2 dd=q-(cc+.5+(vec2(hash(cc+4.),hash(cc+6.))-.5)*.8); float rr=.05+.22*pow(hash(cc+2.),2.6); float a2=atan(dd.y,dd.x); float l=length(dd)/rr*(1.+.13*sin(a2*2.+h*30.)+.09*sin(a2*5.+h*70.)+.07*sin(a2*9.+h*50.)); float in2=smoothstep(1.,.88,l)*wc; if(in2>chip){ chip=in2; rust=step(.82,hash(cc+11.)); } float rg=smoothstep(.22,.0,abs(l-1.08))*wc; rim=max(rim,rg*.8); N=normalize(N - vec3(dd/rr,0.)*smoothstep(.2,.0,abs(l-1.))*wc*.5); } }
    }
    // base coat: metallic with depth
    R = reflect(-V, N); ndv = sat(dot(N,V));
    vec3 paint = uPaint;
    float up = N.y*.5+.5;
    vec3 amb = uWall*(.12+.55*up) + vec3(.55)*uDim*smoothstep(.1,1.,N.y);
    float fade = smoothstep(4., 1.2, length(uEye-vP)); float fk = hash(floor(uv*900.));
    float sparkle = fk > .9 ? pow(sat(dot(normalize(N + (vec3(hash(floor(uv*900.)+3.),hash(floor(uv*900.)+5.),fk)-.5)*.55), normalize(V+vec3(0.,1.,.2)))), 40.) : 0.;
    vec3 c = paint*(amb*.16 + room(vP, normalize(mix(R,N,.30)), .42)*1.25*(.10+.90*ndv*ndv)) + uFlake*(paint*3.+vec3(.02,.03,.06))*sparkle*2.6*fade*(.25+uDim);
    // lamp on the metallic layer
    vec3 L = uLamp - vP; float Ld = length(L); L /= Ld;
    vec3 H = normalize(L+V);
    float ndl = sat(dot(N,L));
    c += paint*uLampOn*(ndl*.55 + pow(sat(dot(N,H)),22.)*2.2) / (.35+Ld*Ld)*1.3;

    // clear coat
    float F = .075 + .925*pow(1.-ndv, 5.);
    F = mix(F, F*.8, defect);
    float haze = defect*.06 + haze2*.5;
    float rb = min(.5, length(fwidth(R))*1.6); // widen the reflection where it would alias
    vec3 refl = room(vP, R, .004 + rb + haze*1.4 + .05*smoothstep(.6,.95,N.y));
    vec3 best; vec2 lr = lampRay(vP, R, best);
    float core = smoothstep(.062, .045 - haze*.3, lr.x);
    vec3 lampc = vec3(1.,.975,.92);
    refl += lampc*uLampOn*(core*7.5 + .5*exp(-lr.x*10.) + (1.8*defect)*exp(-lr.x*6.5)*.22);
    c += refl*F*1.18;
    c += lampc*uLampOn*core*.18;

    if(uMacro > .5){
      float lk = exp(-lr.x*lr.x*20.) + .10;
      if(holo > 0.){ float st = sin(uv.y*150. + 5.*sin(uv.x*26.) + 2.*noise(uv*14.)); float sh2 = pow(sat(.5+.5*st),3.)*(.6+.4*sin(uv.x*60.+uLamp.x*22.)); c += vec3(.55,.72,1.)*uLampOn*holo*sh2*lk*.22; }
      c += spot*vec3(.8,.85,.82)*(uLampOn*lk*.42 + .05*uDim);
      c = mix(c, c*.55 + vec3(.085,.10,.125)*(.35+uLampOn*lk*1.6)*(.75+.5*noise(uv*80.)), haze2*.72);
      c += rim*lampc*(uLampOn*lk*.40+.04);
      if(chip > 0.){ vec3 cc = rust > .5 ? vec3(.22,.075,.02) : vec3(.34,.35,.34); c = mix(c, cc*(.2 + uLampOn*(ndl*.9)/(.3+Ld*Ld) + .5*uDim)*(.75+.5*noise(uv*300.)), chip); }
    }
    // swirl marks: a scratch lights up only where it runs across the direction to the highlight
    if(defect > .003){
      vec3 Lb = normalize(best - vP); vec3 Hb = normalize(Lb + V);
      vec3 d3 = Hb - N*dot(Hb,N);
      vec2 d2 = an.y > max(an.x,an.z)*.95 ? d3.xz : (an.x > an.z ? d3.zy : d3.xy);
      float dl = length(d2);
      vec2 dir = d2/(dl+1e-4);
      float g = 0.;
      for(int k=0;k<2;k++){
        vec4 t = texture(uScr, uv*(k==0 ? 1.35 : 2.3) + float(k)*.37);
        vec2 dbl = t.xy*2.-1.;
        float m = length(dbl)+1e-3; dbl /= m;
        float c2 = dbl.x*(dir.x*dir.x-dir.y*dir.y) + dbl.y*2.*dir.x*dir.y;
        g += t.z * pow(sat(.5 - .5*c2), 11.) * (k==0 ? 1. : .6);
      }
      float fall = exp(-dl*dl*34.) + .16*exp(-dl*dl*5.);
      c += lampc*uLampOn*defect*g*fall*3.0;
    }
    if(filmed > 0.) { c *= 1.04; c = mix(c, c*.6 + vec3(.16,.22,.26)*(uDim+.15), wetFilm*.42); c += ridge*vec3(.75,.85,.9)*(uDim*.8+.1); c = mix(c, vec3(.75,.86,.92)*(uDim*.8+.15), filmLine*.75); }
    if(wcov > 0.){
      float spec = pow(sat(dot(reflect(-V,N), normalize(vec3(-.25,.85,.45)))), 60.);
      c += wcov*(vec3(1.)*spec*1.6*(uDim*.8+.2) - paint*.12);
      c *= 1. - wcov*.22*smoothstep(.4,1.,length(wn.xy));
    }

    if(uSplit > .5 && mat==0 && vA.x > .95 && abs(vP.z) < .020){ float tp=.9+.1*noise(uv*vec2(40.,200.)); c = vec3(.86,.60,.03)*tp*(amb*.8) + refl*F*.12; }
    // trims, lamps, gaps
    if(s.lamp > .5 && s.lamp < 1.5){
      float az = abs(vP.z); float t = (az-.44)/.40;
      float mid = .544 + .09*t;
      float drl = smoothstep(.006,.002,abs(vP.y - (.556+.118*t-.012)));
      vec2 pj = vec2(mod((az-.47)*9.2,1.)-.5, (vP.y-mid+.004)*9.2*1.1);
      float lens = smoothstep(.22,.19,length(pj)) * step(.5,az)*step(az,.80);
      float ring = smoothstep(.03,.0,abs(length(pj)-.21))*step(.5,az)*step(az,.80);
      c = vec3(.02,.024,.025) + room(vP, R, .0)*(F+.04)*1.1 + vec3(.9,1.,.97)*drl*1.7 + vec3(.2,.23,.23)*ring + lens*room(vP,reflect(-V,normalize(N+vec3(0.,pj.y,pj.x)*1.6)),.0)*.35;
      c += lampc*uLampOn*core*.5;
    } else if(s.lamp > 1.5){
      float seg = smoothstep(.46,.40,abs(fract(abs(vP.z)*16.)-.5));
      c = vec3(.16,.005,.008)*(.5+seg*1.1) + room(vP,R,0.)*F;
    } else if(s.trim > 1.5 && mat==0){
      vec2 m = vec2(vL.z, vL.y)*64.; const vec2 sx = vec2(1.,1.7320508);
      vec4 hc = floor(vec4(m, m - vec2(.5,1.))/sx.xyxy) + .5; vec4 hh = vec4(m - hc.xy*sx, m - (hc.zw+.5)*sx);
      vec2 hq = abs(dot(hh.xy,hh.xy) < dot(hh.zw,hh.zw) ? hh.xy : hh.zw); float hd = .5 - max(dot(hq, sx*.5), hq.x);
      float mesh = smoothstep(.13,.05,hd); mesh = mix(mesh,.35,smoothstep(.12,.5,fwidth(m.x)));
      c = mix(vec3(.002), vec3(.012)+room(vP,R,.3)*.10, mesh);
    } else if(s.trim > .9){
      c = vec3(.009,.011,.011)*(.6+amb) + room(vP,R,.35)*(.02+F*.35);
      if(s.trim > 1.1 && mat==1) c = vec3(.02)+room(vP,R,.12)*.55;
      c += lampc*uLampOn*core*.2;
    } else if(s.trim > .3) { c *= .55; }
    if(mat==0) c *= mix(.42, 1., smoothstep(.15,.5,vP.y)); // floor occlusion on the lower body
    c = mix(c, vec3(.002,.003,.003), s.gap*.93);

    // panel marking from the quote tool
    float mk = uMark[min(id,19)];
    if(mk > 0.001 && (painted || s.lamp > .5)){
      vec3 mc = uMarkCol[min(id,19)];
      c = mix(c, mc*(.30+.45*amb) + refl*F*1.1, (uExplode > .5 ? .20 : .86)*smoothstep(0.,.3,mk));
      c = mix(c, vec3(.002), s.gap*.9);
    }
    if(abs(uHover - s.id) < .5 && s.id > .5){ c += vec3(.05,.07,.10) + c*.5; }
    if(uMirrorF < 0.) c = mix(c, uWall*.40, min(.5, sat(vP.y*.42)));
    o = vec4(tone(c),1.);
    return;
  }
  if(uPass > 1.5){ if(mat==12){ o = vec4(15./255.,0.,0.,1.); return; } if(mat==13){ o = vec4((vP.z<0.?5.:6.)/255.,0.,0.,1.); return; } o = vec4(0.,0.,0.,1.); return; }
  if(uPass > .5) discard;
  if(uMirrorF < 0. && (mat==12||mat==4||mat==10||mat==13||mat==3 && abs(vP.z) < .6)) discard;
  if(back) N = -N;
  float ndv = sat(dot(N,V));
  vec3 R = reflect(-V,N);
  float rb = min(.6, length(fwidth(R))*1.6);
  float F = .04 + .96*pow(1.-ndv,5.);
  vec3 amb = uWall*(.25+.5*(N.y*.5+.5)) + vec3(.5)*uDim*sat(N.y);
  vec3 c;
  vec3 best; vec2 lr = lampRay(vP,R,best);
  float core = smoothstep(.1,.04,lr.x)*uLampOn;
  vec3 L = uLamp - vP; float Ld = length(L); float lamp = uLampOn*sat(dot(N,L/Ld))/(.4+Ld*Ld);
  if(mat==2){ c = vec3(.022)*(amb*1.4+lamp) + room(vP,R,.8)*F*.22;
    }
  else if(mat==3){ float face = smoothstep(.55,.9,abs(N.z)); vec3 m = mix(vec3(.10,.105,.11), vec3(.40,.41,.42), face); c = m*room(vP,R,.22+rb)*1.1 + m*amb*.22 + m*lamp*.6 + core*.4*face; }
  else if(mat==4){ c = vec3(.016,.018,.018)*(amb*1.4+lamp) + room(vP,R,.5)*F*.28 + core*F; }
  else if(mat==5){ float rg = .85+.15*sin(length(vP.xy)*900.); c = vec3(.30)*rg*(amb*.6+room(vP,R,.5)*.6+lamp);
    float w = fract(atan(vN.y,vN.x)*3.); }
  else if(mat==6){ c = vec3(.055,.058,.062)*(amb*1.1+lamp) + room(vP,R,.16)*(F+.05); }
  else if(mat==7){ float p = .82+.18*noise(vP.xz*160.); c = vec3(.98,.66,.03)*p*(amb*1.0+lamp*1.2); }
  else if(mat==9){ c = vec3(1.,.97,.9)*(uLampOn*6. + .25); }
  else if(mat==10){ c = vec3(.105,.048,.022)*(amb*.6+lamp) + room(vP,R,.6)*F*.3; }
  else if(mat==12){ c = uPaint*(amb*1.2+room(vP,R,.6)*.8) + room(vP,R,.06+rb)*F*1.1 + lamp*uPaint + core*F*3.; 
    float mk = uMark[15]; c = mix(c, uMarkCol[15]*(.42+.5*amb)+room(vP,R,.05)*F, .8*mk); if(abs(uHover-15.)<.5) c += vec3(.12,.07,.015); }
  else if(mat==13){ c = uPaint*(amb*1.4+.1) + room(vP,R,.05)*(F+.06); }
  else if(mat==16){ c = uPaint*(amb*.22 + room(vP,N,.8)*.25) + room(vP,R,.3)*F*.3 + lamp*uPaint*.5; }
  else if(mat==17){ c = vec3(.010)*(amb+.2); }
  else if(mat==18){ c = vec3(.30,.31,.32)*(amb*.9+lamp) + room(vP,R,.25)*F*.8; }
  else if(mat==25){ if(hash(gl_FragCoord.xy) > smoothstep(3.5,3.7,abs(uEye.x-vP.x))) discard; /* an arch dissolves while it passes the camera */  c = vec3(.96,1.,1.)*(1.2+2.4*uDim); }
  else if(mat>=20){
    vec3 b = mat==20 ? vec3(.80,.82,.82) : mat==21 ? vec3(.90,.62,.02) : mat==22 ? vec3(.56,.38,.20) : mat==23 ? vec3(.50,.70,.78) : vec3(.32,.34,.35);
    c = b*(amb*.95 + lamp*.5) + room(vP,R,.35)*F*(mat==23 ? 1.2 : .5);
  }
  else if(mat==14){ c = vec3(.10,.30,.30)*(amb+lamp) + room(vP,R,.3)*F*.6; }
  else if(mat==15){ c = vec3(.62,.63,.60)*(amb+lamp) + room(vP,R,.3)*F; }
  else c = vec3(.5);
  if(uMirrorF < 0.) c = mix(c, uWall*.40, min(.5, sat(vP.y*.42)));
  o = vec4(tone(c),1.);
}`;

const BLOCK_FS = COMMON + `
in vec3 vP, vN, vL; flat in float vMat; in vec2 vA; out vec4 o; uniform sampler2D uSide, uMask, uScr;
void main(){
  vec3 N = normalize(vN), V = normalize(uEye-vP); vec3 R; vec3 c;
  if(N.y > .5){
    float pol = texture(uMask, vA).r; float df = 1.-pol;
    // the one scratch past the safe depth
    float sx = vA.x - .74 - .035*sin(vA.y*5.); float deep = smoothstep(.006,.0025,abs(sx)); N = normalize(N + vec3(sign(sx)*deep*.8,0.,0.));
    R = reflect(-V,N); float ndv = clamp(dot(N,V),0.,1.); float F = .085+.915*pow(1.-ndv,5.);
    vec3 paint = vec3(.006,.026,.125);
    float fk = hash(floor(vP.xz*900.)); float sp = step(.93,fk)*pow(clamp(dot(normalize(N+(vec3(hash(floor(vP.xz*900.)+3.),0.,hash(floor(vP.xz*900.)+5.))-.5)*.5),normalize(V+vec3(.2,1.,.1))),0.,1.),40.);
    c = paint*(uWall*.5 + room(vP,normalize(mix(R,N,.3)),.42)*1.3) + paint*sp*14.;
    vec3 rf = room(vP,R,.006+df*.30);
    c += rf*F*1.2;
    float g = 0.; for(int k=0;k<2;k++){ vec4 t = texture(uScr, vP.xz*(k==0?1.1:2.1)+float(k)*.37); g += t.z*(k==0?1.:.6); }
    c += vec3(.75,.85,1.)*g*df*(.10+.55*dot(rf,vec3(.33))*.25);
    c = mix(c, vec3(.004), deep*.75) + vec3(.5,.6,.8)*smoothstep(.010,.006,abs(sx-.010))*.16;
  } else {
    R = reflect(-V,N); float F=.05+.95*pow(1.-clamp(dot(N,V),0.,1.),5.);
    vec3 t = texture(uSide, vec2(vA.x,1.-vA.y)).rgb; t = pow(t,vec3(2.2));
    c = t*(uWall*(N.z > .5 ? 1.02 : .62)) + room(vP,R,.25)*F*.5;
    c *= .72+.28*smoothstep(0.,.3,vA.y);
  }
  o = vec4(tone(c),1.);
}`;
const WEB_FS = COMMON + `
in vec3 vP, vN, vL; flat in float vMat; in vec2 vA; out vec4 o; uniform sampler2D uPat; uniform float uFeed;
void main(){
  vec3 N = normalize(vN), V = normalize(uEye-vP); if(dot(N,V)<0.) N=-N;
  float v = vA.y; // 0 at the bed, 1 at the end of the sheet
  float row = uFeed - v; // pattern row at this point of the web
  vec4 t = row > 0. && row < 1. ? texture(uPat, vec2(vA.x, 1.-row)) : vec4(0.);
  if(v < .0) t = vec4(0.);
  vec3 liner = vec3(.60,.76,.83);
  vec3 c = mix(liner, vec3(.93,.96,.97), t.r*.9) ; c = mix(c, vec3(.02,.03,.10), t.g);
  vec3 R = reflect(-V,N); float ndv=sat(dot(N,V)); float F=.05+.95*pow(1.-ndv,5.);
  c = c*(uWall*(.35+.65*(N.y*.5+.5)) + .25*uDim*sat(N.y)) + room(vP,R,.05)*F*(.35+t.r);
  float gr = smoothstep(.02,.0,abs(fract(vA.x*11.)-.5)/11.)*.06; c *= 1.-gr;
  o = vec4(tone(c),1.);
}`;
const FULL_VS = `#version 300 es
layout(location=0) in vec2 aPos; out vec2 vQ; void main(){ vQ=aPos; gl_Position=vec4(aPos,.9999,1.); }`;
const BG_FS = COMMON + `
in vec2 vQ; uniform mat4 uInv; out vec4 o; uniform float uFloorPass, uDoor, uNoCar;
void main(){
  vec4 a = uInv*vec4(vQ,-1.,1.), b = uInv*vec4(vQ,1.,1.);
  vec3 ro = a.xyz/a.w, rd = normalize(b.xyz/b.w - ro);
  float mz = uEye.z < 0. ? -1. : 1.; ro.z *= mz; rd.z *= mz; // the bay turns round with the camera
  vec3 c; float al = 1.;
  float tf = ro.y/max(-rd.y,1e-4); vec3 fp = ro + rd*tf; bool onFloor = rd.y < 0. && abs(fp.x) < 14. && fp.z > -4.4 && fp.z < 14.;
  if(!onFloor){
    vec3 wl = vec3(rd.x > 0. ? 14. : -14., 3.1, rd.z > 0. ? 14. : -4.4);
    vec3 tt = (wl - ro)/rd; float t = min(tt.x > 0. ? tt.x : 99., tt.z > 0. ? tt.z : 99.);
    bool zw = tt.z > 0. && tt.z <= tt.x;
    vec3 p = ro + rd*t;
    if(p.y > 3.1){
      t = (3.1-ro.y)/rd.y; p = ro + rd*t;
      float b = 0., g = 0.;
      for(int i=-1;i<=1;i++){ float d = abs(p.z - float(i)*1.75); b += bar(d,.20,.015); g += exp(-max(d-.2,0.)*4.); }
      float fade = step(abs(fract((p.x+uBayX)/3.2)-.5)*3.2,1.52)*(1.-smoothstep(9.,9.2,abs(p.x)));
      c = uWall*.56 + vec3(.97,1.,1.)*(b*fade*2.2 + g*.10)*uDim;
      c *= 1. - .10*smoothstep(.02,.0,abs(fract(p.x*.5)-.5)*2.);
    } else {
      float along = zw ? p.x : p.z;
      vec3 w = uWall*mix(.74,.95,smoothstep(0.,3.,p.y));
      bool bk = zw && rd.z < 0.;
      float wx = p.x + uBayX; float dx = mod(wx + 20., 40.) - 20. - .2;
      float isDoor = bk ? step(abs(dx),1.6)*step(p.y,2.55) : 0.;
      float sl = fract(p.y*8.); float prof = .80 + .22*sin(sl*3.14159) - .22*smoothstep(.07,.0,sl) - .10*smoothstep(.93,1.,sl);
      prof = mix(prof, .93, smoothstep(.15,.6,fwidth(p.y*8.)));
      w *= mix(1., prof, isDoor);
      w *= 1. - .62*isDoor*step(p.y,.09) ; w *= 1. - .45*isDoor*smoothstep(.10,.07,abs(abs(dx)-1.5));
      w *= 1. - .7*isDoor*step(abs(abs(dx-0.)-.0),.12)*step(abs(p.y-.62),.018);
      if(bk) w *= 1. - .25*smoothstep(.03,.0,abs(abs(dx)-1.62))*step(p.y,2.58);
      // painted dado with a yellow line
      w *= mix(vec3(1.), vec3(.50,.55,.63), (1.-isDoor)*step(p.y,1.06)); w = mix(w, vec3(.86,.62,.04)*(.25+.75*uDim), (1.-isDoor)*smoothstep(.030,.024,abs(p.y-1.08)));
      w *= mix(1.,.80,step(p.y,.12));
      w *= 1. - .05*smoothstep(.010,.004,abs(fract((along+(zw?uBayX:0.))*.4+.1)-.5))*(1.-isDoor);
      if(bk && isDoor < .5){
        float fade = step(abs(fract(wx/3.2)-.5)*3.2,1.4);
        float d1 = abs(p.y-2.25), d2 = 9.;
        w += vec3(.97,1.,1.)*uDim*(fade*bar(d1,.16,.012)*1.1 + .18*exp(-max(d1-.16,0.)*5.) + bar(d2,.026,.010)*1.0 + .10*exp(-d2*9.));
      }
      c = w + vec3(1.)*.10*uDim*exp(-pow((p.y-3.1)/.7,2.));
      if(isDoor > .5 && p.y < 2.55*uDoor && uDoor > 0.){ // daylight and the lane outside
        // the lane outside, over-exposed and out of focus from in here
        vec2 bq = vec2(p.x*4.4, p.y*13.); bq.x += .5*mod(floor(bq.y),2.); vec2 bf = fract(bq); float bh = hash(floor(bq));
        vec3 brick = mix(vec3(.33,.17,.13), vec3(.22,.12,.10), bh); float mort = max(smoothstep(.92,1.,bf.x), smoothstep(.82,1.,bf.y)); brick = mix(brick, vec3(.36,.33,.30), mort*.6);
        vec3 sky = mix(vec3(.93,.96,1.), vec3(.66,.80,.95), smoothstep(1.7,2.6,p.y));
        float roof = 1.62 + .22*step(.35,p.x) + .10*step(1.1,p.x);
        vec3 outc = mix(brick, sky, smoothstep(roof-.02,roof+.02,p.y));
        outc = mix(outc, vec3(.16,.19,.21)*(.8+.3*sin(p.y*70.)), smoothstep(.60,.57,abs(p.x+.75))*smoothstep(1.32,1.29,p.y));
        float win = smoothstep(.20,.18,abs(p.x-.95))*smoothstep(.28,.26,abs(p.y-1.05)); outc = mix(outc, vec3(.50,.60,.68), win);
        outc = mix(outc, vec3(.30,.31,.32), smoothstep(.40,.34,p.y));
        outc = mix(outc, vec3(.93,.96,1.), .42);
        c = outc*(.55+.6*uDim);
      }
      if(bk && isDoor > .5 && uDoor > .02) c *= 1. - .6*smoothstep(.05,.0,abs(p.y-2.55*uDoor-.03));
    }
    if(uFloorPass > .5) discard;
  } else {
    float t = -ro.y/rd.y; vec3 p = ro + rd*t;
    vec2 e = abs(p.xz) - vec2(1.98,.62);
    float d = length(max(e,0.)) + min(max(e.x,e.y),0.);
    float sh = smoothstep(-.28, .75, d);
    vec3 R = vec3(rd.x,-rd.y,rd.z);
    float F = .05 + .6*pow(1.-abs(rd.y),4.);
    vec3 base = uWall*.52;
    // expansion joints and one drain
    base = mix(base, vec3(.80,.58,.04)*(.2+.6*uDim), smoothstep(.05,.044,abs(abs(p.z)-2.45)));
    base *= .965+.07*noise(p.xz*24.)*noise(p.xz*3.);
    for(int i=0;i<4;i++){ vec2 wp = vec2(i<2?1.38:-1.36, i%2==0?.77:-.77); sh = min(sh, mix(.0,1.,smoothstep(.55,1.5,length((p.xz-wp)/vec2(.30,.20))))); }
    if(uNoCar > .5) sh = 1.;
    base *= 1. - .12*smoothstep(.010,.003,abs(fract((p.x+uBayX)/3.2)-.5)*3.2);
    c = base*mix(.03,1.,sh) + room(p,R,.06)*F*.55*mix(.12,1.,sh);
    if(uDoor > 0.){ float dl = smoothstep(2.2,.2,abs(p.x-.2))*smoothstep(1.5,-4.4,p.z); c += vec3(.9,.95,1.)*dl*.35*uDoor*mix(.2,1.,sh); }
    vec3 L = uLamp - p; float Ld = dot(L,L);
    c += base*uLampOn*vec3(1.,.97,.9)*1.2*sat(L.y/sqrt(Ld))/(.5+Ld)*mix(.25,1.,sh);
    al = uFloorPass < .5 ? 1. : 1. - .78*smoothstep(1.,.0,abs(rd.y))*(1.-smoothstep(1.0,2.6,d))*(1.-uNoCar)*smoothstep(-.25,.05,d);
  }
  o = vec4(tone(c)*al, al);
}`;
const GLOW_FS = COMMON + `
in vec2 vQ; uniform mat4 uInv; out vec4 o;
void main(){
  vec4 a = uInv*vec4(vQ,-1.,1.), b = uInv*vec4(vQ,1.,1.);
  vec3 ro = a.xyz/a.w, rd = normalize(b.xyz/b.w - ro), best;
  vec2 l = lampRay(ro, rd, best);
  float d = l.x;
  float g = .55*exp(-d*38.) + .16*exp(-d*9.);
  o = vec4(vec3(1.,.96,.88)*g*uLampOn, 0.);
}`;
const LINE_VS = `#version 300 es
layout(location=0) in vec4 aPos; uniform mat4 uVP; uniform float uTime, uRain; out float vK;
void main(){
  float sp = 5. + aPos.w*2.;
  float y = 3. - mod(aPos.y*3. + uTime*sp, 3.);
  float tail = fract(float(gl_VertexID)*.5) > .25 ? .16 : 0.;
  vK = (tail > 0. ? 0. : .55)*step(aPos.w, uRain);
  gl_Position = uVP*vec4(aPos.x + tail*.1, y + tail, aPos.z, 1.);
}`;
const LINE_FS = `#version 300 es
precision highp float; in float vK; out vec4 o; void main(){ o = vec4(vec3(.93,1.,.98)*vK*.6, vK*.6); }`;
const SHEET_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aEdge; uniform mat4 uVP; out vec3 vP, vN; out float vE; void main(){ vP=aPos; vN=aNor; vE=aEdge; gl_Position=uVP*vec4(aPos,1.); }`;
const SHEET_FS = COMMON + `
in vec3 vP, vN; in float vE; out vec4 o;
void main(){ vec3 N=normalize(vN), V=normalize(uEye-vP); if(dot(N,V)<0.) N=-N; float ndv=dot(N,V);
  float F=.05+.95*pow(1.-ndv,4.); vec3 R=reflect(-V,N); vec3 c=room(vP,R,.12)*F*.9;
  float e = 1.-smoothstep(.006,.020,vE);
  float a=.22+.55*F; vec3 tint=vec3(.55,.78,.88)*uWall;
  o=vec4(tone(c+tint*.22)*a + vec3(.95,.99,1.)*e*.8*uDim, min(1.,a+e*.8)); }`;

/* --- tiny matrix helpers, column major --- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; };
const ident = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((k) => k / l); };
function invert(m) {
  const a = Array.from({ length: 4 }, (_, r) => [m[r], m[r + 4], m[r + 8], m[r + 12], r === 0 ? 1 : 0, r === 1 ? 1 : 0, r === 2 ? 1 : 0, r === 3 ? 1 : 0]);
  for (let i = 0; i < 4; i++) {
    let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]];
    const d = a[i][i]; for (let k = 0; k < 8; k++) a[i][k] /= d;
    for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; for (let k = 0; k < 8; k++) a[r][k] -= f * a[i][k]; }
  }
  const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][c + 4]; return o;
}

/* The cut face of the block, every layer to one scale */
function layerCanvas() {
  const c = document.createElement('canvas'); c.width = 1400; c.height = 700;
  const g = c.getContext('2d'); let y = 0;
  for (const [name, t, a, b, ink] of [['Clear coat, 47 microns', 47, '#eef5ff', '#c3d7f1', '#101c4a'], ['Base coat, 15', 15, '#1c3a9a', '#1a3590', '#fff'], ['Primer, 32', 32, '#cfd2d6', '#bfc3c9', '#101c4a'], ['Electrocoat, 23', 23, '#4d5874', '#465069', '#fff'], ['Steel', 26, '#aeb8c1', '#9aa5b0', '#101c4a']]) {
    const h = 700 * t / 143, l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, y, 1400, h + 1);
    if (t === 15) for (let k = 0; k < 260; k++) { g.fillStyle = k % 2 ? '#8aa6f7' : '#c8d6ff'; g.fillRect(430 + (k * 379 % 970), y + 5 + (k * 127 % (h - 12)), 10 + k % 17, 3); }
    if (t === 26) { g.strokeStyle = 'rgba(255,255,255,.25)'; for (let k = -20; k < 60; k++) { g.beginPath(); g.moveTo(k * 30, y + h); g.lineTo(k * 30 + h, y); g.stroke(); } }
    g.fillStyle = ink; g.font = '600 58px Saira, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText(name, 36, y + h / 2 + 4); y += h;
  }
  g.fillStyle = '#20242c'; g.beginPath(); g.moveTo(.74 * 1400 - 13, 0); g.lineTo(.74 * 1400, 700 * 27 / 143); g.lineTo(.74 * 1400 + 13, 0); g.fill();
  return c;
}

/* Film pieces as cut lines: red is film, green is the cut */
function filmPattern() {
  const c = document.createElement('canvas'); c.width = 1400; c.height = 1400;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1400, 1400);
  const put = (d, x, y, sc, label, lx, ly) => { g.save(); g.translate(x, y); g.scale(sc, sc); const p = new Path2D(d); g.fillStyle = '#f00'; g.fill(p); g.lineWidth = 6 / sc; g.strokeStyle = '#ff0'; g.stroke(p); g.restore(); if (label) { g.fillStyle = '#ff0'; g.font = '600 58px "Saira Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.fillText(label, lx, ly); } };
  put('M6 112C14 46 76 10 168 4L232 2C246 30 240 60 222 74C176 70 150 82 140 112C136 126 130 138 112 144L34 150C14 150 4 136 6 112Z', 60, 50, 2.3, 'Fender', 250, 250);
  put('M6 112C14 46 76 10 168 4L232 2C246 30 240 60 222 74C176 70 150 82 140 112C136 126 130 138 112 144L34 150C14 150 4 136 6 112Z', 760, 50, 2.3, 'Fender', 950, 250);
  put('M20 60C120 0 330 -20 600 -20C870 -20 1080 0 1180 60C1210 120 1190 190 1130 220C1040 190 940 190 880 250C760 270 440 270 320 250C260 190 160 190 70 220C10 190 -10 120 20 60Z', 100, 480, 1, 'Front bumper', 700, 600);
  put('M60 40C240 -20 960 -20 1140 40C1200 180 1180 380 1060 500C880 560 320 560 140 500C20 380 0 180 60 40Z', 100, 820, 1, 'Hood', 700, 1110);
  return c;
}

function scratchCanvas(size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = 'rgb(128,128,0)'; g.fillRect(0, 0, size, size);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // long hairlines with shallow curvature: wash marks, not stubble
  for (let i = 0; i < 2400; i++) {
    const x = rnd() * size, y = rnd() * size, R = size * (.05 + rnd() * rnd() * .42), a0 = rnd() * 6.283, span = Math.min(1.5, size * (.04 + rnd() * .16) / R);
    const st = 40 + rnd() * rnd() * 215, n = Math.max(6, Math.round(span * 9));
    g.lineWidth = .55 + rnd() * .55;
    const mx = x + R * Math.cos(a0 + span / 2), my = y + R * Math.sin(a0 + span / 2), reach = R * span / 2 + 4;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      if (mx + ox + reach < 0 || mx + ox - reach > size || my + oy + reach < 0 || my + oy - reach > size) continue;
      for (let k = 0; k < n; k++) {
        const a = a0 + span * k / n, t2 = 2 * (a + Math.PI / 2 + span / n / 2);
        g.strokeStyle = `rgb(${Math.round(127.5 + 127.5 * Math.cos(t2))},${Math.round(127.5 + 127.5 * Math.sin(t2))},${Math.round(st * Math.sin(Math.PI * (k + .5) / n))})`;
        g.beginPath(); g.arc(x + ox, y + oy, R, a, a + span / n + .004); g.stroke();
      }
    }
  }
  return c;
}

/* Everything the page animates lives in a state object like this one. */
export const newState = () => ({
  az: -.6, el: .16, dist: 6.4, fov: 30, tx: 0, ty: .62, tz: 0, sx: 0, sy: 0,
  dim: 1, wall: [.82, .84, .845], paint: [.006, .024, .115], maskX: -9, flake: 1,
  lampX: 0, lampY: 1.0, lampZ: 1.7, lampTilt: 0, lampOn: 0, showLamp: 1,
  defect: 1, polish: new Float32Array(20), mark: new Float32Array(20), markCol: new Float32Array(60), hover: 0,
  filmLay: 2.6, filmSq: 2.6, filmOn: 0, filmLift: 0, wet: 0, roll: 3, rain: 0, rainTime: 0,
  tintF: .55, tintR: .5, tintB: .5, explode: 0, macro: 0, split: 0, padX: .3, padZ: 0, padOn: 1, bayX: 0, door: 0, scene: 'car', feed: 0, carriage: 0,
  polisher: null, squeegee: null, spin: 0, time: 0
});

// how far each chosen panel floats off the car
const LIFT = { 1: [.02, .10, 0], 2: [.045, .015, 0], 3: [.01, .02, -.035], 4: [.01, .02, .035], 5: [0, .01, -.035], 6: [0, .01, .035], 7: [-.01, .02, -.035], 8: [-.01, .02, .035], 9: [0, .09, 0], 10: [-.06, .08, 0], 11: [-.045, .015, 0], 12: [0, -.005, -.03], 13: [0, -.005, .03], 14: [.055, .02, 0] };

// index ranges of the body mesh that can hold each panel, so a lifted panel does not redraw the whole car
const SPAN = (() => {
  const col = (x) => { let u = 0; while (u < BODY_COLS && bodyX(u / BODY_COLS) < x) u++; return u; }, per = BODY_ROWS * 6, half = BODY_COLS * per;
  const R = { 1: [.8, 2.28, 0], 2: [1.65, 2.3, 0], 3: [.5, 2.2, -1], 4: [.5, 2.2, 1], 5: [-.8, .8, -1], 6: [-.8, .8, 1], 7: [-2.3, -.2, -1], 8: [-2.3, -.2, 1], 10: [-2.3, -1.4, 0], 11: [-2.3, -1.6, 0], 12: [-1.1, 1.1, -1], 13: [-1.1, 1.1, 1], 14: [1.65, 2.3, 0] }, out = { 9: [] };
  for (const id in R) { const [a, b, s] = R[id], i = Math.max(0, col(a) - 1), j = Math.min(BODY_COLS, col(b) + 1); out[id] = (s ? [s] : [1, -1]).map((k) => [(j - i) * per, ((k < 0 ? half : 0) + i * per) * 4]); }
  return out;
})();

/* A car that survives a lost GPU context. Null when WebGL is missing. After a loss or a failed start it rebuilds up to 3 times and calls onchange on every loss and recovery. */
export function createCar() {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return null;
  probe.getExtension('WEBGL_lose_context')?.loseContext(); // free it again
  const none = { canvas: document.createElement('canvas'), state: newState(), alive: false, quality: 1, use(s) { this.state = s; }, render() {}, pick: () => '', hit: () => [0, 0], mask() {} };
  let c = build() || none, tries = 0;
  const api = { onchange: null, newState, get canvas() { return c.canvas; }, get state() { return c.state; }, get alive() { return c.alive; }, get quality() { return c.quality; }, set quality(q) { c.quality = q; }, use: (s) => c.use(s), render: () => c.render(), pick: (x, y) => c.pick(x, y), hit: (x, y, h) => c.hit(x, y, h), mask: (m) => c.mask(m) };
  const changed = () => api.onchange && api.onchange(c.alive);
  const watch = () => c.canvas.addEventListener('webglcontextlost', () => { changed(); retry(); });
  function retry() {
    if (tries++ < 3) setTimeout(() => {
      const n = build();
      if (!n) { retry(); return; }
      n.use(c.state); n.quality = c.quality; c = n; watch(); changed();
    }, 1500 * tries);
  }
  if (c.alive) watch(); else retry();
  return api;
}

function build() {
  const canvas = document.createElement('canvas');
  canvas.className = 'car-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const loc = {};
    return { p, u: (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))) };
  }
  let P;
  try { P = { car: program(VS, FS), bg: program(FULL_VS, BG_FS), glow: program(FULL_VS, GLOW_FS), rain: program(LINE_VS, LINE_FS), sheet: program(SHEET_VS, SHEET_FS), web: program(VS, WEB_FS), block: program(VS, BLOCK_FS) }; }
  catch (e) { console.warn('Car renderer off:', e.message); return null; }

  function upload(m) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 1, 24], [3, 2, 28]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW);
    return { vao, n: m.i.length };
  }
  const M = { body: upload(buildBody()), cabin: upload(buildCabin()), wheel: upload(buildWheel()), parts: upload(buildParts()), polisher: upload(buildPolisher()), lamp: upload(buildLamp()), squeegee: upload(buildSqueegee()), bay: upload(buildBay()), lane: upload(buildLaneProps()), plotter: upload(buildPlotter()), carriage: upload(buildCarriage()), web: upload(buildFilmWeb()), bench: upload(buildBench()), block: upload(buildBlockMesh()) };

  const quad = gl.createVertexArray(); gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const RAIN = 1400, rd = new Float32Array(RAIN * 8);
  for (let i = 0; i < RAIN; i++) { const a = [(Math.random() - .5) * 6.5, Math.random(), (Math.random() - .5) * 4.4, Math.random()]; rd.set([...a, ...a], i * 8); }
  const rainVao = gl.createVertexArray(); gl.bindVertexArray(rainVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, rd, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  const SV = 72, SS = 40;
  const sheetData = new Float32Array((SV + 1) * (SS + 1) * 7);
  const sheetVao = gl.createVertexArray(); gl.bindVertexArray(sheetVao);
  const sheetBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sheetBuf); gl.bufferData(gl.ARRAY_BUFFER, sheetData, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
  const sIdx = []; for (let i = 0; i < SS; i++) for (let j = 0; j < SV; j++) { const a = i * (SV + 1) + j, b = a + SV + 1; sIdx.push(a, b, a + 1, b, b + 1, a + 1); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(sIdx), gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scratchCanvas(1536));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));

  function image(cv) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  const blank = document.createElement('canvas'); blank.width = blank.height = 8; { const g = blank.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 8, 8); }
  const sideTex = image(layerCanvas()), maskTex = image(blank);
  function mask(cv) { gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); }
  const pat = gl.createTexture();
  function pattern(cv) {
    gl.bindTexture(gl.TEXTURE_2D, pat); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  pattern(filmPattern());
  /* Everything the page animates lives in this one state object. */
  let S = newState(), quality = 1;

  let alive = true, W = 0, H = 0;
  canvas.addEventListener('webglcontextlost', (e) => { alive = false; canvas.remove(); } /* the page shows its stills instead */);

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return false;
    const dpr = Math.max(1.15, Math.min(window.devicePixelRatio || 1, r.width < 700 ? 2 : 1.5)) * quality;
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; }
    W = w; H = h;
    return true;
  }
  function camera() {
    const ce = Math.cos(S.el), eye = [S.tx + Math.sin(S.az) * ce * S.dist, S.ty + Math.sin(S.el) * S.dist, S.tz + Math.cos(S.az) * ce * S.dist];
    eye[1] = Math.max(.12, eye[1]);
    const f = norm(sub([S.tx, S.ty, S.tz], eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
    const a = W / H, wide = Math.min(2.1, Math.max(1, 1.35 / a)), t = 1 / (Math.tan(S.fov * Math.PI / 360) * wide), n = .05, fr = 80;
    const proj = new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, -S.sx, -S.sy, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0]);
    const vp = mul(proj, view);
    return { eye, vp, inv: invert(vp) };
  }
  const wallNow = () => S.wall.map((k) => k * (.10 + .90 * S.dim));
  function shared(pr, eye) {
    gl.uniform3fv(pr.u('uEye'), eye); gl.uniform1f(pr.u('uDim'), S.dim); gl.uniform1f(pr.u('uTime'), S.time);
    gl.uniform3f(pr.u('uLamp'), S.lampX, S.lampY, S.lampZ);
    const a = S.lampTilt; gl.uniform3f(pr.u('uLampAxis'), Math.sin(a), Math.cos(a), 0);
    gl.uniform1f(pr.u('uLampOn'), S.lampOn); gl.uniform3fv(pr.u('uWall'), wallNow()); gl.uniform1f(pr.u('uBayX'), S.bayX); gl.uniform1f(pr.u('uArch'), S.scene === 'drive' ? 1 : 0);
  }
  // matrix placing a tool with its local +y along n
  function frame(pos, n, spin, along) {
    const y = norm(n); let x = norm(sub(along || [1, 0, 0], y.map((k) => k * dot(along || [1, 0, 0], y))));
    const z0 = cross(x, y), c = Math.cos(spin || 0), s = Math.sin(spin || 0);
    const x2 = x.map((k, i) => k * c + z0[i] * s), z = cross(x2, y);
    return new Float32Array([...x2, 0, ...y, 0, ...z, 0, ...pos, 1]);
  }
  function surface(x, v, side) {
    const e = .004, p = bodyPoint(x, v, side), a = bodyPoint(x + e, v, side), b = bodyPoint(x, v + e, side);
    let n = norm(cross(sub(a, p), sub(b, p))); if (side < 0) n = n.map((k) => -k);
    return { p, n };
  }
  function drawCar(c, mirror, pass) {
    const pr = P.car; gl.useProgram(pr.p);
    gl.uniformMatrix4fv(pr.u('uVP'), false, c.vp);
    shared(pr, [c.eye[0], c.eye[1] * mirror, c.eye[2]]);
    gl.uniform1f(pr.u('uMirror'), mirror); gl.uniform1f(pr.u('uMirrorF'), mirror); gl.uniform1f(pr.u('uLift'), 0); gl.uniform1f(pr.u('uExplode'), mirror > 0 ? S.explode : 0); gl.uniform1f(pr.u('uMacro'), S.macro); gl.uniform1f(pr.u('uSplit'), S.split); gl.uniform1f(pr.u('uPass'), pass);
    gl.uniform3fv(pr.u('uPaint'), S.paint); gl.uniform1f(pr.u('uFlake'), S.flake);
    gl.uniform1fv(pr.u('uPolish'), S.polish); gl.uniform1fv(pr.u('uMark'), S.mark); gl.uniform3fv(pr.u('uMarkCol'), S.markCol);
    gl.uniform1f(pr.u('uHover'), S.hover); gl.uniform1f(pr.u('uDefect'), S.defect);
    gl.uniform1f(pr.u('uFilmLay'), S.filmLay); gl.uniform1f(pr.u('uFilmSq'), S.filmSq); gl.uniform1f(pr.u('uFilmOn'), S.filmOn);
    gl.uniform1f(pr.u('uWet'), S.wet); gl.uniform1f(pr.u('uRoll'), S.roll); gl.uniform1f(pr.u('uMaskX'), S.maskX);
    gl.uniform3f(pr.u('uTint'), S.tintF, S.tintR, S.tintB);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(pr.u('uScr'), 0);
    const draw = (m, mat) => { gl.uniformMatrix4fv(pr.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
    const I = ident();
    if (pass === 1) { if (S.scene !== 'plotter' && S.scene !== 'block') draw(M.cabin, I); return; }
    if (S.scene === 'block') {
      if (pass === 0 && mirror > 0) { draw(M.bay, I); draw(M.bench, I); gl.uniform1f(pr.u('uMacro'), 0); draw(M.polisher, frame([S.padX, 1.002, S.padZ], [0, 1, 0], -.5 + Math.sin(S.time * 40) * .01, [1, 0, -.6])); }
      return;
    }
    if (S.scene === 'plotter') {
      if (pass === 0 && mirror > 0) { draw(M.bay, I); draw(M.plotter, I); const C = ident(); C[12] = S.carriage; draw(M.carriage, C); }
      return;
    }
    draw(M.body, I); draw(M.cabin, I); draw(M.parts, I);
    if (pass === 0 && mirror > 0) { const B = ident(); if (c.eye[2] < 0) B[10] = -1; if (S.scene === 'drive') { B[12] = -S.bayX; draw(M.lane, B); } else draw(M.bay, B); }
    for (const s of [1, -1]) for (const [wx, wy] of WHEELS) {
      const a = S.spin * s + (wx > 0 ? .2 : .5), cs = Math.cos(a), sn = Math.sin(a);
      draw(M.wheel, new Float32Array([cs * s, sn, 0, 0, -sn * s, cs, 0, 0, 0, 0, s, 0, wx, wy, s * wheelZ(wx > 0 ? 0 : 1), 1]));
    }
    if (pass === 2) return;
    if (S.polisher) {
      const q = S.polisher, sf = surface(q.x, q.v, q.side);
      const lift = (q.lift || 0) + .002;
      draw(M.polisher, frame(sf.p.map((k, i) => k + sf.n[i] * lift), sf.n, Math.sin(S.time * 40) * .015 + (q.turn || 0), [-.3, .25, .9 * q.side]));
    }
    if (S.squeegee) {
      const q = S.squeegee, sf = surface(q.x, q.v, q.side);
      draw(M.squeegee, frame(sf.p.map((k, i) => k + sf.n[i] * (q.lift || .002)), norm([sf.n[0] - .45, sf.n[1] + .1, sf.n[2]]), 0).map((k, i) => (i < 12 ? k * 2.1 : k)));
    }
    if (S.showLamp && S.lampOn > .02) {
      const a = S.lampTilt, cs = Math.cos(a), sn = Math.sin(a);
      draw(M.lamp, new Float32Array([cs, -sn, 0, 0, sn, cs, 0, 0, 0, 0, 1, 0, S.lampX, S.lampY, S.lampZ, 1]));
    }
  }
  // the hood piece of film: flat where it is laid, rising and curling where it is still held up
  function drawSheet(c) {
    let k = 0;
    const x0 = .97, x1 = 2.02, lay = S.filmLay;
    for (let i = 0; i <= SS; i++) {
      const u = i / SS;
      for (let j = 0; j <= SV; j++) {
        const t = j / SV * 2 - 1, side = t < 0 ? -1 : 1, v = 1 - Math.abs(t) * .256;
        const az = Math.abs(bodyPoint(1.9, v, 1)[2]), xe = x1 - .48 * az * az, x = x0 + (xe - x0) * u;
        const p = bodyPoint(x, v, side), d = Math.max(0, lay - x), h = S.filmLift * .22 + .006 + .30 * (1 - Math.exp(-d * d * 2.6)) * Math.min(1, d * 2);
        const wv = d > 0 ? .006 * Math.sin(t * 5 + u * 7 + S.time * 1.5) * Math.min(1, d * 3) : 0;
        sheetData[k++] = p[0] - d * .06; sheetData[k++] = p[1] + h + wv; sheetData[k++] = p[2] * (1 - Math.min(.05, d * .06));
        sheetData[k++] = -.9 * Math.min(1, d) + wv * 20; sheetData[k++] = 1; sheetData[k++] = side * .25 * Math.abs(t) + wv * 14;
        sheetData[k++] = Math.min(u, 1 - u, (1 - Math.abs(t))); // distance to the cut edge
      }
    }
    const pr = P.sheet; gl.useProgram(pr.p); shared(pr, c.eye);
    gl.uniformMatrix4fv(pr.u('uVP'), false, c.vp);
    gl.bindVertexArray(sheetVao); gl.bindBuffer(gl.ARRAY_BUFFER, sheetBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sheetData);
    gl.drawElements(gl.TRIANGLES, sIdx.length, gl.UNSIGNED_SHORT, 0);
  }
  function drawLift() {
    const pr = P.car; gl.useProgram(pr.p); gl.uniform1f(pr.u('uPass'), 0); gl.uniform1f(pr.u('uMirrorF'), 1);
    const draw = (m, mat) => { gl.uniformMatrix4fv(pr.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
    for (let id = 1; id < 15; id++) {
      const k = S.mark[id]; if (k < .02) continue;
      const d = LIFT[id], m = ident(); m[12] = d[0] * k; m[13] = d[1] * k; m[14] = d[2] * k;
      gl.uniform1f(pr.u('uLift'), id); gl.uniformMatrix4fv(pr.u('uM'), false, m); gl.bindVertexArray(M.body.vao); for (const [n, at] of SPAN[id]) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at); if (id === 9) draw(M.cabin, m);
    }
    gl.uniform1f(pr.u('uLift'), 0);
  }
  function drawBlock(c) {
    const pr = P.block; gl.useProgram(pr.p); shared(pr, c.eye);
    gl.uniformMatrix4fv(pr.u('uVP'), false, c.vp); gl.uniformMatrix4fv(pr.u('uM'), false, ident()); gl.uniform1f(pr.u('uMirror'), 1);
    [[sideTex, 'uSide'], [maskTex, 'uMask'], [tex, 'uScr']].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(pr.u(n), 2 + i); });
    gl.bindVertexArray(M.block.vao); gl.drawElements(gl.TRIANGLES, M.block.n, gl.UNSIGNED_INT, 0);
  }
  // where the pointer meets a level plane
  function hit(cx, cy, y) {
    const c = camera(), r = canvas.getBoundingClientRect(), q = [(cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2];
    const un = (z) => { const m = c.inv, v = [0, 1, 2, 3].map((k) => m[k] * q[0] + m[k + 4] * q[1] + m[k + 8] * z + m[k + 12]); return v.slice(0, 3).map((k) => k / v[3]); };
    const a = un(-1), b = un(1), t = (y - a[1]) / (b[1] - a[1]);
    return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function drawWeb(c) {
    const pr = P.web; gl.useProgram(pr.p); shared(pr, c.eye);
    gl.uniformMatrix4fv(pr.u('uVP'), false, c.vp); gl.uniformMatrix4fv(pr.u('uM'), false, ident()); gl.uniform1f(pr.u('uMirror'), 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pat); gl.uniform1i(pr.u('uPat'), 1); gl.uniform1f(pr.u('uFeed'), S.feed);
    gl.bindVertexArray(M.web.vao); gl.drawElements(gl.TRIANGLES, M.web.n, gl.UNSIGNED_INT, 0);
  }
  function bg(c, floor) {
    const pr = P.bg; gl.useProgram(pr.p); shared(pr, c.eye);
    gl.uniformMatrix4fv(pr.u('uInv'), false, c.inv); gl.uniform1f(pr.u('uFloorPass'), floor); gl.uniform1f(pr.u('uDoor'), S.door); gl.uniform1f(pr.u('uNoCar'), S.scene === 'plotter' || S.scene === 'block' ? 1 : 0);
    gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function render() {
    if (!alive || !resize()) return;
    const c = camera();
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); bg(c, 0);
    gl.enable(gl.DEPTH_TEST); drawCar(c, -1, 0);
    gl.enable(gl.BLEND); gl.depthMask(false); drawCar(c, -1, 1); gl.disable(gl.DEPTH_TEST); bg(c, 1); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); drawCar(c, 1, 0); if (S.scene === 'plotter') drawWeb(c); if (S.scene === 'block') drawBlock(c);
    gl.enable(gl.BLEND); gl.depthMask(false); drawCar(c, 1, 1);
    if (S.explode) { gl.depthMask(true); drawLift(); gl.depthMask(false); }
    if (S.filmOn > .5 && S.filmLay > .95) drawSheet(c);
    if (S.rain > .01) {
      gl.useProgram(P.rain.p); gl.uniformMatrix4fv(P.rain.u('uVP'), false, c.vp); gl.uniform1f(P.rain.u('uTime'), S.rainTime); gl.uniform1f(P.rain.u('uRain'), S.rain);
      gl.bindVertexArray(rainVao); gl.drawArrays(gl.LINES, 0, RAIN * 2);
    }
    if (S.lampOn > .02 && S.showLamp) {
      const pr = P.glow; gl.useProgram(pr.p); shared(pr, c.eye); gl.uniformMatrix4fv(pr.u('uInv'), false, c.inv);
      gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /* Panel under a client point, or ''. */
  function pick(cx, cy) {
    if (!alive || !resize()) return '';
    const c = camera(), r = canvas.getBoundingClientRect();
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); drawCar(c, 1, 2);
    const px = new Uint8Array(4);
    gl.readPixels(Math.round((cx - r.left) / r.width * W), Math.round((1 - (cy - r.top) / r.height) * H), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    render();
    return PANEL_NAMES[px[0]] || '';
  }
  if (gl.isContextLost()) return null;
  return { canvas, use(s) { S = s; }, get state() { return S; }, render, pick, hit, mask, get alive() { return alive; }, get quality() { return quality; }, set quality(q) { quality = q; } };
}
