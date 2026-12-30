const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl', { antialias: true });

const VS = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec3 aCol;
  uniform mat4 uProj;
  uniform mat4 uView;
  uniform mat4 uModel;
  varying vec3 vCol;
  varying float vDist;
  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vec4 vp = uView * wp;
    gl_Position = uProj * vp;
    vec3 n = normalize(mat3(uModel) * aNorm);
    float light = max(0.4, dot(n, normalize(vec3(0.5, 0.85, 0.4))));
    vCol = aCol * light;
    vDist = -vp.z;
  }
`;

const FS = `
  precision mediump float;
  varying vec3 vCol;
  varying float vDist;
  uniform vec3 uSky;
  void main() {
    float fog = clamp((vDist - 35.0) / 140.0, 0.0, 1.0);
    gl_FragColor = vec4(mix(vCol, uSky, fog), 1.0);
  }
`;

function compileShader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

const prog = gl.createProgram();
gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VS));
gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(prog);
gl.useProgram(prog);

const locPos = gl.getAttribLocation(prog, 'aPos');
const locNorm = gl.getAttribLocation(prog, 'aNorm');
const locCol = gl.getAttribLocation(prog, 'aCol');
const uProj = gl.getUniformLocation(prog, 'uProj');
const uView = gl.getUniformLocation(prog, 'uView');
const uModel = gl.getUniformLocation(prog, 'uModel');
const uSky = gl.getUniformLocation(prog, 'uSky');

gl.enable(gl.DEPTH_TEST);

function mat4Identity() {
  return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
}

function mat4Perspective(fov, asp, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return new Float32Array([
    f/asp,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0
  ]);
}

function mat4Transform(x, y, z, sx, sy, sz, ry = 0, rx = 0) {
  const cy = Math.cos(ry), sy1 = Math.sin(ry);
  const cx = Math.cos(rx), sx1 = Math.sin(rx);
  return new Float32Array([
    cy*sx, sy1*sx1*sx, -sy1*cx*sx, 0,
    0, cx*sy, sx1*sy, 0,
    sy1*sz, -cy*sx1*sz, cy*cx*sz, 0,
    x, y, z, 1
  ]);
}

function mat4View(px, py, pz, yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  const r00 = cy, r01 = 0, r02 = -sy;
  const r10 = sy*sx, r11 = cx, r12 = cy*sx;
  const r20 = sy*cx, r21 = -sx, r22 = cy*cx;
  return new Float32Array([
    r00, r10, r20, 0,
    r01, r11, r21, 0,
    r02, r12, r22, 0,
    -(r00*px + r01*py + r02*pz),
    -(r10*px + r11*py + r12*pz),
    -(r20*px + r21*py + r22*pz),
    1
  ]);
}

const CUBE_VERTS = new Float32Array([
  -0.5,-0.5, 0.5, 0,0,1,  0.5,-0.5, 0.5, 0,0,1,  0.5, 0.5, 0.5, 0,0,1, -0.5,-0.5, 0.5, 0,0,1,  0.5, 0.5, 0.5, 0,0,1, -0.5, 0.5, 0.5, 0,0,1,
   0.5,-0.5,-0.5, 0,0,-1,-0.5,-0.5,-0.5, 0,0,-1,-0.5, 0.5,-0.5, 0,0,-1, 0.5,-0.5,-0.5, 0,0,-1,-0.5, 0.5,-0.5, 0,0,-1, 0.5, 0.5,-0.5, 0,0,-1,
  -0.5, 0.5, 0.5, 0,1,0,  0.5, 0.5, 0.5, 0,1,0,  0.5, 0.5,-0.5, 0,1,0, -0.5, 0.5, 0.5, 0,1,0,  0.5, 0.5,-0.5, 0,1,0, -0.5, 0.5,-0.5, 0,1,0,
  -0.5,-0.5,-0.5, 0,-1,0, 0.5,-0.5,-0.5, 0,-1,0, 0.5,-0.5, 0.5, 0,-1,0,-0.5,-0.5,-0.5, 0,-1,0, 0.5,-0.5, 0.5, 0,-1,0,-0.5,-0.5, 0.5, 0,-1,0,
   0.5,-0.5, 0.5, 1,0,0,  0.5,-0.5,-0.5, 1,0,0,  0.5, 0.5,-0.5, 1,0,0,  0.5,-0.5, 0.5, 1,0,0,  0.5, 0.5,-0.5, 1,0,0,  0.5, 0.5, 0.5, 1,0,0,
  -0.5,-0.5,-0.5,-1,0,0, -0.5,-0.5, 0.5,-1,0,0, -0.5, 0.5, 0.5,-1,0,0, -0.5,-0.5,-0.5,-1,0,0, -0.5, 0.5, 0.5,-1,0,0, -0.5, 0.5,-0.5,-1,0,0
]);

const cubeBuf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
gl.bufferData(gl.ARRAY_BUFFER, CUBE_VERTS, gl.STATIC_DRAW);
gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, 24, 0);
gl.enableVertexAttribArray(locPos);
gl.vertexAttribPointer(locNorm, 3, gl.FLOAT, false, 24, 12);
gl.enableVertexAttribArray(locNorm);

function drawBox(x, y, z, w, h, d, rgb, ry = 0, rx = 0) {
  gl.vertexAttrib3f(locCol, rgb[0], rgb[1], rgb[2]);
  gl.uniformMatrix4fv(uModel, false, mat4Transform(x, y, z, w, h, d, ry, rx));
  gl.drawArrays(gl.TRIANGLES, 0, 36);
}

// Детализированная 3D-модель бойца (ноги с анимацией шага, торс, бронежилет, голова, шлем/бандана, винтовка)
function drawSoldierModel(x, z, yaw, team, stepPhase) {
  const isT = team === 'T';
  const pantsCol = isT ? [0.22, 0.20, 0.18] : [0.14, 0.22, 0.34];
  const shirtCol = isT ? [0.68, 0.26, 0.20] : [0.20, 0.42, 0.70];
  const vestCol  = isT ? [0.28, 0.26, 0.24] : [0.12, 0.18, 0.28];
  const headCol  = isT ? [0.18, 0.18, 0.18] : [0.15, 0.28, 0.45];

  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  const swing = Math.sin(stepPhase) * 0.22;

  // Левая и правая ноги
  drawBox(x - cosY * 0.2 + sinY * swing, 0.42, z + sinY * 0.2 + cosY * swing, 0.26, 0.84, 0.28, pantsCol, yaw);
  drawBox(x + cosY * 0.2 - sinY * swing, 0.42, z - sinY * 0.2 - cosY * swing, 0.26, 0.84, 0.28, pantsCol, yaw);

  // Торс и тактический бронежилет
  drawBox(x, 1.25, z, 0.74, 0.84, 0.42, shirtCol, yaw);
  drawBox(x, 1.28, z, 0.78, 0.65, 0.48, vestCol, yaw);

  // Голова и шлем/маска
  drawBox(x, 1.95, z, 0.44, 0.44, 0.44, [0.95, 0.78, 0.64], yaw);
  drawBox(x, 2.04, z, 0.48, 0.28, 0.48, headCol, yaw);

  // Оружие в руках
  const gx = x + sinY * 0.42 - cosY * 0.28;
  const gz = z + cosY * 0.42 + sinY * 0.28;
  drawBox(gx, 1.32, gz, 0.10, 0.14, 0.78, [0.12, 0.12, 0.14], yaw);
}

// Детализированная 3D-модель оружия от первого лица
function drawFirstPersonWeapon(w, skinCol, bobX, bobY, recoil) {
  gl.uniformMatrix4fv(uView, false, mat4Identity());
  const mainCol = skinCol || w.col;
  const gx = 0.28 + bobX;
  const gy = -0.24 - bobY + recoil * 0.25;
  const gz = -0.55 + recoil;

  // Ствольная коробка
  drawBox(gx, gy, gz, 0.10, 0.12, 0.50, mainCol, 0, recoil);
  // Ствол и дульный тормоз
  drawBox(gx, gy + 0.03, gz - 0.36, 0.035, 0.035, 0.36, [0.14, 0.14, 0.16], 0, recoil);
  // Магазин
  drawBox(gx, gy - 0.11, gz - 0.04, 0.06, 0.16, 0.10, [0.18, 0.18, 0.20], 0, recoil - 0.25);
  // Приклад
  drawBox(gx, gy - 0.03, gz + 0.30, 0.07, 0.10, 0.22, [0.25, 0.18, 0.12], 0, recoil);
  // Прицел для AWP
  if (w.scope) {
    drawBox(gx, gy + 0.10, gz - 0.05, 0.055, 0.055, 0.30, [0.08, 0.08, 0.10], 0, recoil);
  }
}

