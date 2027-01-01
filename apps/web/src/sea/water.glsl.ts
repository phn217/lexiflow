/** Trời và biển trong một khung hình: một lát cắt dọc, trời ở trên, nước ở dưới. */

export const VERTEX = `#version 300 es
in vec2 at; void main(){ gl_Position = vec4(at, 0., 1.); }`;

export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize; uniform float uScale, uTime, uSea, uDeep, uBand, uSkyHeight, uFloor;
uniform vec3 uSky[4], uWater[4], uLand[3], uGlow, uFoam, uSun;
uniform float uRay, uStars, uMoon, uLamp; uniform vec3 uMoonAt;
uniform vec4 uBoat; uniform vec3 uTorch;
uniform vec2 uLandSize;
uniform sampler2D uNoise, uLandMap;
out vec4 color;

float noise(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3. - 2.*f); return texture(uNoise, (i + f + .5)/256.).r; }
vec4 random(vec2 cell){ return texelFetch(uNoise, ivec2(mod(cell, 256.)), 0); }
float wave(float x){ return uSea + 4.6*sin(x*.0105 + uTime*.8) + 2.6*sin(x*.023 - uTime*1.15 + 1.3) + 1.1*sin(x*.052 + uTime*1.9); }

vec3 skyColor(float h){
  vec3 c = mix(uSky[3], uSky[2], smoothstep(0., .26, h));
  c = mix(c, uSky[1], smoothstep(.16, .6, h));
  return mix(c, uSky[0], smoothstep(.45, 1.05, h));
}

vec3 heaven(vec2 p, float horizon){
  float h = clamp((horizon - p.y)/uSkyHeight, 0., 1.2);
  vec3 c = skyColor(h);
  float d = distance(p, uSun.xy);
  float day = 1. - uMoon;
  // Tia nắng kiểu tranh cổ động, rất nhẹ.
  float a = atan(p.y - uSun.y, p.x - uSun.x);
  float burst = smoothstep(.35, .65, .5 + .5*sin(a*16. + uTime*.03));
  c += uGlow*burst*exp(-d/(uSkyHeight*.9))*.10*day*uRay;
  c = mix(c, uGlow, exp(-d/(uSun.z*3.2))*.62*min(1., uRay*1.6));
  // Mây dải ngang.
  vec2 q = vec2(p.x*.0036 + uTime*.004, p.y*.02);
  float f = noise(q)*.55 + noise(q*2.4 + 9.)*.29 + noise(q*5.3 + 31.)*.16;
  float cloud = smoothstep(.53, .72, f)*smoothstep(.02, .3, h)*(1. - smoothstep(.75, 1.1, h));
  float lit = noise(q + vec2(0., .28))*.55 + noise(q*2.4 + vec2(9., 9.6))*.29;
  c = mix(c, mix(c, uGlow, .55 - .4*lit), cloud*(.55*day + .06));
  // Sao.
  if (uStars > .01) {
    vec2 cell = floor(p/26.); vec4 r = random(cell + 11.);
    float s = distance(p, (cell + .15 + .7*r.xy)*26.);
    float on = step(.62, r.z)*smoothstep(.12, .5, h);
    c += vec3(.86, 1., .95)*on*exp(-s*s/(.35 + r.w*.9))*(.45 + .55*sin(uTime*(1. + r.x*2.) + r.y*40.))*uStars;
  }
  float disc = smoothstep(uSun.z + .8, uSun.z - .8, d);
  c = mix(c, mix(uGlow, vec3(1., .99, .93), .72), disc*day);
  if (uMoon > .01) {
    vec2 m = p - uMoonAt.xy; float r = uMoonAt.z;
    float moon = smoothstep(r + .8, r - .8, length(m));
    float bite = smoothstep(r*.92 + 1.2, r*.92 - 1.2, length(m - vec2(r*.42, -r*.22)));
    float spots = noise(m*.16 + 5.)*.16;
    c += uGlow*exp(-length(m)/(r*3.4))*.2*uMoon;
    c = mix(c, vec3(.97, .98, .88) - spots, moon*(1. - bite)*uMoon);
  }
  return c;
}

