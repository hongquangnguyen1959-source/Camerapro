import { LutPreset, ManualAdjustments } from '../types/camera';

export interface WebGLRenderParams {
  source: HTMLVideoElement | HTMLImageElement | ImageBitmap;
  sourceWidth: number;
  sourceHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  mirror: boolean;
  zoom: number;
  lut: LutPreset;
  lutEnabled: boolean;
  adjustments: ManualAdjustments;
  bypassEffects: boolean;
  timestampMs: number;
  animateMotion?: boolean;
  stabilizeOffset?: { x: number; y: number; overscan: number };
  sharpness?: number;
  hdrEnabled?: boolean;
  originalMode?: boolean;
}

const VERTEX_SHADER_SRC = `
attribute vec2 aPosition;
attribute vec2 aTexCoord;
varying vec2 vTexCoord;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
  vTexCoord = aTexCoord;
}
`;

const FRAGMENT_SHADER_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vTexCoord;

uniform sampler2D uTex;
uniform sampler2D uDateTex;
uniform vec2 uTexelSize;
uniform vec4 uCropRect; // x, y, w, h in normalized source UV
uniform float uMirror;
uniform float uBypass;
uniform float uOriginal;
uniform float uHdr;

// Optical clarity & sharpening
uniform float uSharpness;
uniform float uDehaze;

// Core color grading
uniform float uBrightness;
uniform float uContrast;
uniform float uSaturation;
uniform float uVibrance;
uniform float uHueRad;
uniform float uSepia;
uniform float uGrayscale;
uniform float uWbDelta;   // -1.0 (cool) .. +1.0 (warm)
uniform float uTintDelta; // -1.0 (green) .. +1.0 (magenta)

// Luma-masked 3-way cinema grading (clean whites & deep blacks)
uniform vec4 uShadowTint;    // rgb + alpha
uniform vec4 uMidtoneTint;   // rgb + alpha
uniform vec4 uHighlightTint; // rgb + alpha
uniform float uFade;

// Optional analog film effects (0 on all modern/clean LUTs)
uniform float uGrain;
uniform float uVignette;
uniform float uLightLeak;
uniform vec4 uLeakColor1;
uniform vec4 uLeakColor2;
uniform float uTime;

// Optional quartz date stamp overlay
uniform float uDateEnabled;
uniform vec4 uDateRect; // x, y, w, h in screen UV

float calcLuma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 hueRotateColor(vec3 col, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  vec3 k = vec3(0.57735027);
  return col * c + cross(k, col) * s + k * dot(k, col) * (1.0 - c);
}

