/* ============================================================
   官网页面切换过渡：Heatwave 热浪背景动画
   移植自 React Bits Heatwave（MIT）
   https://www.reactbits.dev/backgrounds/heatwave
   配色：310ded,8eb2ea,3c468c,d6f2ef,ffffff
   ============================================================ */
(function () {
  'use strict';

  const MAX_COLORS = 8;
  const MAX_WAVES = 3;
  const MAX_RENDER_DIM = 2400;
  const INTRO_SECONDS = 1.15;
  const WAVE_SECONDS = 2.8;
  const COLORS = ['#310ded', '#8eb2ea', '#3c468c', '#d6f2ef', '#ffffff'];
  const BACKGROUND = '#05060f';

  const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform vec3 uColors[8];
uniform float uColorCount;
uniform vec4 uBackground;
uniform vec2 uOrigin;
uniform float uScale;
uniform float uAngle;
uniform float uSpacing;
uniform float uSpread;
uniform float uStretch;
uniform float uSharpness;
uniform float uHeat;
uniform float uFill;
uniform float uHaze;
uniform float uGrain;
uniform float uSeed;
uniform float uShimmer;
uniform float uFlow;
uniform vec4 uCursor;
uniform vec2 uDrag;
uniform vec2 uWaves[3];
uniform vec2 uIntro;
uniform float uFade;
uniform float uOpacity;
out vec4 outColor;

uint hashu(uint x) {
  x ^= x >> 16u; x *= 0x7feb352du;
  x ^= x >> 15u; x *= 0x846ca68bu;
  x ^= x >> 16u; return x;
}
float hash12(vec2 p) {
  ivec2 c = ivec2(floor(p));
  uint h = hashu(uint(c.x) * 0x9e3779b9u ^ hashu(uint(c.y) + 0x7f4a7c15u));
  return float(h) / 4294967295.0;
}
float speckle(vec2 p) {
  ivec2 c = ivec2(floor(p));
  uint h = hashu(uint(c.x) * 0x9e3779b9u ^ hashu(uint(c.y) + 0x7f4a7c15u + uint(uSeed) * 0x632be5abu));
  return float(h) / 4294967295.0;
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec4 ramp(float v) {
  float x = clamp(v, 0.0, 1.0) * uColorCount;
  vec3 c = vec3(0.0);
  float keep = 1.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uColorCount) break;
    float w = smoothstep(float(i), float(i) + 1.0, x);
    c = mix(c, uColors[i], w);
    keep *= 1.0 - w;
  }
  return vec4(c, 1.0 - keep);
}

float feather(float x, float w) {
  if (w <= 0.0) return 1.0;
  float t = clamp(min(x, 1.0 - x) / w, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

void main() {
  vec2 R  = max(uRes, vec2(1.0));
  vec2 uv = gl_FragCoord.xy / R;
  float t = uTime;

  vec2 P = (uv - uOrigin) * vec2(R.x / R.y, 1.0) * uScale;
  vec2 toCursor = P - uCursor.xy;
  float spot = dot(toCursor, toCursor);
  float near = exp(-spot / 0.035);
  P -= toCursor * uCursor.w * near + uDrag * exp(-spot / 0.07);
  if (uShimmer > 0.0) {
    vec2 drift = vec2(0.0, -uFlow);
    float n1 = noise(P * vec2(6.0, 4.0) + drift) + 0.5 * noise(P * vec2(13.0, 9.0) + drift * 1.7 + 17.0);
    float n2 = noise(P * vec2(5.0, 7.0) + drift * 1.3 + 31.0);
    P += uShimmer * vec2(0.02 * (n1 - 0.75), 0.01 * (n2 - 0.5));
  }
  float ca = cos(uAngle);
  float sa = sin(uAngle);
  P = vec2(ca * P.x - sa * P.y, sa * P.x + ca * P.y);
  vec2 Q = P * vec2(uStretch, 1.0);
  float r  = length(Q);
  float th = atan(Q.x, Q.y);

  float rise = pow(max(r, 1e-4), 0.65) * 6.5;
  float u = rise / uSpacing - t * 0.15;
  float f = fract(u);

  float sp = f < 0.6 ? 0.5 * f / 0.6 : 0.5 + 0.5 * (f - 0.6) / 0.4;

  float ang  = exp(-pow(abs(th) / (0.68 * uSpread), 2.4));
  float wave = pow(sin(3.14159265 * sp), (1.6 + 2.6 * (1.0 - ang)) * uSharpness);

  float amp = 0.55 + 0.10 * smoothstep(0.14, 0.28, r)
                   + 0.10 * smoothstep(0.28, 0.43, r)
                   + 0.13 * smoothstep(0.43, 0.63, r)
                   + 0.12 * smoothstep(0.63, 0.85, r);
  float core = smoothstep(0.02, 0.12, r);
  amp *= core;

  float floorv = uFill * smoothstep(0.45, 0.85, r);
  float v = amp * ang * mix(wave, 1.0, floorv);
  v += uHaze * exp(-pow(th / uSpread, 2.0)) * smoothstep(0.03, 0.3, r);
  v *= uHeat;

  for (int k = 0; k < 3; k++) {
    vec2 pulse = uWaves[k];
    if (pulse.y <= 0.0) continue;
    float band = rise - pulse.x;
    v += pulse.y * exp(-band * band / 0.2) * ang * core * mix(0.35, 1.0, wave);
  }
  v *= 1.0 + uCursor.z * near;
  v += uCursor.z * near * 0.05 * ang;
  v *= 1.0 - smoothstep(uIntro.x - 1.1, uIntro.x, rise);
  v += uIntro.y * exp(-pow((rise - uIntro.x + 0.45) / 0.4, 2.0)) * ang * core * mix(0.3, 1.0, wave) * 0.5;

  vec4 ink = ramp(v);
  ink *= feather(uv.x, uFade * 0.34) * feather(uv.y, uFade * 0.44);
  float speck = (speckle(gl_FragCoord.xy) - 0.5) * uGrain + (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  if (uBackground.a > 0.5) {
    vec3 col = ink.rgb + uBackground.rgb * (1.0 - ink.a) + speck;
    outColor = vec4(clamp(col, 0.0, 1.0), 1.0) * uOpacity;
    return;
  }
  vec3 col = ink.rgb + speck * ink.a;
  outColor = vec4(clamp(col, 0.0, ink.a), ink.a) * uOpacity;
}`;

  const UNIFORMS = [
    'uRes', 'uTime', 'uColors', 'uColorCount', 'uBackground', 'uOrigin', 'uScale', 'uAngle',
    'uSpacing', 'uSpread', 'uStretch', 'uSharpness', 'uHeat', 'uFill', 'uHaze', 'uGrain',
    'uSeed', 'uShimmer', 'uFlow', 'uCursor', 'uDrag', 'uWaves', 'uIntro', 'uFade', 'uOpacity'
  ];

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function createProgram(gl) {
    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = vertex && fragment ? gl.createProgram() : null;
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    const uniforms = {};
    for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name);
    return { program, uniforms };
  }

  function startHeatwave(overlay) {
    const canvas = overlay.querySelector('canvas');
    const gl = canvas.getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'default'
    });
    if (!gl) return null;
    const scene = createProgram(gl);
    if (!scene) return null;
    const vao = gl.createVertexArray();
    if (!vao) return null;

    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    const toRgb = (value) => {
      if (!pctx || !value) return [0, 0, 0];
      pctx.clearRect(0, 0, 1, 1);
      pctx.fillStyle = 'rgba(0,0,0,0)';
      pctx.fillStyle = value;
      pctx.fillRect(0, 0, 1, 1);
      const d = pctx.getImageData(0, 0, 1, 1).data;
      return [d[0] / 255, d[1] / 255, d[2] / 255];
    };

    const colorData = new Float32Array(MAX_COLORS * 3);
    COLORS.forEach((c, i) => colorData.set(toRgb(c), i * 3));
    const bg = toRgb(BACKGROUND);
    const waveData = new Float32Array(MAX_WAVES * 2);
    const waves = [{ start: 0, strength: 1.15 }, { start: 0.55, strength: 0.8 }];

    const state = {
      time: 0, flow: 0, clock: 0, frame: 0, intro: 0,
      width: 1, height: 1
    };
    const settings = {
      spacing: 1, spread: 1.12, stretch: 1, sharpness: 1.05, heat: 1.08,
      fill: 0.32, haze: 0.3, grain: 0.18, speed: 1.15
    };
    let raf = 0;
    let last = 0;
    let stopped = false;

    const render = () => {
      if (stopped) return;
      const w = canvas.width;
      const h = canvas.height;
      const u = scene.uniforms;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.useProgram(scene.program);
      gl.bindVertexArray(vao);
      gl.uniform2f(u.uRes, w, h);
      gl.uniform1f(u.uTime, state.time);
      gl.uniform3fv(u.uColors, colorData);
      gl.uniform1f(u.uColorCount, COLORS.length);
      gl.uniform4f(u.uBackground, bg[0], bg[1], bg[2], 1);
      gl.uniform2f(u.uOrigin, 0.5, 0.08);
      gl.uniform1f(u.uScale, 1);
      gl.uniform1f(u.uAngle, 0);
      gl.uniform1f(u.uSpacing, settings.spacing);
      gl.uniform1f(u.uSpread, settings.spread);
      gl.uniform1f(u.uStretch, 0.68 / settings.stretch);
      gl.uniform1f(u.uSharpness, settings.sharpness);
      gl.uniform1f(u.uHeat, settings.heat);
      gl.uniform1f(u.uFill, settings.fill);
      gl.uniform1f(u.uHaze, settings.haze * 0.1);
      gl.uniform1f(u.uGrain, settings.grain);
      gl.uniform1f(u.uSeed, state.frame);
      gl.uniform1f(u.uShimmer, 0);
      gl.uniform1f(u.uFlow, state.flow);
      gl.uniform4f(u.uCursor, 0, 0, 0, 0);
      gl.uniform2f(u.uDrag, 0, 0);
      waveData.fill(0);
      for (let i = 0; i < waves.length && i < MAX_WAVES; i++) {
        const pulse = waves[i];
        const age = state.clock - pulse.start;
        const life = clamp(1 - age / WAVE_SECONDS, 0, 1);
        waveData[i * 2] = -0.4 + age * 3.8;
        waveData[i * 2 + 1] = 0.7 * Math.pow(life, 1.6) * pulse.strength;
      }
      gl.uniform2fv(u.uWaves, waveData);
      const ramp = clamp(state.intro / INTRO_SECONDS, 0, 1);
      const eased = 1 - (1 - ramp) * (1 - ramp);
      gl.uniform2f(u.uIntro, ramp >= 1 ? 1000 : -0.6 + eased * 10.6, ramp >= 1 ? 0 : 1 - eased);
      gl.uniform1f(u.uFade, 0);
      gl.uniform1f(u.uOpacity, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    };

    const resize = () => {
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      const base = Math.min(window.devicePixelRatio || 1, 2);
      const longest = Math.max(width, height) * base;
      const ratio = longest > MAX_RENDER_DIM ? (base * MAX_RENDER_DIM) / longest : base;
      const pw = Math.max(1, Math.round(width * ratio));
      const ph = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      state.width = width;
      state.height = height;
      render();
    };

    const frame = (now) => {
      raf = 0;
      if (stopped) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      state.clock += dt;
      state.frame = (state.frame + 1) % 4096;
      state.intro += dt;
      state.time += dt * settings.speed;
      state.flow += dt * (0.7 + Math.abs(settings.speed) * 0.3);
      render();
      raf = requestAnimationFrame(frame);
    };

    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(frame);
    return {
      stop() {
        stopped = true;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        window.removeEventListener('resize', resize);
        if (!gl.isContextLost()) {
          gl.deleteVertexArray(vao);
          gl.deleteProgram(scene.program);
        }
      }
    };
  }

  let runner = null;
  let busy = false;

  function getOverlay() {
    let overlay = document.getElementById('hwTransition');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'hwTransition';
      overlay.className = 'hw-transition';
      overlay.setAttribute('aria-hidden', 'true');
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      overlay.appendChild(canvas);
      document.body.appendChild(overlay);
    }
    return overlay;
  }

  function reset() {
    busy = false;
    if (runner) {
      try { runner.stop(); } catch (e) { /* noop */ }
      runner = null;
    }
    const overlay = document.getElementById('hwTransition');
    if (overlay) overlay.classList.remove('is-active');
  }

  function playTransition(url) {
    if (busy) return;
    busy = true;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const overlay = getOverlay();
    if (reduce) {
      window.location.href = url;
      return;
    }
    // 强制 reflow 以触发淡入过渡
    void overlay.offsetWidth;
    overlay.classList.add('is-active');
    try {
      runner = startHeatwave(overlay);
    } catch (e) {
      runner = null;
    }
    const delay = runner ? 1480 : 520;
    window.setTimeout(() => {
      window.location.href = url;
    }, delay);
  }

  function init() {
    ['startLink', 'navCtaLink'].forEach((id) => {
      const link = document.getElementById(id);
      if (!link) return;
      link.addEventListener('click', (ev) => {
        if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        if (link.target === '_blank') return;
        const href = link.getAttribute('href') || '';
        if (!href || href.charAt(0) === '#' || href.indexOf('javascript:') === 0) return;
        ev.preventDefault();
        playTransition(link.href);
      });
    });
    window.addEventListener('pageshow', (ev) => {
      if (ev.persisted) reset();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