/** Núi đá vôi ba lớp: lớp càng xa càng nhạt, chân núi chìm trong sương. */
vec3 islands(vec3 c, vec2 p, float horizon){
  float up = (horizon - p.y)/uLandSize.y;
  if (up < 0. || up > 1.) return c;
  for (int i = 0; i < 3; i++) {
    float slide = float(i)*.11;
    float v = texture(uLandMap, vec2(p.x/uLandSize.x + slide, 1. - up))[i];
    float cover = smoothstep(.14, .4, v), shade = clamp((v - .5)*2., 0., 1.);
    shade = mix(1. - shade, shade, smoothstep(-160., 160., mix(uSun.x, uMoonAt.x, uMoon) - p.x));
    vec3 rock = mix(uLand[i]*.74, mix(uLand[i], uGlow, .26), shade);
    float mist = exp(-up*(9. + float(i)*7.));
    c = mix(c, mix(rock, uSky[3], mist*(.75 - .2*float(i))), cover);
  }
  return c;
}

vec3 above(vec2 p, float top){
  float horizon = uSea - uBand;
  if (p.y < horizon) return islands(heaven(p, horizon), p, horizon);
  // Mặt biển phía xa, nhìn nghiêng.
  float v = (p.y - horizon)/max(top - horizon, 1.);
  float ripple = noise(vec2(p.x*.02/(.12 + v), p.y*.55/(.25 + v) - uTime*.7)) - .5;
  float mirrored = horizon - (p.y - horizon)*1.5 + ripple*16.*v;
  vec3 mirror = islands(skyColor((horizon - mirrored)/uSkyHeight), vec2(p.x + ripple*22.*v, mirrored), horizon);
  vec3 c = mix(mirror, mix(uWater[0], uWater[1], .35), .24 + .5*v);
  c += uFoam*smoothstep(.27, .5, ripple)*(.05 + .10*v);
  float path = exp(-pow((p.x - uSun.x)/(uSun.z*(.9 + 2.2*v)), 2.));
  float glint = smoothstep(.02, .24, ripple + .12*(1. - v));
  c = mix(c, mix(uGlow, vec3(1.), .4), path*glint*.85*min(1., uRay*1.5));
  float moonPath = exp(-pow((p.x - uMoonAt.x)/(uMoonAt.z*(.8 + 2.4*v)), 2.));
  c += vec3(.9, 1., .92)*moonPath*glint*.3*uMoon;
  // Đèn của đoàn thuyền câu ngoài khơi.
  if (uLamp > .05) {
    float cell = floor(p.x/88.); vec4 r = random(vec2(cell, 71.));
    float x = (cell + .2 + .6*r.x)*88.;
    float on = step(.34, r.y)*uLamp*(.35 + .65*r.z);
    float streak = exp(-pow((p.x - x + ripple*9.)/(1.6 + 5.*v), 2.))*(1. - v)*(.55 + .6*glint);
    c += vec3(1., .93, .68)*on*streak*1.05;
  }
  return c;
}

vec3 fleet(vec3 c, vec2 p, float horizon){
  float cell = floor(p.x/88.); vec4 r = random(vec2(cell, 71.));
  vec2 at = vec2((cell + .2 + .6*r.x)*88., horizon - 2.5);
  float on = step(.34, r.y)*uLamp*(.35 + .65*r.z);
  float d = length((p - at)*vec2(.8, 1.));
  return c + vec3(1., .94, .72)*on*(1.2*exp(-d*d/3.4) + .5*exp(-d/9.));
}

/** Lưới nắng đan nhau, kiểu đáy hồ bơi. */
float net(vec2 uv){
  vec2 p = mod(uv*6.28318, 6.28318) - 250., i = p;
  float c = 1.;
  for (int n = 0; n < 4; n++) {
    float t = uTime*.42*(1. - 3.5/float(n + 1));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1./length(vec2(p.x*.005/sin(i.x + t), p.y*.005/cos(i.y + t)));
  }
  return clamp(pow(abs(1.17 - pow(c*.25, 1.4)), 8.), 0., 1.6);
}

