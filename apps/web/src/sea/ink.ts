/** Mực loang trong nước: mô phỏng chất lỏng thật trên lưới nhỏ, phủ lên trên giao diện. */
import { SHADERS, VERTEX } from './ink.glsl.ts';

interface Side {
  texture: WebGLTexture;
  frame: WebGLFramebuffer;
  width: number;
  height: number;
}
/** Hai tấm thay phiên nhau: đọc tấm này, ghi sang tấm kia. */
class Pair {
  read: Side;
  write: Side;
  constructor(make: () => Side) {
    this.read = make();
    this.write = make();
  }
  swap(): void {
    [this.read, this.write] = [this.write, this.read];
  }
}
interface Jet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ink: number;
  radius: number;
}
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
type Uniform = Side | number | number[];
type Field = 'velocity' | 'pressure' | 'curl' | 'divergence' | 'dye';

const GRID = 144;
const DYE = 640;
const COLORS = { uInk: [0.004, 0.045, 0.066], uThin: [0.016, 0.17, 0.21], uRim: [0.22, 0.62, 0.58] };

export class Ink {
  /** Khung đang bị che, tính bằng điểm ảnh màn hình; null là không che gì. */
  cover: Box | null = null;
  readonly #canvas: HTMLCanvasElement;
  readonly #gl: WebGL2RenderingContext;
  readonly #programs = new Map<string, { program: WebGLProgram; places: Map<string, WebGLUniformLocation> }>();
  #fields!: Record<Field, Pair>;
  #width = 1;
  #height = 1;
  #jets: Jet[] = [];
  #time = 0;
  #amount = 0;
  #stirAt = 0;
  /** Bao nhiêu giây rồi không ai khuấy. */
  #calm = 1e6;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('Máy này không chạy được mô phỏng mực');
    [this.#canvas, this.#gl] = [canvas, gl];
    const compile = (kind: number, source: string) => {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const [name, source] of Object.entries(SHADERS)) {
      const program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, source));
      gl.bindAttribLocation(program, 0, 'at');
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || name);
      const places = new Map<string, WebGLUniformLocation>();
      for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
        const { name: uniform } = gl.getActiveUniform(program, i)!;
        places.set(uniform, gl.getUniformLocation(program, uniform)!);
      }
      this.#programs.set(name, { program, places });
    }
  }

  #pair(width: number, height: number, filter: number): Pair {
    const gl = this.#gl;
    return new Pair(() => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { texture, frame, width, height };
    });
  }

  resize(width: number, height: number): void {
    const gl = this.#gl;
    [this.#width, this.#height] = [width, height];
    Object.assign(this.#canvas, { width: Math.round(width), height: Math.round(height) });
    for (const pair of Object.values(this.#fields ?? {})) {
      for (const side of [pair.read, pair.write]) {
        gl.deleteTexture(side.texture);
        gl.deleteFramebuffer(side.frame);
      }
    }
    const ratio = width / height;
    const size = (n: number): [number, number] => (ratio > 1 ? [Math.round(n * ratio), n] : [n, Math.round(n / ratio)]);
    const [w, h] = size(GRID);
    const [dw, dh] = size(Math.round(DYE / Math.max(1, ratio)));
    this.#fields = {
      velocity: this.#pair(w, h, gl.LINEAR),
      pressure: this.#pair(w, h, gl.NEAREST),
      curl: this.#pair(w, h, gl.NEAREST),
      divergence: this.#pair(w, h, gl.NEAREST),
      dye: this.#pair(dw, dh, gl.LINEAR),
    };
  }

  /** Chạy một bước tính. `field` null là vẽ ra màn hình. */
  #run(name: keyof typeof SHADERS, field: Field | null, inputs: Record<string, Uniform>): void {
    const gl = this.#gl;
    const { program, places } = this.#programs.get(name)!;
    const pair = field && this.#fields[field];
    const into = pair?.write;
    gl.useProgram(program);
    let unit = 0;
    for (const [key, value] of Object.entries(inputs)) {
      const place = places.get(key);
      if (!place) continue;
      if (typeof value === 'number') gl.uniform1f(place, value);
      else if (Array.isArray(value)) (value.length === 2 ? gl.uniform2fv(place, value) : value.length === 3 ? gl.uniform3fv(place, value) : gl.uniform4fv(place, value));
      else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value.texture);
        gl.uniform1i(place, unit++);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, into?.frame ?? null);
    gl.viewport(0, 0, into?.width ?? this.#canvas.width, into?.height ?? this.#canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pair?.swap();
  }

  /** Phụt một tia mực tại (x, y), vận tốc tính bằng điểm ảnh mỗi giây. Không có mực thì chỉ khuấy nước. */
  jet(x: number, y: number, vx: number, vy: number, { ink = 0, radius = 40 } = {}): void {
    this.#jets.push({ x, y, vx, vy, ink, radius });
    this.#calm = 0;
  }

  /** Xua đám mực đang che: thổi toả ra từ giữa khung. */
  clear(): void {
    const box = this.cover;
    this.cover = null;
    if (!box) return;
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const reach = 0.42 + (i % 3) * 0.2;
      this.jet(cx + Math.cos(a) * box.width * 0.42 * reach, cy + Math.sin(a) * box.height * 0.42 * reach, Math.cos(a) * 1500 + (i % 2 ? 260 : -260), Math.sin(a) * 900 - 160, { radius: 54 });
    }
  }

  step(dt: number): void {
    if (!this.cover && this.#calm > 3.2) return this.#rest();
    const time = Math.min(dt, 1 / 40);
    this.#time += time;
    this.#calm += time;
    this.#stir();
    this.#spray();

    const { velocity, pressure, curl, divergence, dye } = this.#fields;
    const grid = [1 / velocity.read.width, 1 / velocity.read.height];
    this.#run('curl', 'curl', { uVelocity: velocity.read, uTexel: grid });
    this.#run('swirl', 'velocity', { uVelocity: velocity.read, uCurl: curl.read, uTexel: grid, uStep: time, uAmount: 22 });
    this.#run('divergence', 'divergence', { uVelocity: velocity.read, uTexel: grid });
    for (let i = 0; i < 16; i++) this.#run('pressure', 'pressure', { uPressure: pressure.read, uDivergence: divergence.read, uTexel: grid });
    this.#run('settle', 'velocity', { uPressure: pressure.read, uVelocity: velocity.read, uTexel: grid });
    this.#run('advect', 'velocity', { uVelocity: velocity.read, uSource: velocity.read, uTexel: grid, uStep: time, uFade: 1.1 });
    this.#run('advect', 'dye', { uVelocity: velocity.read, uSource: dye.read, uTexel: grid, uStep: time, uFade: this.cover ? 0.5 : 2.6 });
    this.#hold(time);
    this.#run('show', null, { uBase: dye.read, uTexel: [1 / dye.read.width, 1 / dye.read.height], ...COLORS });
  }

  /** Dọn sạch ngay, không đợi tan. */
  wipe(): void {
    this.cover = null;
    this.#jets = [];
    this.#rest();
  }

  /** Mực tan hết thì xoá sạch rồi nghỉ hẳn, không tốn máy nữa. */
  #rest(): void {
    if (this.#calm >= 1e6) return;
    this.#calm = 1e6;
    const gl = this.#gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.resize(this.#width, this.#height);
  }

  /** Mép đám mực luôn có vài luồng nước khẽ kéo ra thành sợi. */
  #stir(): void {
    if (!this.cover || this.#time <= this.#stirAt) return;
    this.#stirAt = this.#time + 0.16;
    const { x, y, width, height } = this.cover;
    const below = Math.random() < 0.5;
    this.jet(x + Math.random() * width, y + height * (below ? 0.9 : 0.1), (Math.random() - 0.5) * 520, (below ? 1 : -1) * (90 + Math.random() * 170), { radius: 18 + Math.random() * 16 });
  }

  #spray(): void {
    const { velocity, dye } = this.#fields;
    const [w, h] = [this.#width, this.#height];
    for (const j of this.#jets.splice(0)) {
      const splat = { uPoint: [j.x / w, 1 - j.y / h], uAspect: w / h };
      const spread = (j.radius / h) ** 2;
      this.#run('splat', 'velocity', { ...splat, uBase: velocity.read, uRadius: spread, uValue: [(j.vx / w) * velocity.read.width, (-j.vy / h) * velocity.read.height, 0] });
      if (j.ink) this.#run('splat', 'dye', { ...splat, uBase: dye.read, uRadius: spread * 0.8, uValue: [j.ink, 0, 0] });
    }
  }

  /** Giữ đám mực che đúng khung đáp án. */
  #hold(time: number): void {
    if (!this.cover) {
      this.#amount = 0;
      return;
    }
    this.#calm = 0;
    this.#amount = Math.min(1, this.#amount + time * 2.6);
    const { x, y, width, height } = this.cover;
    const [w, h] = [this.#width, this.#height];
    this.#run('hold', 'dye', {
      uBase: this.#fields.dye.read, uTime: this.#time, uAmount: this.#amount * 0.95, uAspect: w / h, uOutside: 0.16 ** time, uInside: 0.8 ** time,
      uBox: [(x + width / 2) / w, 1 - (y + height / 2) / h, width / 2 / w, height / 2 / h],
    });
  }
}
