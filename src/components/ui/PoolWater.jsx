import { useEffect, useRef } from 'react'

const RIPPLES = 6
// Below about 25 frames a second the water is drawn at a lower resolution.
const SLOW_FRAME_MS = 40
const FRAMES_PER_CHECK = 40

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }
`

const FRAGMENT = `
precision highp float;
uniform vec2 uSize;        // css px
uniform float uScale;      // device px per css px
uniform float uTime;
uniform float uSettle;     // 1 while the water is still rough, 0 once calm
uniform float uDepth;      // 0 at the surface, 1 on the bottom
uniform float uSign;
uniform sampler2D uText;
uniform vec4 uCup;         // x, y, radius, visible
uniform vec4 uRip[${RIPPLES}];  // x, y, born, strength

vec2 rand(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}

// Gap between the two nearest drifting points. It is zero along the borders
// between them, which is the shape light makes on a pool floor.
float web(vec2 p, float t) {
  vec2 cell = floor(p), f = fract(p);
  float a = 8., b = 8.;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 d = g + .5 + .40 * sin(t + 6.2831 * rand(cell + g)) - f;
      float q = dot(d, d);
      if (q < a) { b = a; a = q; } else if (q < b) { b = q; }
    }
  }
  return sqrt(b) - sqrt(a);
}

float caustics(vec2 p, float t) {
  p += .24 * vec2(sin(p.y * 1.9 + t * .7), cos(p.x * 1.6 - t * .6));
  float a = 1. - smoothstep(0., .26, web(p, t));
  float b = 1. - smoothstep(0., .38, web(p * 1.7 + 4.7, t * 1.3));
  return a * a * .44 + a * b * .66 + b * b * .13;
}

