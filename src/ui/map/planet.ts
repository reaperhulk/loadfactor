// One triangle and two textures, redrawn on camera or daylight changes.
import { sunlight } from './daylight'
import atmosphereUrl from './atmosphere.webp'

const vertex = `#version 300 es
out vec2 disc;
void main() {
  disc = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(disc,0.,1.);
}`

const fragment = `#version 300 es
precision highp float;
in vec2 disc;
out vec4 color;
uniform sampler2D earth;
uniform sampler2D atmosphere;
uniform vec3 viewAngle;
uniform vec3 sun;
void main() {
  float r2 = dot(disc,disc);
  if (r2 > 1.) discard;
  float z = sqrt(1. - r2);
  float latitude = asin(clamp(disc.y * viewAngle.y + z * viewAngle.z, -1., 1.));
  float longitude = atan(disc.x, z * viewAngle.y - disc.y * viewAngle.z) + viewAngle.x;
  vec2 uv = vec2(.5 + longitude / 6.2831853, .5 - latitude / 3.14159265);
  vec3 base = texture(earth, uv).rgb;
  vec3 normal = vec3(disc, z);
  float incidence = dot(normal, sun);
  float day = smoothstep(-.18, .32, incidence);
  float ocean = smoothstep(.04, .14, base.b - base.r);
  vec3 halfVector = (sun + vec3(0., 0., 1.)) * inversesqrt(max(.0001, 2. + 2. * sun.z));
  float glint = ocean * pow(max(0., dot(halfVector, normal)), 42.);
  float air = pow(1. - z, 3.);
  vec3 night = base * vec3(.14, .24, .38) + vec3(.005,.015,.045);
  float glow = texture(atmosphere, vec2(uv.x, uv.y * .5)).r;
  night += vec3(1.2, .69, .24) * glow;
  vec3 lit = base * (.72 + .65 * max(incidence, 0.)) + glint * vec3(.28, .31, .28);
  vec3 sky = vec3(.25,.64,1.) * air * (.28 + .76 * day);
  float clouds = texture(atmosphere, vec2(uv.x, .5 + uv.y * .5)).r;
  vec3 cloudLight = mix(vec3(.10, .17, .26), vec3(.88, .93, 1.), day);
  vec3 surface = mix(night, lit, day);
  color = vec4(mix(surface, cloudLight, .46 * clouds) + sky, 1.);
}`

export function createPlanet(canvas: HTMLCanvasElement, image: HTMLImageElement, repaint: () => void) {
  const gl = canvas.getContext('webgl2', { antialias:false, depth:false, powerPreference:'low-power' })
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < image.naturalWidth) return
  const program = gl.createProgram()
  if (!program) return
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)
    if (!shader) { gl.deleteProgram(program); return }
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return
  }
  gl.useProgram(program)
  const angle = gl.getUniformLocation(program, 'viewAngle')
  const light = gl.getUniformLocation(program, 'sun')
  const texture = gl.createTexture()
  if (!texture) { gl.deleteProgram(program); return }
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  if (gl.getError() !== gl.NO_ERROR) {
    gl.deleteTexture(texture)
    gl.deleteProgram(program)
    return
  }
  // A black texel makes the optional atmospheric layers safe to stream in after
  // first paint. It is independent of the terrain and the simulation.
  const atmosphere = gl.createTexture()
  if (!atmosphere) {
    gl.deleteTexture(texture)
    gl.deleteProgram(program)
    return
  }
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, atmosphere)
  gl.uniform1i(gl.getUniformLocation(program, 'atmosphere'), 1)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1))
  const mask = new Image()
  mask.onload = () => {
    if (gl.isContextLost()) return
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, mask)
    repaint()
  }
  mask.src = atmosphereUrl
  return {
    draw(lon: number, lat: number, size: number, elapsed: number) {
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = canvas.height = size
        gl.viewport(0, 0, size, size)
      }
      const rad = Math.PI / 180
      const direction = sunlight(lon, lat, elapsed)
      gl.uniform3f(light, direction.x, direction.y, direction.z)
      gl.uniform3f(angle, lon * rad, Math.cos(lat * rad), Math.sin(lat * rad))
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      mask.onload = null
      gl.deleteTexture(atmosphere)
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
    },
  }
}
