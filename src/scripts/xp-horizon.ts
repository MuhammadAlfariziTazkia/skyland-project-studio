// The ambient horizon behind the Experimental hero: night sky, the curve of a horizon with a thin aurora rim
// that breathes slowly, faint aurora above it and sparse still stars. Raw WebGL, one fragment shader, no
// library. Rendered at half resolution and 30fps, paused offscreen and in background tabs. The CSS in
// experimental.css draws a still version underneath, so a failure here only means the canvas never fades in.

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;uniform float hz;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
void main(){
vec2 uv=gl_FragCoord.xy/r;float asp=r.x/r.y;
vec2 p=vec2((uv.x-.5)*asp,uv.y);
vec3 col=mix(vec3(.020,.027,.051),vec3(.035,.047,.094),pow(uv.y,1.4));
float hw=max(asp,1.)*.5;float R=(hw*hw+.0144)/.24;
float d=length(p-vec2(.08*asp,hz-R))-R;
vec3 au=mix(vec3(.486,.831,1.),vec3(.651,.545,1.),clamp(uv.x+.12*sin(t*.05),0.,1.));
float breath=.88+.12*sin(t*.45);
float up=max(d,0.);
col+=au*exp(-up*9.)*.20*breath;
float a=n(vec2(p.x*2.1+t*.025,d*2.6-t*.015))*n(vec2(p.x*4.3-t*.02,d*5.));
col+=au*smoothstep(.18,.6,a)*exp(-up*3.2)*step(0.,d)*.22*breath;
vec2 g=p*150.;vec2 c=floor(g);float s=h(c);
float st=smoothstep(.2,0.,length(fract(g)-.5))*step(.9965,s)*(s-.9965)*260.;
col+=vec3(.85,.9,1.)*st*smoothstep(.02,.3,d);
float below=smoothstep(.002,-.004,d);
col=mix(col,vec3(.012,.016,.031)+au*exp(d*26.)*.07,below);
col+=au*exp(-abs(d)*340.)*.9*breath;
col*=1.-.35*pow(length(uv-vec2(.5,.55)),2.);
col+=(h(gl_FragCoord.xy+fract(t))-.5)/255.;
gl_FragColor=vec4(col,1.);}`;

export function startHorizon(canvas: HTMLCanvasElement, opts: { still: boolean }): { stop(): void } {
  const noop = { stop() {} };
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return noop;

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const fs = shader(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return noop;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return noop;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, 'r');
  const uTime = gl.getUniformLocation(prog, 't');
  const uHz = gl.getUniformLocation(prog, 'hz');

  // Half resolution is invisible on a soft gradient and quarters the fragment cost.
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5) * 0.5;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(uRes, w, h);
    // Same line as the CSS arc: --horizon px above the bottom edge (experimental.css).
    const hz = parseFloat(getComputedStyle(canvas).getPropertyValue('--horizon')) || 104;
    gl.uniform1f(uHz, Math.min(0.5, hz / Math.max(1, canvas.clientHeight)));
  };

  const t0 = performance.now() - 20000 * Math.random();
  const draw = (now: number) => {
    gl.uniform1f(uTime, (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let raf = 0;
  let last = 0;
  let visible = true;
  let stopped = false;
  const loop = (now: number) => {
    raf = 0;
    if (stopped || !visible || document.hidden) return;
    if (now - last >= 33) {
      last = now;
      draw(now);
    }
    raf = requestAnimationFrame(loop);
  };
  const run = () => { if (!raf && !opts.still) raf = requestAnimationFrame(loop); };

  const ro = new ResizeObserver(() => { resize(); draw(performance.now()); });
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); });
  io.observe(canvas);
  const onVis = () => { if (!document.hidden) run(); };
  document.addEventListener('visibilitychange', onVis);

  resize();
  draw(performance.now());
  canvas.classList.add('gl-on');
  run();

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.classList.remove('gl-on');
    },
  };
}