vec2 slope(vec2 p) {
  float t = uTime;
  vec2 g = vec2(.92, .39) * cos(dot(p, vec2(.92, .39)) * .020 + t * 1.1);
  g += vec2(-.55, .83) * cos(dot(p, vec2(-.55, .83)) * .027 - t * 1.35) * .8;
  g += vec2(.17, -.98) * cos(dot(p, vec2(.17, -.98)) * .041 + t * 1.8) * .45;
  g += vec2(-.80, -.60) * cos(dot(p, vec2(-.80, -.60)) * .068 - t * 2.3) * .24;
  for (int i = 0; i < ${RIPPLES}; i++) {
    vec4 r = uRip[i];
    if (r.w > 0.) {
      float age = t - r.z;
      vec2 d = p - r.xy;
      float dist = length(d) + .001;
      float off = dist - age * 150.;
      g += d / dist * cos(off * .15) * exp(-off * off * .0011) * exp(-age * 1.5) * r.w;
    }
  }
  return g;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale;
  vec2 g = slope(p);
  vec2 floorAt = p + g * (4.2 + 30. * uSettle);

  vec2 cell = floorAt / 56.;
  vec2 edge = abs(fract(cell) - .5);
  float grout = smoothstep(.470, .490, max(edge.x, edge.y));
  float shade = rand(floor(cell)).x;

  vec3 tile = mix(vec3(.60, .845, .955), vec3(.67, .885, .975), shade);
  tile = mix(tile, vec3(.86, .955, .995), grout * .8);

  float ink = 0.;
  if (uSign > .5) ink = texture2D(uText, floorAt / uSize).a;
  vec3 painted = mix(vec3(.045, .115, .165), vec3(.075, .165, .225), shade);
  painted = mix(painted, vec3(.22, .37, .46), grout * .55);
  vec3 col = mix(tile, painted, ink);

  float light = caustics(floorAt / min(124., 70. + uSize.x * .06), uTime * .5);
  col *= mix(.93, 1., clamp(light * 1.6, 0., 1.));
  col += light * mix(vec3(.40, .26, .16), vec3(.10, .16, .20), ink);

  if (uCup.w > 0.) {
    float d = length(floorAt - uCup.xy - uCup.z * vec2(.26, .40)) / uCup.z;
    col *= 1. - .42 * (1. - smoothstep(.70, 1.16, d)) * uCup.w;
  }

  // Water takes red out of the light first, then green, so deeper is bluer.
  col *= exp(-uDepth * vec3(3.3, 1.25, .70));
  col = mix(col, vec3(.010, .125, .210) + light * vec3(.02, .07, .10), uDepth * uDepth * .62);

  vec3 n = normalize(vec3(-g * .15, 1.));
  float glint = pow(max(dot(n, normalize(vec3(-.30, -.42, .92))), 0.), 220.);
  col += glint * .30 * (1. - uDepth);

  gl_FragColor = vec4(col, 1.);
}
`

function build(gl) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

/** Draw the sign's lines exactly where the HTML has them. */
function paintSign(canvas, sign, box, scale) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  for (const line of sign.children) {
    const css = getComputedStyle(line)
    const range = document.createRange()
    range.selectNodeContents(line)
    const at = range.getBoundingClientRect()
    const text = css.textTransform === 'uppercase' ? line.textContent.toUpperCase() : line.textContent
    ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
    ctx.fillText(text, at.left - box.left, at.top - box.top + ctx.measureText(text).fontBoundingBoxAscent)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

/**
 * A tiled pool floor seen through moving water, drawn in one WebGL pass.
 *
 *   signRef   an element whose children are lines of text to paint on the
 *             floor, so the water bends them. The real text stays in the page
 *             for search engines and screen readers.
 *   floatRef  an element to float on the surface. It bobs, and leaves a shadow
 *             and ripples.
 *   depthRef  a ref holding 0 (surface) to 1 (bottom), read on every frame.
 *   still     draw a single calm frame, for people who prefer less motion.
 *
 * Without WebGL the canvas stays empty and the CSS background and the normal
 * text show instead. It stops drawing whenever it is off screen, and draws at a
 * lower resolution on a device that cannot keep up.
 */
export default function PoolWater({ signRef, floatRef, depthRef, still = false }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas.parentElement
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' })
    const program = gl && build(gl)
    if (!program) return undefined

    const at = (name) => gl.getUniformLocation(program, name)
    const u = {
      size: at('uSize'), scale: at('uScale'), time: at('uTime'), settle: at('uSettle'),
      depth: at('uDepth'), sign: at('uSign'), cup: at('uCup'), rip: at('uRip[0]'),
    }
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const pos = gl.getAttribLocation(program, 'aPos')
    gl.enableVertexAttribArray(pos)
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)

    const text = document.createElement('canvas')
    const ripples = new Float32Array(RIPPLES * 4)
    const float = floatRef?.current
    let rippleAt = 0
    let size = { w: 1, h: 1 }
    let cup = null
    let frame = 0
    let visible = false
    let gone = false
    let quality = 1
    let counted = 0
    let countFrom = 0
    const born = performance.now()
    // Start partway through the swell so a still frame is not perfectly flat.
    const clock = (now = performance.now()) => 7 + (now - born) / 1000

    const ripple = (x, y, strength) => {
      ripples.set([x, y, clock(), strength], rippleAt * 4)
      rippleAt = (rippleAt + 1) % RIPPLES
    }

    const draw = (now) => {
      const t = clock(now)
      if (cup) {
        const x = Math.sin(t * 0.55) * cup.r * 0.09
        const y = Math.cos(t * 0.8) * cup.r * 0.07 + (still ? 0 : window.scrollY * 0.16)
        float.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${Math.sin(t * 0.4) * 7}deg)`
        gl.uniform4f(u.cup, cup.x + x, cup.y + y, cup.r, 1)
      }
      gl.uniform1f(u.time, t)
      gl.uniform1f(u.settle, still ? 0 : Math.max(0, 1 - (t - 7) / 2.4) ** 3)
      gl.uniform1f(u.depth, depthRef?.current ?? 0)
      gl.uniform4fv(u.rip, ripples)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const loop = (now) => {
      draw(now)
      if (!counted) countFrom = now
      if (counted === FRAMES_PER_CHECK) {
        if ((now - countFrom) / counted > SLOW_FRAME_MS && quality > 0.5) {
          quality *= 0.75
          layout()
        }
        counted = 0
      } else {
        counted += 1
      }
      frame = visible ? requestAnimationFrame(loop) : 0
      if (!visible) counted = 0
    }

    const layout = () => {
      if (gone) return
      const box = host.getBoundingClientRect()
      const area = box.width * box.height
      const scale = Math.min(window.devicePixelRatio || 1, area > 600000 ? 1.5 : 2) * quality
      size = { w: box.width, h: box.height }
      canvas.width = Math.round(size.w * scale)
      canvas.height = Math.round(size.h * scale)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(u.size, size.w, size.h)
      gl.uniform1f(u.scale, scale)

      if (float) {
        float.style.transform = 'none'
        const c = float.getBoundingClientRect()
        cup = { x: c.left - box.left + c.width / 2, y: c.top - box.top + c.height / 2, r: c.width / 2 }
      }
      const sign = signRef?.current
      if (sign) {
        text.width = canvas.width
        text.height = canvas.height
        paintSign(text, sign, box, scale)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, text)
        gl.uniform1f(u.sign, 1)
        host.dataset.wet = ''
      }
      draw()
    }

    const resizer = new ResizeObserver(layout)
    resizer.observe(host)
    document.fonts?.ready.then(layout)

    const cleanups = [() => resizer.disconnect()]

    if (!still) {
      const viewer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        if (visible && !frame) frame = requestAnimationFrame(loop)
      })
      viewer.observe(canvas)

      let last = { x: 0, y: 0, t: 0 }
      const stir = (event) => {
        const box = canvas.getBoundingClientRect()
        const x = event.clientX - box.left
        const y = event.clientY - box.top
        const pressed = event.type === 'pointerdown'
        const now = performance.now()
        if (!pressed && (now - last.t < 110 || Math.hypot(x - last.x, y - last.y) < 26)) return
        last = { x, y, t: now }
        ripple(x, y, pressed ? 3.4 : 1.1)
      }
      window.addEventListener('pointermove', stir, { passive: true })
      window.addEventListener('pointerdown', stir, { passive: true })

      const bob = float ? setInterval(() => visible && cup && ripple(cup.x, cup.y, 1.5), 2600) : 0
      cleanups.push(() => {
        viewer.disconnect()
        window.removeEventListener('pointermove', stir)
        window.removeEventListener('pointerdown', stir)
        clearInterval(bob)
      })
    }

    // If the graphics context is lost, show the ordinary text again.
    const lost = () => delete host.dataset.wet
    canvas.addEventListener('webglcontextlost', lost)

    return () => {
      gone = true
      visible = false
      cancelAnimationFrame(frame)
      canvas.removeEventListener('webglcontextlost', lost)
      cleanups.forEach((fn) => fn())
      delete host.dataset.wet
    }
  }, [signRef, floatRef, depthRef, still])

  return <canvas className="water" ref={canvasRef} aria-hidden="true" />
}
