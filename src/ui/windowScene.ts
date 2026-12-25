// What is outside: the globe's own terrain seen from a few kilometres up, under
// a sky lit for the local hour, with a cloud deck and the lights of the cities.
import atmosphereUrl from './map/atmosphere.webp'
import terrainUrl from './map/earth.webp'

export interface Scene { lat: number; lon: number; heading: number; alt: number; along: number; cloud: number; cover: number; bank: number; hour: number; fade: number; season: number; town: number; rain: number; time: number }
export const FOV = 0.62 // half-width of the view at one unit away
export const DROP = 0.13 // how far below level the seat looks, in half-widths

const vertex = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`

const fragment = `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 size, place;         // place: lon, lat in degrees
uniform vec4 pose;                // course (rad), height km, km along, bank (rad)
uniform vec4 sky;                 // sun direction in right/up/ahead of the window, cloud height
uniform vec4 look;                // cloud cover, town, rain, time
uniform float fade;
uniform sampler2D earth, atmosphere;
const float R = 6371.;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
void main() {
  vec2 p = (gl_FragCoord.xy * 2. - size) / size.x;
  float c = cos(pose.w), s = sin(pose.w);
  p = mat2(c, s, -s, c) * p;
  // x is towards the nose, y up, z out of the window.
  vec3 ray = normalize(vec3(p.x * ${FOV}, (p.y - ${DROP}) * ${FOV}, 1.));
  vec3 sun = sky.xyz;
  float h = pose.y, day = smoothstep(-.16, .22, sun.y), dusk = exp(-pow((sun.y + .02) * 6., 2.));
  float dip = sqrt(2. * h / R), up = ray.y + dip;

  float toward = max(0., dot(ray, sun)), high = smoothstep(6., 30., h);
  vec3 zenith = mix(vec3(.012, .02, .055), mix(vec3(.16, .38, .72), vec3(.05, .16, .42), high), day);
  vec3 rim = mix(vec3(.03, .05, .11), vec3(.68, .83, .93), day);
  rim = mix(rim, vec3(1., .52, .26), dusk * (.35 + .65 * pow(toward, 3.)));
  vec3 air = mix(rim, zenith, 1. - exp(-max(up, 0.) * mix(5., 7., high)));
  float stars = step(.9975, hash(floor(p * 260.))) * (1. - day) * (1. - dusk * .7) * smoothstep(.02, .3, up);
  vec3 col = air + stars * .7;
  vec3 glare = mix(vec3(1., .55, .25), vec3(1., .95, .82), smoothstep(0., .4, sun.y));
  col += glare * (smoothstep(.9994, .9998, toward) * 1.6 + pow(toward, 90.) * .35) * smoothstep(-.1, .02, sun.y);

  vec3 light = mix(vec3(.05, .07, .13), vec3(1.02, 1., .95), day) + dusk * vec3(.07, .02, .02);
  float sina = -ray.y, flatEnough = sina * sina - 2. * h / R;
  if (sina > 0. && flatEnough > 0.) {
    float d = 2. * h / (sina + sqrt(flatEnough)); // to the curved ground
    vec2 q = vec2(pose.z + ray.x * d, ray.z * d), at = q + 400.; // along the course, out to the left
    float ch = cos(pose.x), sh = sin(pose.x);
    vec2 en = vec2(sh * q.x - ch * q.y, ch * q.x + sh * q.y);
    vec2 wobble = (vec2(fbm(at * .11), fbm(at * .11 + 31.)) - .5) * 14. * smoothstep(1., 20., d);
    en += wobble;
    vec2 ll = vec2(place.x + en.x / (111.2 * max(.2, cos(radians(place.y)))), place.y + en.y / 111.2);
    vec2 uv = vec2(ll.x / 360. + .5, .5 - ll.y / 180.);
    float lod = log2(max(1., d / 260.));
    vec3 base = textureLod(earth, uv, lod).rgb;
    float sea = smoothstep(.05, .13, base.b - base.r);
    if (look.y > 0.) sea *= smoothstep(9., 26., length(q)); // an airport is on dry land
    vec3 land = mix(base, vec3(.27, .36, .2), look.y * smoothstep(.02, .1, base.b - base.r));
    // Detail at every scale the pixel can still resolve.
    float grain = 0., px = d * d / max(h, .004) * .0022;
    for (int i = 0; i < 4; i++) { float w = pow(6., float(i)) * .05; grain += (noise(at / w) - .5) * (1. - smoothstep(w * .3, w * 1.2, px)); }
    vec2 cell = floor(at * mat2(.94, .34, -.34, .94) / vec2(1.3, .8));
    float field = (hash(cell) - .5) * (1. - smoothstep(.25, .9, px)) * smoothstep(.02, .16, land.g - land.b * .4 - .05) * smoothstep(.1, .5, h);
    land *= 1.12 + grain * .34 + field * .4;
    if (look.z > 1.5) land = mix(land, vec3(.86, .9, .95) * (1. + grain * .12 + field * .16), .82);
    // The grass by the runway, and its edge line.
    float strip = 1. - smoothstep(.055, .06, q.y);
    land = mix(land, vec3(.29, .3, .31) + grain * .05, strip * step(.03, 1. - h) * look.y);
    float paint = step(abs(q.y - .05), .0012) * step(px, .02);
    land = mix(land, vec3(.92), paint * look.y);
    vec3 water = mix(base * vec3(.7, .9, .95), base, .4) + grain * .035;
    vec3 half_ = normalize(sun - ray);
    float glint = pow(max(0., half_.y), 60.) * smoothstep(-.02, .1, sun.y);
    vec3 ground = mix(land, water + glare * glint * .7, sea) * light;
    // Cities: blocks by day, lamps by night, brighter near the airport.
    float lit = texture(atmosphere, vec2(uv.x, uv.y * .5)).r;
    float urban = look.y * exp(-length(q - vec2(0., 5.)) / 7.) * (1. - sea);
    vec2 block = at / .16; float house = hash(floor(block));
    float near = (1. - smoothstep(.04, .3, px));
    ground = mix(ground, mix(ground, vec3(.62, .6, .56) * light * (.55 + .7 * house), .75), clamp(urban * 1.5, 0., .8) * near * (1. - strip));
    vec2 lamp = abs(fract(at / max(.05, px * 5.)) - .5);
    float spark = step(.72, hash(floor(at / max(.05, px * 5.)))) * smoothstep(mix(.07, .34, smoothstep(.002, .02, px)), .02, length(lamp));
    ground += vec3(1., .72, .36) * (1. - day) * (spark * clamp(urban * 2.4 + lit * 1.6, 0., 1.3) + lit * .4 * (1. - look.y) + urban * .12);
    // Runway edge lights.
    vec2 edge_ = vec2(abs(fract(q.x / .018) - .5) * .018, (q.y - .058) * .5);
    ground += vec3(1., .93, .75) * (1. - .8 * day) * look.y * (1. - smoothstep(.0002, .0011 + px * .4, length(edge_))) * (1. - smoothstep(.01, .03, px));
    float haze = 1. - exp(-d / mix(34., 260., smoothstep(.5, 20., h)));
    col = mix(ground, rim * mix(.55, .96, day), haze * .93);
  }
  // The deck, from above or below. Off the horizon it thickens and closes up.
  float gap = sky.w - h, slope = gap > 0. ? ray.y : -ray.y;
  if (slope > .004) {
    float d = abs(gap) / slope;
    vec2 q = vec2(pose.z + ray.x * d, ray.z * d) / (sky.w * 1.5) + vec2(17., 3.) + look.w * .004;
    float puff = fbm(q) + .12 * (1. - exp(-d / (sky.w * 24.)));
    float edge = 1. - look.x * .72, dense = smoothstep(edge, edge + .17, puff);
    float shade = fbm(q + sun.xz * .22) - puff;
    vec3 cloud = mix(vec3(.62, .68, .76), vec3(1.), clamp(.62 - shade * 2.4, 0., 1.));
    if (gap > 0.) cloud *= mix(1., .72, look.x);
    cloud = cloud * mix(vec3(.07, .09, .15), vec3(1.), day) + dusk * vec3(.34, .1, -.02);
    float far = exp(-d / (sky.w * 42.));
    col = mix(col, mix(rim * mix(.6, 1., day), cloud, far), dense * smoothstep(.004, .03, slope) * .95);
  }
  // The city's own skyline, in two rows, thinning out along the runway.
  if (look.y > 0. && h < 2.6) for (float i = 0.; i < 2.; i++) {
    float away = 5.6 - i * .9, along = pose.z + ray.x / ray.z * away, up_ = h + ray.y / ray.z * away;
    float lot = floor(along / .11 + i * .5), middle = exp(-pow((along + (pose.z < 0. ? .9 : -.9)) / 3.2, 2.));
    float tall = (.03 + .34 * pow(hash(vec2(lot, 3. + i)), 3.)) * middle;
    float wall = step(up_, tall) * step(0., up_) * (1. - smoothstep(1.4, 2.6, h));
    vec3 face = mix(rim * mix(.7, .82, day), vec3(.5, .53, .56) * light * (.8 + .4 * hash(vec2(lot, 9.))), .45 + i * .15);
    vec2 pane = vec2(along / .016, up_ / .017);
    float lamp = step(.62, hash(floor(pane) + i * 40.)) * step(.3, fract(pane.x)) * step(.35, fract(pane.y));
    face += vec3(1., .74, .4) * lamp * (1. - day) * .75 - lamp * day * .05;
    col = mix(col, face, wall * .94);
  }
  vec3 mist = mix(vec3(.07, .09, .14), vec3(.86, .89, .92), day) + dusk * vec3(.12, .03, 0.);
  float inside = exp(-pow(gap / (sky.w * .16), 2.)) * smoothstep(.2, .7, look.x + .25);
  col = mix(col, mist, inside * .96);
  if (look.z > 0. && gap > 0.) { // wet, or white, or grey
    col = mix(col, mist * .78, .38);
    vec2 r = p * mat2(.94, .34, -.34, .94);
    float streak = 0.;
    if (look.z > 1.5) for (float i = 0.; i < 3.; i++) { // flakes, near and far
      vec2 g = (r + vec2(sin(look.w * .7 + i * 2.) * .03, 0.)) * (16. + i * 13.) + vec2(i * 5.3, look.w * (4.5 + i)), n = floor(g);
      vec2 o = vec2(hash(n), hash(n + 9.7)) * .7 + .15;
      streak += step(.62, hash(n + 3.1)) * (1. - smoothstep(.04, .13, length(fract(g) - o)));
    } else streak = step(.95, hash(floor(vec2(r.x * 190., r.y * 9. + r.x * 40. + look.w * 16.))));
    col += streak * (look.z > 1.5 ? .55 : .08) * (.3 + .7 * day);
  }
  col = mix(mist, col, fade);
  color = vec4(pow(clamp(col, 0., 1.), vec3(.94)), 1.);
}`

// The sun as the window sees it: x towards the nose, y up, z straight out.
export function sunFrom(scene: Pick<Scene, 'lat' | 'heading' | 'hour' | 'season'>): [number, number, number] {
  const rad = Math.PI / 180, lat = scene.lat * rad, tilt = [-19, 11, 19, -11][scene.season]! * rad, a = (scene.hour - 12) * 15 * rad, c = scene.heading * rad
  const east = -Math.cos(tilt) * Math.sin(a), north = Math.sin(tilt) * Math.cos(lat) - Math.cos(tilt) * Math.sin(lat) * Math.cos(a)
  return [Math.sin(c) * east + Math.cos(c) * north, Math.sin(tilt) * Math.sin(lat) + Math.cos(tilt) * Math.cos(lat) * Math.cos(a), -Math.cos(c) * east + Math.sin(c) * north]
}

export interface WindowScene { draw: (scene: Scene) => void; water: (lat: number, lon: number) => boolean; dispose: () => void }

async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

export async function createWindowScene(canvas: HTMLCanvasElement): Promise<WindowScene | null> {
  const [terrain, mask] = await Promise.all([load(terrainUrl), load(atmosphereUrl)])
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false })
  const program = gl?.createProgram()
  if (!gl || !program || gl.getParameter(gl.MAX_TEXTURE_SIZE) < terrain.naturalWidth) return null
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader); gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null }
  gl.useProgram(program)
  const textures = [terrain, mask].map((image, unit) => {
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    return texture
  })
  const at = (name: string) => gl.getUniformLocation(program, name)
  const u = { size: at('size'), place: at('place'), pose: at('pose'), sky: at('sky'), look: at('look'), fade: at('fade') }
  gl.uniform1i(at('earth'), 0); gl.uniform1i(at('atmosphere'), 1)
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (probe) { probe.canvas.width = probe.canvas.height = 1 }
  return {
    draw(s) {
      if (gl.isContextLost()) return
      gl.viewport(0, 0, canvas.width, canvas.height)
      const sun = sunFrom(s), rad = Math.PI / 180
      gl.uniform2f(u.size, canvas.width, canvas.height)
      gl.uniform2f(u.place, s.lon, s.lat)
      gl.uniform4f(u.pose, s.heading * rad, s.alt, s.along, s.bank * rad)
      gl.uniform4f(u.sky, ...sun, s.cloud)
      gl.uniform4f(u.look, s.cover, s.town, s.rain, s.time)
      gl.uniform1f(u.fade, s.fade)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    water(lat, lon) {
      if (!probe) return false
      probe.drawImage(terrain, (lon / 360 + 0.5) * terrain.naturalWidth, (0.5 - lat / 180) * terrain.naturalHeight, 1, 1, 0, 0, 1, 1)
      const [r, , b] = probe.getImageData(0, 0, 1, 1).data
      return b! - r! > 26
    },
    dispose() { for (const t of textures) gl.deleteTexture(t); gl.deleteProgram(program); gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}
