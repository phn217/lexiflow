/** Nền trời và biển, vẽ trên card đồ hoạ. Máy nào không có thì dùng bản vẽ tay đơn giản hơn. */
import { css, type Day, type Rgb } from './day.ts';
import { drawLand, LAND } from './land.ts';
import { FRAGMENT, VERTEX } from './water.glsl.ts';
import { randomFrom, waveAt } from './waves.ts';

/** Máy quay đang nhìn gì, mọi số đo tính bằng điểm ảnh trên màn hình. */
export interface View {
  time: number;
  /** Mặt nước và đường chân trời cách nhau `band`. */
  sea: number;
  band: number;
  /** Xuống sâu bấy nhiêu thì nước sẫm hẳn. */
  deep: number;
  skyHeight: number;
  /** Đáy cát. */
  floor: number;
  sun: [x: number, y: number, r: number];
  moon: [x: number, y: number, r: number];
  /** [x, đèn cao hơn mặt nước, độ xoè, độ sáng]. */
  boat: [number, number, number, number];
  /** Đèn soi theo con trỏ: [x, y, độ sáng]. */
  torch: [number, number, number];
  /** Bề ngang và chiều cao của dải đảo. */
  land: [number, number];
}

export interface Backdrop {
  resize(width: number, height: number, scale: number): void;
  draw(view: View, day: Day): void;
  /** Trả lại card đồ hoạ khi chỉ cần vẽ một lần. */
  release?(): void;
}

export class Water implements Backdrop {
  readonly #canvas: HTMLCanvasElement;
  readonly #gl: WebGL2RenderingContext;
  readonly #program: WebGLProgram;
  readonly #places = new Map<string, WebGLUniformLocation | null>();
  #width = 1;
  #height = 1;

