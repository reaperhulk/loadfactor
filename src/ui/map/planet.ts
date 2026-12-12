// Loaded only for the globe. One full-screen triangle, one texture, no
// animation loop. The camera and the route overlay share an orthographic view.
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
uniform vec3 viewAngle;
void main() {
  float r2 = dot(disc,disc);
  if (r2 > 1.) discard;
  float z = sqrt(1. - r2);
  float latitude = asin(clamp(disc.y * viewAngle.y + z * viewAngle.z, -1., 1.));
  float longitude = atan(disc.x, z * viewAngle.y - disc.y * viewAngle.z) + viewAngle.x;
  vec2 uv = vec2(.5 + longitude / 6.2831853, .5 - latitude / 3.14159265);
  vec3 base = texture(earth, uv).rgb;
  vec3 normal = vec3(disc, z);
  vec3 sun = normalize(vec3(-.82, .27, .42));
  float incidence = dot(normal, sun);
  float day = smoothstep(-.18, .32, incidence);
  float ocean = smoothstep(.04, .14, base.b - base.r);
  vec3 halfVector = normalize(sun + vec3(0., 0., 1.));
  float glint = ocean * pow(max(0., dot(halfVector, normal)), 42.);
  float air = pow(1. - z, 3.);
  vec3 night = base * vec3(.14, .24, .38) + vec3(.005,.015,.045);
  vec3 lit = base * (.72 + .65 * max(incidence, 0.)) + glint * vec3(.28, .31, .28);
  vec3 sky = vec3(.25,.64,1.) * air * (.28 + .76 * day);
  color = vec4(mix(night, lit, day) + sky, 1.);
}`

export function createPlanet(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext('webgl2', { antialias:false, depth:false, powerPreference:'low-power' })
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < image.naturalWidth) return
  const program = gl.createProgram()
  if (!program) return
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)
    if (!shader) return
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
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  if (gl.getError() !== gl.NO_ERROR) {
    gl.deleteTexture(texture)
    gl.deleteProgram(program)
    return
  }
  return {
    draw(lon: number, lat: number, size: number) {
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = canvas.height = size
        gl.viewport(0, 0, size, size)
      }
      const rad = Math.PI / 180
      gl.uniform3f(angle, lon * rad, Math.cos(lat * rad), Math.sin(lat * rad))
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
    },
  }
}
