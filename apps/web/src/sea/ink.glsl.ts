/** Các bước tính của mô phỏng mực loang, mỗi bước là một shader nhỏ. */

export const VERTEX = `#version 300 es
in vec2 at; out vec2 uv; void main(){ uv = at*.5 + .5; gl_Position = vec4(at, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 color; uniform vec2 uTexel;`;

export const SHADERS = {
  splat: `${HEAD} uniform sampler2D uBase; uniform vec2 uPoint; uniform vec3 uValue; uniform float uRadius, uAspect;
    void main(){ vec2 p = (uv - uPoint)*vec2(uAspect, 1.); color = vec4(texture(uBase, uv).xyz + exp(-dot(p, p)/uRadius)*uValue, 1.); }`,
  advect: `${HEAD} uniform sampler2D uVelocity, uSource; uniform float uStep, uFade;
    void main(){ vec2 from = uv - uStep*texture(uVelocity, uv).xy*uTexel; color = texture(uSource, from)/(1. + uFade*uStep); }`,
  curl: `${HEAD} uniform sampler2D uVelocity;
    void main(){ float l = texture(uVelocity, uv - vec2(uTexel.x, 0.)).y, r = texture(uVelocity, uv + vec2(uTexel.x, 0.)).y;
      float b = texture(uVelocity, uv - vec2(0., uTexel.y)).x, t = texture(uVelocity, uv + vec2(0., uTexel.y)).x; color = vec4(.5*(r - l - t + b), 0., 0., 1.); }`,
  swirl: `${HEAD} uniform sampler2D uVelocity, uCurl; uniform float uStep, uAmount;
    void main(){ float l = texture(uCurl, uv - vec2(uTexel.x, 0.)).x, r = texture(uCurl, uv + vec2(uTexel.x, 0.)).x;
      float b = texture(uCurl, uv - vec2(0., uTexel.y)).x, t = texture(uCurl, uv + vec2(0., uTexel.y)).x, c = texture(uCurl, uv).x;
      vec2 f = vec2(abs(t) - abs(b), abs(l) - abs(r)); f = f/(length(f) + .0001)*uAmount*c;
      color = vec4(clamp(texture(uVelocity, uv).xy + f*uStep, -900., 900.), 0., 1.); }`,
  divergence: `${HEAD} uniform sampler2D uVelocity;
    void main(){ float l = texture(uVelocity, uv - vec2(uTexel.x, 0.)).x, r = texture(uVelocity, uv + vec2(uTexel.x, 0.)).x;
      float b = texture(uVelocity, uv - vec2(0., uTexel.y)).y, t = texture(uVelocity, uv + vec2(0., uTexel.y)).y; color = vec4(.5*(r - l + t - b), 0., 0., 1.); }`,
  pressure: `${HEAD} uniform sampler2D uPressure, uDivergence;
    void main(){ float l = texture(uPressure, uv - vec2(uTexel.x, 0.)).x, r = texture(uPressure, uv + vec2(uTexel.x, 0.)).x;
      float b = texture(uPressure, uv - vec2(0., uTexel.y)).x, t = texture(uPressure, uv + vec2(0., uTexel.y)).x;
      color = vec4((l + r + b + t - texture(uDivergence, uv).x)*.25, 0., 0., 1.); }`,
  settle: `${HEAD} uniform sampler2D uPressure, uVelocity;
    void main(){ float l = texture(uPressure, uv - vec2(uTexel.x, 0.)).x, r = texture(uPressure, uv + vec2(uTexel.x, 0.)).x;
      float b = texture(uPressure, uv - vec2(0., uTexel.y)).x, t = texture(uPressure, uv + vec2(0., uTexel.y)).x;
      color = vec4(texture(uVelocity, uv).xy - vec2(r - l, t - b), 0., 1.); }`,
  // Giữ một đám mực che đúng khung đáp án, rìa cuộn nhẹ.
  hold: `${HEAD} uniform sampler2D uBase; uniform vec4 uBox; uniform float uTime, uAmount, uAspect, uOutside, uInside;
    float hash(vec2 p){ uvec2 q = uvec2(ivec2(p) + 4096)*uvec2(1597334673u, 3812015801u); return float(((q.x ^ q.y)*1597334673u) >> 8)/16777215.; }
    float noise(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
    void main(){ vec2 p = uv*vec2(uAspect, 1.); p += .05*vec2(noise(p*9. + uTime*.4), noise(p*9. - uTime*.35 + 40.)); float n = noise(p*7. + uTime*.22) + .5*noise(p*17. - uTime*.31);
      vec2 q = abs(uv - uBox.xy)/uBox.zw; float shape = pow(pow(q.x, 3.) + pow(q.y, 3.), 1./3.);
      float keep = smoothstep(1.1, .8, shape + (n - .75)*.3)*uAmount*(.5 + .62*n);
      color = vec4(max(texture(uBase, uv).x*mix(uOutside, uInside, smoothstep(1.5, 1., shape)), keep), 0., 0., 1.); }`,
  show: `${HEAD} uniform sampler2D uBase; uniform vec3 uInk, uThin, uRim;
    void main(){ float d = texture(uBase, uv).x; vec2 e = uTexel*1.6;
      float x = texture(uBase, uv + vec2(e.x, 0.)).x - texture(uBase, uv - vec2(e.x, 0.)).x, y = texture(uBase, uv + vec2(0., e.y)).x - texture(uBase, uv - vec2(0., e.y)).x;
      float a = 1. - exp(-d*d*5.5 - d*.5); float light = clamp(dot(normalize(vec3(-x, -y, .12)), normalize(vec3(-.45, .75, .4))), 0., 1.);
      vec3 c = mix(uThin, uInk, smoothstep(.3, 1.15, d)) + uRim*pow(light, 4.)*(.1 + .45*smoothstep(1., .55, a)); a *= smoothstep(.012, .05, d); color = vec4(c*a, a); }`,
};