  constructor(canvas: HTMLCanvasElement) {
    // Vẽ bằng CPU thì giật cả trang, thà để bản đơn giản.
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error('Máy này không bật WebGL2');
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Không dựng được shader');
    gl.useProgram(program);
    [this.#canvas, this.#gl, this.#program] = [canvas, gl, program];

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);

    const random = randomFrom(20260101);
    this.#texture(0, 256, 256, Uint8Array.from({ length: 256 * 256 * 4 }, () => random() * 256));
    this.#texture(1, LAND.width, LAND.height, new Uint8Array(drawLand().data.buffer));
    gl.uniform1i(this.#place('uNoise'), 0);
    gl.uniform1i(this.#place('uLandMap'), 1);
  }

  #texture(unit: 0 | 1, width: number, height: number, data: Uint8Array): void {
    const gl = this.#gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, unit ? gl.CLAMP_TO_EDGE : gl.REPEAT);
  }

  #place(name: string): WebGLUniformLocation | null {
    if (!this.#places.has(name)) this.#places.set(name, this.#gl.getUniformLocation(this.#program, name));
    return this.#places.get(name)!;
  }

  release(): void {
    this.#gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  resize(width: number, height: number, scale: number): void {
    [this.#width, this.#height] = [width, height];
    this.#canvas.width = Math.round(width * scale);
    this.#canvas.height = Math.round(height * scale);
    this.#gl.viewport(0, 0, this.#canvas.width, this.#canvas.height);
  }

  draw(view: View, day: Day): void {
    const gl = this.#gl;
    const numbers = { uScale: this.#canvas.width / this.#width, uTime: view.time, uSea: view.sea, uDeep: view.deep, uBand: view.band, uSkyHeight: view.skyHeight, uFloor: view.floor, uRay: day.ray, uStars: day.stars, uMoon: day.moon, uLamp: day.lamp };
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(this.#place(name), value);
    for (const [name, value] of Object.entries({ uSky: day.sky.flat(), uWater: day.water.flat(), uLand: day.land.flat(), uGlow: day.glow, uFoam: day.foam, uSun: view.sun, uMoonAt: view.moon, uTorch: view.torch })) gl.uniform3fv(this.#place(name), value);
    gl.uniform2f(this.#place('uSize'), this.#width, this.#height);
    gl.uniform2fv(this.#place('uLandSize'), view.land);
    gl.uniform4fv(this.#place('uBoat'), view.boat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** Máy không có WebGL2: trời, đảo và nước là những mảng màu phẳng, mọi thứ khác vẫn chạy. */
export class PlainWater implements Backdrop {
  readonly #c: CanvasRenderingContext2D;
  readonly #land = Object.assign(document.createElement('canvas'), LAND);
  #landHour = -1;
  #shades: Uint16Array | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.#c = canvas.getContext('2d')!;
  }

  resize(width: number, height: number): void {
    Object.assign(this.#c.canvas, { width, height });
  }

  draw(view: View, day: Day): void {
    const c = this.#c;
    const { width, height } = c.canvas;
    const horizon = view.sea - view.band;
    /** Màu chuyển dần từ `from` tới `to`, tô từ `top` cho tới quá mặt nước một chút. */
    const band = (top: number, from: number, to: number, colors: Rgb[]) => {
      const fill = c.createLinearGradient(0, from, 0, to);
      colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), css(color)));
      c.fillStyle = fill;
      c.fillRect(0, top, width, view.sea + 12 - top);
    };
    band(0, horizon - view.skyHeight, horizon, day.sky);
    const [x, y, r] = day.sun < 1.03 ? view.sun : view.moon;
    c.fillStyle = css(day.glow);
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    const [wide, tall] = view.land;
    for (let left = 0; left < width; left += wide) c.drawImage(this.#islands(day), left, horizon - tall, wide, tall);
    band(horizon, horizon, view.sea + 12, [day.sky[3]!, day.water[0]!]);

    const top = (px: number) => view.sea + waveAt(px, view.time);
    const water = c.createLinearGradient(0, view.sea, 0, view.sea + view.deep);
    day.water.forEach((color, i) => water.addColorStop([0, 0.13, 0.72, 1][i]!, css(color)));
    c.fillStyle = water;
    c.strokeStyle = css(day.foam, 0.8);
    c.lineWidth = 2;
    c.beginPath();
    for (let px = 0; px <= width + 12; px += 12) c.lineTo(px, top(px));
    c.stroke();
    c.lineTo(width, height);
    c.lineTo(0, height);
    c.fill();
  }

  /** Dãy đảo đã nhuộm màu giờ này. Hình chỉ dựng một lần, đổi giờ thì tra lại bảng màu: lúc mặt trời đang chạy, khung nào cũng phải nhuộm. */
  #islands(day: Day): HTMLCanvasElement {
    if (Math.abs(this.#landHour - day.hour) < 0.05) return this.#land;
    this.#landHour = day.hour;
    const shades = (this.#shades ??= shadesOf(drawLand()));
    const colors = new Uint32Array(3 * 256);
    day.land.forEach((color, layer) => {
      for (let shade = 1; shade < 256; shade++) {
        const [r, g, b] = color.map((part) => Math.min(255, part * (158 + shade * 0.4))) as Rgb;
        colors[layer * 256 + shade] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    });
    const image = new ImageData(LAND.width, LAND.height);
    const pixels = new Uint32Array(image.data.buffer);
    for (let i = 0; i < pixels.length; i++) pixels[i] = colors[shades[i]!]!;
    this.#land.getContext('2d')!.putImageData(image, 0, 0);
    return this.#land;
  }
}

/** Mỗi điểm ảnh thuộc lớp đảo nào (lớp gần che lớp xa) và sáng tới đâu, gộp thành một số để tra bảng màu. 0 là chỗ trống. */
function shadesOf({ data }: ImageData): Uint16Array {
  const shades = new Uint16Array(data.length / 4);
  for (let i = 0; i < shades.length; i++) {
    for (let layer = 2; layer >= 0 && !shades[i]; layer--) {
      const light = data[i * 4 + layer]!;
      if (light > 60) shades[i] = layer * 256 + light;
    }
  }
  return shades;
}
