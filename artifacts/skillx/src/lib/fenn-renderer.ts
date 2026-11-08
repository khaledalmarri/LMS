/** Composite the packed video on the GPU, avoiding per-frame pixel readbacks. */
export function fennRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const shaders: WebGLShader[] = [];
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("Fenn shader unavailable");
    shaders.push(shader);
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, "attribute vec2 p; varying vec2 uv; void main(){uv=(p+1.0)*0.5;gl_Position=vec4(p,0.,1.);}"));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D video;
    uniform vec2 halfTexel;
    void main() {
      // Do not interpolate across the seam between color and the white matte.
      float y = clamp(uv.y, halfTexel.y, 1.0 - halfTexel.y);
      float cx = clamp(uv.x * 0.5, halfTexel.x, 0.5 - halfTexel.x);
      float ax = clamp(0.5 + uv.x * 0.5, 0.5 + halfTexel.x, 1.0 - halfTexel.x);
      vec3 color = texture2D(video, vec2(cx, y)).rgb;
      float alpha = texture2D(video, vec2(ax, y)).r;
      // Remove near-transparent codec noise while retaining soft fur edges.
      alpha = smoothstep(0.025, 0.98, alpha);
      // Explicit premultiplication is consistent across Safari compositors.
      gl_FragColor = vec4(color * alpha, alpha);
    }
  `));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const halfTexel = gl.getUniformLocation(program, "halfTexel");
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.viewport(0,0,canvas.width,canvas.height);
  return {
    draw(video: HTMLVideoElement) {
      gl.uniform2f(halfTexel, 0.5 / video.videoWidth, 0.5 / video.videoHeight);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    },
    dispose() { gl.deleteTexture(texture); gl.deleteBuffer(buffer); gl.deleteProgram(program); shaders.forEach(s=>gl.deleteShader(s)); },
  };
}
