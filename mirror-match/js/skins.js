// Dark and ghostly looks for a fighter, painted over each finished picture, so no extra sheets are needed.
// The colours match ghost() and shadow() in Talon Shell Arcade's tools/pack.py.
export const SKINS = [['', 'Original', '#c9322f'], ['dark', 'Dark', '#4a2878'], ['ghost', 'Ghost', '#5aebe1']];
export const SKIN_GLOW = { dark: '#ff3048', ghost: '#b07bff' };

const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(p, 0., 1.); }';
const FRAG = `precision highp float; varying vec2 v; uniform sampler2D s; uniform vec2 size; uniform vec2 foot; uniform float mode, t, z;
float al(vec2 o){ return texture2D(s, v + o / size).a; }
float soft(vec2 o, float r){ float n = al(o) * 2.; for (int i = 0; i < 8; i++) { float a = float(i) * .785398; vec2 d = vec2(cos(a), sin(a)); n += al(o + d * r) + al(o + d * r * .5) * 1.5; } return n / 22.; }
void main(){
  vec4 c = texture2D(s, v); vec3 rgb = c.a > .004 ? c.rgb / c.a : vec3(0.); float a = c.a, lum = (rgb.r + rgb.g + rgb.b) / 3., over = rgb.r - max(rgb.g, rgb.b);
  vec2 q = (v * size - foot) / z; vec3 col; float back; vec3 mist;
  if (mode < 1.5) { // dark
    float red = clamp((over - .098) / .314, 0., 1.);
    col = mix(vec3(.02, .012, .047) + vec3(.227, .173, .361) * clamp(lum - .12, 0., 1.), min(vec3(1.), rgb * vec3(1.25, .8, .9)), red);
    float puff = .5 + .5 * sin(q.x / 7. + t * 1.9 + sin(q.y / 11. - t)); back = soft(vec2(6., 8.), 15.) * (.45 + .5 * puff); mist = vec3(.29, .157, .47);
  } else { // ghost
    float red = clamp(over / .353, 0., 1.), k = clamp(lum * 2.3, 0., 1.);
    col = mix(mix(vec3(.039, .18, .243), vec3(.745, 1., .94), k), mix(vec3(.588, .235, 1.), vec3(1., .843, 1.), k), red);
    float wisp = 26. * sin(q.x / 9. + t * 1.7) + 16. * sin(q.x / 4.1 - t * 2.3), fade = clamp((-q.y - 26. + wisp) / 105., 0., 1.);
    a *= fade * (red > .4 ? 1. : .62 + .34 * k); back = soft(vec2(0.), 18.) * fade * .42; mist = vec3(.353, .922, .882);
  }
  float ba = back * (1. - a); gl_FragColor = vec4(col * a + mist * ba, a + ba);
}`;

let gl = null, view = null, at = null, tex = null;
function setup() {
  view = document.createElement('canvas'); view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; }); view.addEventListener('webglcontextrestored', () => { gl = null; view = null; });
  const g = view.getContext('webgl', { premultipliedAlpha: true, antialias: false }); if (!g) { gl = false; return; }
  const P = g.createProgram(); for (const [k, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(k); g.shaderSource(s, src); g.compileShader(s); g.attachShader(P, s); }
  g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) { console.warn(g.getProgramInfoLog(P)); gl = false; return; }
  g.useProgram(P); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(P, 0, 'p'); g.linkProgram(P); g.useProgram(P); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex); for (const [k, x] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, x);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); at = Object.fromEntries(['size', 'foot', 'mode', 't', 'z'].map((n) => [n, g.getUniformLocation(P, n)])); gl = g;
}

/** Returns a canvas holding `src` in a skin. foot is where the fighter stands in it, z its scale, t the time. */
export function paint(src, skin, foot, z, t) {
  if (gl === null && !view) setup();
  if (!gl) return plain(src, skin);
  const g = gl, w = src.width, h = src.height; if (view.width !== w || view.height !== h) { view.width = w; view.height = h; } g.viewport(0, 0, w, h);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
  g.uniform2f(at.size, w, h); g.uniform2f(at.foot, foot[0], foot[1]); g.uniform1f(at.mode, skin === 'dark' ? 1 : 2); g.uniform1f(at.t, t); g.uniform1f(at.z, z);
  g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3); return view;
}
/** Without WebGL: a flat tint. */
let spare = null;
function plain(src, skin) {
  spare ||= document.createElement('canvas'); spare.width = src.width; spare.height = src.height; const h = spare.getContext('2d');
  h.globalAlpha = skin === 'ghost' ? 0.8 : 1; h.drawImage(src, 0, 0); h.globalAlpha = 1; h.globalCompositeOperation = skin === 'ghost' ? 'color' : 'multiply'; h.fillStyle = skin === 'ghost' ? '#5aebe1' : '#4a3a70'; h.fillRect(0, 0, spare.width, spare.height);
  h.globalCompositeOperation = 'destination-in'; h.drawImage(src, 0, 0); h.globalCompositeOperation = 'source-over'; return spare;
}