vec3 below(vec2 p, float top){
  float d = p.y - top, k = d/uDeep;
  vec3 c = mix(uWater[0], uWater[1], smoothstep(-.03, .13, k));
  c = mix(c, uWater[2], smoothstep(.2, .72, k));
  c = mix(c, uWater[3], smoothstep(.62, 1.35, k));
  float murk = noise(p*vec2(.0032, .0058) + vec2(uTime*.02, -uTime*.012)) - .5;
  c *= 1. + murk*.2;

  // Nắng xuyên nước, toả hình quạt từ phía mặt trời.
  vec2 from = vec2(mix(uSize.x*.5, uSun.x, .55), uSea - uSize.y*.42);
  float a = (p.x - from.x)/(p.y - from.y);
  float shaft = noise(vec2(a*13. + uTime*.035, 3.))*.6 + noise(vec2(a*31. - uTime*.06, 17.))*.4;
  shaft = smoothstep(.46, .9, shaft)*(1. - .55*smoothstep(.1, 1.1, abs(a - (uSun.x - from.x)/uSize.y)));
  c += mix(uGlow, uWater[0], .6)*shaft*exp(-k*2.3)*uRay*.2;

  // Chùm đèn câu dưới bụng thuyền.
  if (uLamp > .01) {
    vec2 lamp = vec2(uBoat.x, uSea - uBoat.y);
    float s = (p.x - lamp.x)/(p.y - lamp.y + uBoat.z);
    float cone = smoothstep(.92, .0, abs(s));
    float beam = .62 + .38*smoothstep(.3, .8, noise(vec2(s*11. + uTime*.09, 5.)));
    float fall = exp(-d/(uDeep*.62));
    vec3 tint = mix(vec3(1., .9, .6), vec3(.36, .92, .74), smoothstep(0., .55, k));
    c += tint*cone*cone*beam*fall*uLamp*uBoat.w*.62;
  }

  // Mạng sáng ngay dưới mặt nước.
  if (d < uDeep*.42) c += uFoam*net(vec2(p.x/300., d/150. + .1))*exp(-d/(uDeep*.075))*(.14 + .22*uRay);

  // Đèn soi theo con trỏ.
  if (uTorch.z > .01) {
    float r = distance(p, uTorch.xy);
    c += vec3(1., .93, .68)*(exp(-r*r/5200.)*.34 + exp(-r/210.)*.13)*uTorch.z;
  }

  // Bụi nước.
  for (int i = 0; i < 2; i++) {
    float size = i == 0 ? 58. : 97.;
    vec2 g = p + vec2(sin(uTime*.12 + float(i))*14., uTime*(5. + 4.*float(i)) );
    vec2 cell = floor(g/size); vec4 r = random(cell + 60.*float(i));
    float s = distance(g, (cell + .1 + .8*r.xy)*size);
    c += uFoam*exp(-s*s/(.5 + 1.7*r.z))*(.05 + .4*exp(-k*2.4))*step(.3, r.w);
  }

  // Đáy cát.
  if (p.y > uFloor - 190.) {
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float hill = uFloor - 96. + fi*38. + (noise(vec2(p.x*(.0036 + .0015*fi) + fi*17., 2.)) - .5)*(120. - fi*30.) + (noise(vec2(p.x*.03, fi*9.)) - .5)*7.;
      float in_ = smoothstep(-.8, .8, p.y - hill);
      vec3 sand = mix(uWater[2], mix(uWater[1], uGlow, .22), .16 + .16*fi);
      float line = smoothstep(.45, .8, noise(vec2(p.x*.012 + fi*8., (p.y - hill)*.16)));
      c = mix(c, sand*(1. + .16*line)*(1. - .35*clamp((p.y - hill)/190., 0., 1.)), in_);
    }
  }
  // Mép nước.
  c += uFoam*(exp(-d/9.)*.26 + exp(-d*d/3.2)*.62);
  return c;
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uSize.y*uScale - gl_FragCoord.y)/uScale;
  float top = wave(p.x);
  vec3 c;
  if (p.y < top) {
    c = above(p, top);
    float horizon = uSea - uBand;
    if (uLamp > .05 && abs(p.y - horizon) < 40.) c = fleet(c, p, horizon);
    // Điểm ảnh sát mép nước pha theo phần nó chạm vào bọt, không thì mép bị răng cưa.
    float gap = top - p.y;
    c = mix(c, uFoam, max(exp(-gap/1.5)*.35, .94*clamp(1. - gap*uScale, 0., 1.)));
  } else c = below(p, top);
  // Hạt giấy mịn, cũng để dải màu không bị gãy bậc.
  c += (random(floor(gl_FragCoord.xy) + floor(uTime*8.)*7.).g - .5)*.022;
  color = vec4(c, 1.);
}`;