vec3 softLightBlend(vec3 base, vec3 blend) {
  vec3 lt = 2.0 * base * blend + base * base * (1.0 - 2.0 * blend);
  vec3 gt = sqrt(max(base, vec3(0.0001))) * (2.0 * blend - 1.0) + 2.0 * base * (1.0 - blend);
  return mix(lt, gt, step(0.5, blend));
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 screenUv = vTexCoord;
  vec2 uv = screenUv;
  if (uMirror > 0.5) {
    uv.x = 1.0 - uv.x;
  }

  vec2 sampleUv = uCropRect.xy + uv * uCropRect.zw;
  vec3 rgb = texture2D(uTex, sampleUv).rgb;

  // Compute local luminance detail once (shared by optical sharpening & HDR micro-contrast)
  float lC = calcLuma(rgb);
  float localDetail = 0.0;
  if (uSharpness > 0.001 || uHdr > 0.5) {
    vec2 dx = vec2(uTexelSize.x, 0.0);
    vec2 dy = vec2(0.0, uTexelSize.y);
    float lN = calcLuma(texture2D(uTex, sampleUv - dy).rgb);
    float lS = calcLuma(texture2D(uTex, sampleUv + dy).rgb);
    float lE = calcLuma(texture2D(uTex, sampleUv + dx).rgb);
    float lW = calcLuma(texture2D(uTex, sampleUv - dx).rgb);
    localDetail = lC - 0.25 * (lN + lS + lE + lW);
  }

  // 1. Halo-free optical luminance sharpening (crisp foliage, eyes, edges without noise)
  if (uSharpness > 0.001) {
    float mask = smoothstep(0.04, 0.18, lC) * smoothstep(0.98, 0.84, lC);
    float sharpDetail = clamp(localDetail, -0.095, 0.095) * mask;
    rgb = clamp(rgb + sharpDetail * uSharpness, 0.0, 1.0);
  }

  // 1B. True Real-Time HDR Dual-Exposure Tone Mapping (works in both Original & LUT modes!)
  if (uHdr > 0.5 && uBypass < 0.5) {
    float lHdr = calcLuma(rgb);
    // Recover dark shadows cleanly while keeping true black deep
    float shadowMask = smoothstep(0.48, 0.04, lHdr) * smoothstep(0.005, 0.06, lHdr);
    rgb = clamp(rgb * (1.0 + shadowMask * 0.34) + vec3(shadowMask * 0.025), 0.0, 1.0);

    // Recover bright sky / sunlit highlights with soft filmic compression
    float hiMask = smoothstep(0.62, 1.0, lHdr);
    vec3 compressedHi = rgb / (1.0 + (rgb - 0.62) * 0.28);
    rgb = mix(rgb, clamp(compressedHi, 0.0, 1.0), hiMask * 0.55);

    // HDR micro-contrast & pure dynamic vibrance
    float hdrDetail = clamp(localDetail, -0.08, 0.08) * smoothstep(0.06, 0.22, lHdr);
    rgb = clamp(rgb + hdrDetail * 0.45, 0.0, 1.0);
    float maxH = max(rgb.r, max(rgb.g, rgb.b));
    float minH = min(rgb.r, min(rgb.g, rgb.b));
    float hdrLuma = calcLuma(rgb);
    float hdrVib = 0.16 * (1.0 - (maxH - minH) * 0.65);
    rgb = clamp(mix(vec3(hdrLuma), rgb, 1.0 + hdrVib), 0.0, 1.0);
  }

  if (uBypass < 0.5 && uOriginal < 0.5) {
    // 2. Optical Dehaze / Crystal-Clear Veil Removal (removes milky phone webcam haze)
    if (uDehaze > 0.001) {
      vec3 inv = 1.0 - rgb;
      vec3 veil = uDehaze * inv * inv;
      rgb = clamp((rgb - veil) * (1.0 + uDehaze * 0.42), 0.0, 1.0);
    }

    // 3. Exposure / Brightness with soft highlight rolloff (prevents harsh sky clipping)
    rgb = rgb * uBrightness;
    vec3 rolled = 1.0 - exp(-rgb * 1.15) / (1.0 - exp(-1.15));
    rgb = mix(clamp(rgb, 0.0, 1.0), clamp(rolled, 0.0, 1.0), smoothstep(0.75, 1.15, max(rgb.r, max(rgb.g, rgb.b))) * 0.45);
    rgb = clamp(rgb, 0.0, 1.0);

    // 4. Clean Optical Contrast
    rgb = clamp((rgb - 0.5) * uContrast + 0.5, 0.0, 1.0);

    // 5. White Balance (Kelvin) & Green-Magenta Tint (pure channel balance, zero murky wash)
    if (abs(uWbDelta) > 0.005) {
      rgb.r *= (1.0 + uWbDelta * 0.12);
      rgb.g *= (1.0 + uWbDelta * 0.02);
      rgb.b *= (1.0 - uWbDelta * 0.14);
      rgb = clamp(rgb, 0.0, 1.0);
    }
    if (abs(uTintDelta) > 0.005) {
      rgb.g *= (1.0 - uTintDelta * 0.10);
      rgb.r *= (1.0 + uTintDelta * 0.04);
      rgb.b *= (1.0 + uTintDelta * 0.04);
      rgb = clamp(rgb, 0.0, 1.0);
    }

    // 6. Hue Rotation
    if (abs(uHueRad) > 0.002) {
      rgb = clamp(hueRotateColor(rgb, uHueRad), 0.0, 1.0);
    }

    // 7. Smart Vibrance (lifts pure skies & foliage cleanly without clipping saturated reds/skin)
    if (abs(uVibrance) > 0.005) {
      float maxC = max(rgb.r, max(rgb.g, rgb.b));
      float minC = min(rgb.r, min(rgb.g, rgb.b));
      float satLevel = maxC - minC;
      float avg = calcLuma(rgb);
      float vibAmt = uVibrance * (1.0 - satLevel * 0.72);
      rgb = clamp(mix(vec3(avg), rgb, 1.0 + vibAmt), 0.0, 1.0);
    }

    // 8. Master Saturation
    float luma = calcLuma(rgb);
    rgb = clamp(mix(vec3(luma), rgb, uSaturation), 0.0, 1.0);

    // 9. Optional Sepia & Grayscale
    if (uSepia > 0.002) {
      vec3 sep = vec3(
        dot(rgb, vec3(0.393, 0.769, 0.189)),
        dot(rgb, vec3(0.349, 0.686, 0.168)),
        dot(rgb, vec3(0.272, 0.534, 0.131))
      );
      rgb = clamp(mix(rgb, sep, uSepia), 0.0, 1.0);
    }
    if (uGrayscale > 0.002) {
      float g = calcLuma(rgb);
      rgb = mix(rgb, vec3(g), uGrayscale);
    }

    // 10. Luma-Masked 3-Way Cinema Grading (pure whites stay pure, deep blacks stay crisp)
    float lNow = calcLuma(rgb);

    if (uShadowTint.a > 0.002) {
      float sMask = smoothstep(0.50, 0.0, lNow) * uShadowTint.a;
      vec3 tinted = softLightBlend(rgb, uShadowTint.rgb);
      rgb = clamp(mix(rgb, tinted, sMask), 0.0, 1.0);
    }

    if (uMidtoneTint.a > 0.002) {
      float mMask = 4.0 * lNow * (1.0 - lNow) * uMidtoneTint.a;
      vec3 tinted = softLightBlend(rgb, uMidtoneTint.rgb);
      rgb = clamp(mix(rgb, tinted, mMask), 0.0, 1.0);
    }

    if (uHighlightTint.a > 0.002) {
      float hMask = smoothstep(0.45, 1.0, lNow) * uHighlightTint.a;
      vec3 lifted = 1.0 - (1.0 - rgb) * (1.0 - uHighlightTint.rgb * 0.55);
      rgb = clamp(mix(rgb, lifted, hMask), 0.0, 1.0);
    }

    // 11. Optional Vintage Film Fade (0 on all clean LUTs)
    if (uFade > 0.002) {
      vec3 floorCol = vec3(0.08 + uFade * 0.32, 0.075 + uFade * 0.30, 0.068 + uFade * 0.27);
      rgb = max(rgb, floorCol * uFade * 2.2);
    }

    // 12. Optional Organic Light Leak
    if (uLightLeak > 0.005) {
      float drift = sin(uTime * 0.0009) * 0.03;
      vec2 center = vec2(0.08 + drift, 0.20);
      float dist = length((screenUv - center) * vec2(1.0, 0.85));
      float falloff1 = smoothstep(0.58, 0.0, dist);
      float falloff2 = smoothstep(0.72, 0.18, dist) * 0.5;
      vec3 leak = (uLeakColor1.rgb * uLeakColor1.a * falloff1 + uLeakColor2.rgb * uLeakColor2.a * falloff2) * uLightLeak;
      rgb = clamp(1.0 - (1.0 - rgb) * (1.0 - leak), 0.0, 1.0);
    }

    // 13. Optional Fine Analog Film Grain
    if (uGrain > 0.005) {
      float tSeed = floor(uTime / 65.0) * 0.13;
      float n = hash12(screenUv * vec2(640.0, 640.0) + tSeed) - 0.5;
      rgb = clamp(rgb + n * (uGrain * 0.14), 0.0, 1.0);
    }

    // 14. Optional Gentle Edge Vignette (0 on all modern/clean LUTs)
    if (uVignette > 0.005) {
      vec2 centered = screenUv - 0.5;
      float radius = length(centered) * 1.4142;
      float vig = smoothstep(0.68, 1.08, radius) * (uVignette * 0.42);
      rgb *= (1.0 - vig);
    }
  }

  // 15. Optional Quartz Date Stamp
  if (uDateEnabled > 0.5) {
    vec2 dUv = (screenUv - uDateRect.xy) / uDateRect.zw;
    if (dUv.x >= 0.0 && dUv.x <= 1.0 && dUv.y >= 0.0 && dUv.y <= 1.0) {
      vec4 stamp = texture2D(uDateTex, dUv);
      rgb = mix(rgb, stamp.rgb, stamp.a);
    }
  }

  gl_FragColor = vec4(rgb, 1.0);
}
`;

const rgbaCache = new Map<string, [number, number, number, number]>();

function parseRgba(color?: string): [number, number, number, number] {
  if (!color) return [0, 0, 0, 0];
  const cached = rgbaCache.get(color);
  if (cached) return cached;

  const m = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) {
    const fallback: [number, number, number, number] = [0, 0, 0, 0];
    rgbaCache.set(color, fallback);
    return fallback;
  }
  const parsed: [number, number, number, number] = [
    Math.min(1, Number(m[1]) / 255),
    Math.min(1, Number(m[2]) / 255),
    Math.min(1, Number(m[3]) / 255),
    m[4] !== undefined ? Math.min(1, Number(m[4])) : 1,
  ];
  rgbaCache.set(color, parsed);
  return parsed;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface UniformLocations {
  uTex: WebGLUniformLocation | null;
  uDateTex: WebGLUniformLocation | null;
  uTexelSize: WebGLUniformLocation | null;
  uCropRect: WebGLUniformLocation | null;
  uMirror: WebGLUniformLocation | null;
  uBypass: WebGLUniformLocation | null;
  uOriginal: WebGLUniformLocation | null;
  uHdr: WebGLUniformLocation | null;
  uSharpness: WebGLUniformLocation | null;
  uDehaze: WebGLUniformLocation | null;
  uBrightness: WebGLUniformLocation | null;
  uContrast: WebGLUniformLocation | null;
  uSaturation: WebGLUniformLocation | null;
  uVibrance: WebGLUniformLocation | null;
  uHueRad: WebGLUniformLocation | null;
  uSepia: WebGLUniformLocation | null;
  uGrayscale: WebGLUniformLocation | null;
  uWbDelta: WebGLUniformLocation | null;
  uTintDelta: WebGLUniformLocation | null;
  uShadowTint: WebGLUniformLocation | null;
  uMidtoneTint: WebGLUniformLocation | null;
  uHighlightTint: WebGLUniformLocation | null;
  uFade: WebGLUniformLocation | null;
  uGrain: WebGLUniformLocation | null;
  uVignette: WebGLUniformLocation | null;
  uLightLeak: WebGLUniformLocation | null;
  uLeakColor1: WebGLUniformLocation | null;
  uLeakColor2: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uDateEnabled: WebGLUniformLocation | null;
  uDateRect: WebGLUniformLocation | null;
}

export class WebGLCameraRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vertexBuffer: WebGLBuffer | null = null;
  private sourceTex: WebGLTexture | null = null;
  private dateTex: WebGLTexture | null = null;
  private dateCanvas: HTMLCanvasElement | null = null;
  private lastDateStr = '';
  private uniforms: UniformLocations | null = null;
  private contextLost = false;
  public maxTextureSize = 2048;

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.initPipeline();
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    const attrs: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    };

    const gl =
      (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl', attrs) as WebGLRenderingContext | null);

    if (gl) {
      this.gl = gl;
      this.maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 2048;
      this.initPipeline();
    }
  }

  public isReady(): boolean {
    return Boolean(this.gl && this.program && this.uniforms && !this.contextLost);
  }

  private initPipeline(): void {
    const gl = this.gl;
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    this.program = program;
    gl.useProgram(program);

    // Full-screen quad: [x, y, u, v] (top-left = (0,0) matching video texture layout)
    const vertices = new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
       1,  1, 1, 0,
    ]);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    this.vertexBuffer = buf;

    const aPos = gl.getAttribLocation(program, 'aPosition');
    const aTex = gl.getAttribLocation(program, 'aTexCoord');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aTex);
    gl.vertexAttribPointer(aTex, 2, gl.FLOAT, false, 16, 8);

    // Source camera / photo texture
    const sourceTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sourceTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.sourceTex = sourceTex;

    // Optional date stamp texture
    const dateTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dateTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // 1x1 transparent seed so texture unit 1 is always complete
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 0])
    );
    this.dateTex = dateTex;
    this.lastDateStr = '';

    this.uniforms = {
      uTex: gl.getUniformLocation(program, 'uTex'),
      uDateTex: gl.getUniformLocation(program, 'uDateTex'),
      uTexelSize: gl.getUniformLocation(program, 'uTexelSize'),
      uCropRect: gl.getUniformLocation(program, 'uCropRect'),
      uMirror: gl.getUniformLocation(program, 'uMirror'),
      uBypass: gl.getUniformLocation(program, 'uBypass'),
      uOriginal: gl.getUniformLocation(program, 'uOriginal'),
      uHdr: gl.getUniformLocation(program, 'uHdr'),
      uSharpness: gl.getUniformLocation(program, 'uSharpness'),
      uDehaze: gl.getUniformLocation(program, 'uDehaze'),
      uBrightness: gl.getUniformLocation(program, 'uBrightness'),
      uContrast: gl.getUniformLocation(program, 'uContrast'),
      uSaturation: gl.getUniformLocation(program, 'uSaturation'),
      uVibrance: gl.getUniformLocation(program, 'uVibrance'),
      uHueRad: gl.getUniformLocation(program, 'uHueRad'),
      uSepia: gl.getUniformLocation(program, 'uSepia'),
      uGrayscale: gl.getUniformLocation(program, 'uGrayscale'),
      uWbDelta: gl.getUniformLocation(program, 'uWbDelta'),
      uTintDelta: gl.getUniformLocation(program, 'uTintDelta'),
      uShadowTint: gl.getUniformLocation(program, 'uShadowTint'),
      uMidtoneTint: gl.getUniformLocation(program, 'uMidtoneTint'),
      uHighlightTint: gl.getUniformLocation(program, 'uHighlightTint'),
      uFade: gl.getUniformLocation(program, 'uFade'),
      uGrain: gl.getUniformLocation(program, 'uGrain'),
      uVignette: gl.getUniformLocation(program, 'uVignette'),
      uLightLeak: gl.getUniformLocation(program, 'uLightLeak'),
      uLeakColor1: gl.getUniformLocation(program, 'uLeakColor1'),
      uLeakColor2: gl.getUniformLocation(program, 'uLeakColor2'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uDateEnabled: gl.getUniformLocation(program, 'uDateEnabled'),
      uDateRect: gl.getUniformLocation(program, 'uDateRect'),
    };

    gl.uniform1i(this.uniforms.uTex, 0);
    gl.uniform1i(this.uniforms.uDateTex, 1);
  }

  private ensureDateStampTexture(): void {
    const gl = this.gl;
    if (!gl || !this.dateTex) return;

    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `'${yy} ${mm} ${dd}`;
    if (dateStr === this.lastDateStr) return;

    this.lastDateStr = dateStr;
    if (!this.dateCanvas) {
      this.dateCanvas = document.createElement('canvas');
      this.dateCanvas.width = 256;
      this.dateCanvas.height = 64;
    }
    const dctx = this.dateCanvas.getContext('2d');
    if (!dctx) return;

    dctx.clearRect(0, 0, 256, 64);
    dctx.font = '600 34px "JetBrains Mono", monospace';
    dctx.textAlign = 'right';
    dctx.textBaseline = 'middle';
    dctx.shadowColor = 'rgba(255, 76, 16, 0.85)';
    dctx.shadowBlur = 12;
    dctx.fillStyle = 'rgba(255, 138, 42, 0.96)';
    dctx.fillText(dateStr, 244, 34);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.dateTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.dateCanvas);
  }

  public render(params: WebGLRenderParams): boolean {
    const gl = this.gl;
    const u = this.uniforms;
    if (!gl || !this.program || !u || this.contextLost) return false;

    const {
      source,
      sourceWidth,
      sourceHeight,
      canvasWidth,
      canvasHeight,
      mirror,
      zoom,
      lut,
      lutEnabled,
      adjustments,
      bypassEffects,
      timestampMs,
      animateMotion = false,
      stabilizeOffset,
      sharpness = 0.68,
      hdrEnabled = false,
      originalMode = false,
    } = params;

    if (sourceWidth === 0 || sourceHeight === 0 || canvasWidth === 0 || canvasHeight === 0) {
      return false;
    }

    gl.viewport(0, 0, canvasWidth, canvasHeight);
    gl.useProgram(this.program);

    // Upload current video/image frame directly to GPU texture unit 0
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } catch {
      return false;
    }

    // Compute exact 1:1 square-pixel crop + EIS overscan/pan
    const motionZoom = animateMotion ? 1.04 + Math.sin(timestampMs * 0.00055) * 0.025 : 1;
    const eisOverscan = stabilizeOffset ? Math.max(1, stabilizeOffset.overscan) : 1;
    const effectiveZoom = Math.max(1, zoom * motionZoom * eisOverscan);

    const targetRatio = canvasWidth / canvasHeight;
    const sourceRatio = sourceWidth / sourceHeight;

    let cropW = sourceWidth;
    let cropH = sourceHeight;
    if (sourceRatio > targetRatio) {
      cropW = sourceHeight * targetRatio;
    } else {
      cropH = sourceWidth / targetRatio;
    }

    const baseCropW = cropW / Math.max(1, zoom * motionZoom);
    const baseCropH = cropH / Math.max(1, zoom * motionZoom);

    cropW /= effectiveZoom;
    cropH /= effectiveZoom;

    const maxShiftX = Math.max(0, (baseCropW - cropW) / 2);
    const maxShiftY = Math.max(0, (baseCropH - cropH) / 2);

    const eisPanX = stabilizeOffset ? stabilizeOffset.x * maxShiftX : 0;
    const eisPanY = stabilizeOffset ? stabilizeOffset.y * maxShiftY : 0;

    const panX = animateMotion
      ? Math.sin(timestampMs * 0.00042) * ((sourceWidth - cropW) * 0.16)
      : eisPanX;
    const panY = animateMotion
      ? Math.cos(timestampMs * 0.00037) * ((sourceHeight - cropH) * 0.12)
      : eisPanY;

    const sx = Math.max(0, Math.min(sourceWidth - cropW, (sourceWidth - cropW) / 2 + panX));
    const sy = Math.max(0, Math.min(sourceHeight - cropH, (sourceHeight - cropH) / 2 + panY));

    const isPureOriginal = originalMode || !lutEnabled || lut.id === 'original';

    gl.uniform2f(u.uTexelSize, 1 / sourceWidth, 1 / sourceHeight);
    gl.uniform4f(u.uCropRect, sx / sourceWidth, sy / sourceHeight, cropW / sourceWidth, cropH / sourceHeight);
    gl.uniform1f(u.uMirror, mirror ? 1 : 0);
    gl.uniform1f(u.uBypass, bypassEffects ? 1 : 0);
    gl.uniform1f(u.uOriginal, isPureOriginal ? 1 : 0);
    gl.uniform1f(u.uHdr, hdrEnabled ? 1 : 0);

    const activeLutIntensity = bypassEffects || isPureOriginal ? 0 : adjustments.lutIntensity / 100;
    const isoBrightness = bypassEffects
      ? 1
      : Math.max(0.65, Math.min(1.48, 1 + Math.log2(adjustments.iso / 400) * 0.18));
    const wbDelta = bypassEffects ? 0 : Math.max(-1, Math.min(1, (adjustments.wbKelvin - 5600) / 2900));
    const tintDelta = bypassEffects ? 0 : Math.max(-1, Math.min(1, adjustments.tint / 50));

    const lutSat = lerp(1, lut.saturation, activeLutIntensity);
    const lutCon = lerp(1, lut.contrast, activeLutIntensity);
    const lutBri = lerp(1, lut.brightness, activeLutIntensity);
    const lutSepia = lerp(0, lut.sepia, activeLutIntensity);
    const lutGray = lerp(0, lut.grayscale, activeLutIntensity);
    const lutHue = lerp(0, lut.hueRotate, activeLutIntensity);

    const sat = Math.max(0, lutSat * (adjustments.saturation / 100));
    const con = Math.max(0.4, lutCon * (adjustments.contrast / 100));
    const bri = Math.max(0.4, lutBri * isoBrightness);

    // Crystal-clear optical dehaze & vibrance (stronger on clean/modern LUTs, disabled on hazy vintage)
    const isVintageFade = lut.fade > 0.03 && activeLutIntensity > 0.2;
    const dehaze = bypassEffects || isPureOriginal || isVintageFade ? 0 : 0.042;
    const vibrance = bypassEffects || isPureOriginal || lutGray > 0.5 ? 0 : 0.14 * (0.4 + 0.6 * activeLutIntensity);

    gl.uniform1f(u.uSharpness, bypassEffects ? 0.2 : isPureOriginal ? 0.25 : sharpness);
    gl.uniform1f(u.uDehaze, dehaze);
    gl.uniform1f(u.uBrightness, bri);
    gl.uniform1f(u.uContrast, con);
    gl.uniform1f(u.uSaturation, sat);
    gl.uniform1f(u.uVibrance, vibrance);
    gl.uniform1f(u.uHueRad, (lutHue * Math.PI) / 180);
    gl.uniform1f(u.uSepia, lutSepia);
    gl.uniform1f(u.uGrayscale, lutGray);
    gl.uniform1f(u.uWbDelta, wbDelta);
    gl.uniform1f(u.uTintDelta, tintDelta);

    const shadow = parseRgba(lut.shadowTint);
    const mid = parseRgba(lut.tintColor);
    const high = parseRgba(lut.highlightTint);

    gl.uniform4f(u.uShadowTint, shadow[0], shadow[1], shadow[2], shadow[3] * activeLutIntensity);
    gl.uniform4f(u.uMidtoneTint, mid[0], mid[1], mid[2], mid[3] * activeLutIntensity);
    gl.uniform4f(u.uHighlightTint, high[0], high[1], high[2], high[3] * activeLutIntensity);
    gl.uniform1f(u.uFade, lut.fade * activeLutIntensity);

    const totalGrain = Math.min(100, lut.grain * activeLutIntensity + adjustments.grain) / 100;
    const totalVig = Math.min(100, lut.vignette * activeLutIntensity + adjustments.vignette) / 100;
    const totalLeak = Math.min(100, lut.lightLeak * activeLutIntensity + adjustments.lightLeak) / 100;

    const leak1 = parseRgba(lut.lightLeakColor?.[0] ?? 'rgba(255, 114, 42, 0.4)');
    const leak2 = parseRgba(lut.lightLeakColor?.[1] ?? 'rgba(255, 198, 92, 0.16)');

    gl.uniform1f(u.uGrain, totalGrain);
    gl.uniform1f(u.uVignette, totalVig);
    gl.uniform1f(u.uLightLeak, totalLeak);
    gl.uniform4f(u.uLeakColor1, leak1[0], leak1[1], leak1[2], leak1[3]);
    gl.uniform4f(u.uLeakColor2, leak2[0], leak2[1], leak2[2], leak2[3]);
    gl.uniform1f(u.uTime, timestampMs);

    if (!bypassEffects && adjustments.dateStamp) {
      this.ensureDateStampTexture();
      const stampH = Math.max(0.045, (Math.min(canvasWidth, canvasHeight) * 0.055) / canvasHeight);
      const stampW = stampH * (256 / 64) * (canvasHeight / canvasWidth);
      gl.uniform1f(u.uDateEnabled, 1);
      gl.uniform4f(u.uDateRect, 1 - stampW - 0.035, 1 - stampH - 0.035, stampW, stampH);
    } else {
      gl.uniform1f(u.uDateEnabled, 0);
      gl.uniform4f(u.uDateRect, 0, 0, 1, 1);
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }

  public dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored, false);
    const gl = this.gl;
    if (gl && !this.contextLost) {
      if (this.sourceTex) gl.deleteTexture(this.sourceTex);
      if (this.dateTex) gl.deleteTexture(this.dateTex);
      if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
      if (this.program) gl.deleteProgram(this.program);
    }
    this.gl = null;
    this.program = null;
    this.uniforms = null;
  }
}

// Reusable offscreen WebGL renderer for razor-sharp, WYSIWYG high-resolution photo capture
let offscreenPhotoCanvas: HTMLCanvasElement | null = null;
let offscreenPhotoRenderer: WebGLCameraRenderer | null = null;

export async function renderPhotoBlobWebGL(
  params: Omit<WebGLRenderParams, 'sharpness'>,
  quality = 0.97
): Promise<Blob | null> {
  if (!offscreenPhotoCanvas) {
    offscreenPhotoCanvas = document.createElement('canvas');
    offscreenPhotoRenderer = new WebGLCameraRenderer(offscreenPhotoCanvas);
  }
  if (!offscreenPhotoRenderer || !offscreenPhotoRenderer.isReady()) {
    return null;
  }

  const maxTex = offscreenPhotoRenderer.maxTextureSize;
  if (params.canvasWidth > maxTex || params.canvasHeight > maxTex) {
    return null;
  }

  offscreenPhotoCanvas.width = params.canvasWidth;
  offscreenPhotoCanvas.height = params.canvasHeight;

  const ok = offscreenPhotoRenderer.render({
    ...params,
    sharpness: 0.72,
  });
  if (!ok) return null;

  return new Promise<Blob | null>((resolve) =>
    offscreenPhotoCanvas!.toBlob((b) => resolve(b), 'image/jpeg', quality)
  );
}
