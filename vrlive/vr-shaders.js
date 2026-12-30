const GOUT=`uniform float uDirect, uExpo;
vec3 lin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
vec3 acesT(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 outc(vec3 c) { return uDirect > 0.5 ? pow(acesT(c * uExpo), vec3(1.0 / 2.2)) : c; }
vec3 albc(vec3 c) { return pow(max(c, vec3(0.0)), vec3(1.5)); }`,GNOISE=`
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }`,GPOSE=`mat3 rX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
const float TAU = 6.2831853, PI1 = 3.1415927;
float flowBob(float bt) { return 0.03 * (0.5 + 0.5 * cos(TAU * bt)); }
float flowLean(float kind) { return (kind > 1.5 && kind < 2.5) ? 0.14 : 0.05; }
vec4 flowPat(float bt, float sd) { float q = bt / 8.0 + fract(sd * 0.37) * 3.0, a = mod(floor(q), 3.0); return vec4(a, mod(a + 1.0, 3.0), smoothstep(0.82, 1.0, fract(q)), fract(q) * 8.0); }
void poiP(float pat, float s, float ph, out vec2 up, out vec3 fo, out vec3 d) {
if (pat < 0.5) { float q = ph + (s < 0.0 ? PI1 : 0.0);
up = vec2(0.7 + 0.3 * sin(q), s * 0.32); fo = vec3(0.4 + 0.25 * sin(q + 1.2), 0.0, 0.0); d = vec3(0.0, cos(q), -sin(q)); }
else if (pat < 1.5) { float a = -3.0 * ph + (s < 0.0 ? 0.785 : 0.0);
up = vec2(1.3 + 0.2 * sin(ph), s * 0.1 + 0.2 * cos(ph)); fo = vec3(0.25, 0.0, 0.0); d = vec3(cos(a), sin(a), 0.0); }
else { float a = s > 0.0 ? ph : PI1 - ph;
up = vec2(1.0 + 0.12 * sin(2.0 * ph), s * 0.05); fo = vec3(1.0, -s * 0.55, 0.0); d = vec3(cos(a), sin(a), 0.0); }
}
void flowArm(float kind, float bt, float sd, float s, out vec2 up, out vec3 fo, out vec3 d) {
float ph = TAU * bt; d = vec3(0.0, 1.0, 0.0);
if (kind < 1.5) { vec4 P = flowPat(bt, sd); vec2 u1, u2; vec3 f1, f2, d1, d2; poiP(P.x, s, ph, u1, f1, d1); poiP(P.y, s, ph, u2, f2, d2);
up = mix(u1, u2, P.z); fo = mix(f1, f2, P.z); d = normalize(mix(d1, d2, P.z) + vec3(0.0, 1e-4, 0.0)); }
else if (kind < 2.5) { float q = 0.5 * ph + s;
up = vec2(1.2 + 0.18 * sin(q), s * 0.08 + 0.12 * cos(q * 1.3)); fo = vec3(0.75 + 0.25 * sin(0.5 * q + s), -s * 0.45, 0.0); }
else { vec4 P = flowPat(bt, sd);
float k = mix(P.x > 0.5 && P.x < 1.5 ? 1.0 : 0.0, P.y > 0.5 && P.y < 1.5 ? 1.0 : 0.0, P.z);
if (s > 0.0) { up = mix(vec2(2.6 + 0.12 * sin(0.5 * ph), 0.2 + 0.12 * cos(0.5 * ph)), vec2(1.35, 0.15 + 0.1 * sin(0.5 * ph)), k); fo = mix(vec3(0.2, 0.0, 0.0), vec3(1.1 + 0.15 * sin(0.5 * ph), 0.0, 0.0), k); }
else { up = vec2(0.55 + 0.2 * sin(0.5 * ph), -0.85 + 0.15 * cos(0.5 * ph)); fo = vec3(0.5, 0.0, 0.0); } }
}
vec3 handB(float s, vec2 up, vec3 fo, float H, float Wd, float lean) {
vec3 p = vec3(s * 0.2 * Wd, 0.8 * H, -0.01 * mix(1.0, Wd, 0.6)), el = vec3(s * 0.2 * Wd, 1.13 * H, 0.0), sh = vec3(s * 0.19 * Wd, 1.41 * H, 0.0), w = vec3(0.0, 0.98 * H, 0.0);
p = el + rZ(fo.z) * rY(fo.y) * rX(fo.x) * (p - el);
p = sh + rZ(up.y) * rX(up.x) * (p - sh);
return w + rX(-lean) * (p - w);
}
vec3 starB(float bt, float sd, float H, float Wd, out vec3 n) {
vec2 up; vec3 fo, d; flowArm(3.0, bt, sd, 1.0, up, fo, d);
vec3 h = handB(1.0, up, fo, H, Wd, 0.05); h.y -= flowBob(bt);
vec4 P = flowPat(bt, sd); float ph = TAU * bt;
float k = mix(P.x > 0.5 && P.x < 1.5 ? 1.0 : 0.0, P.y > 0.5 && P.y < 1.5 ? 1.0 : 0.0, P.z);
n = normalize(mix(normalize(vec3(0.18 * cos(0.5 * ph), 1.0, 0.18 * sin(0.5 * ph))), normalize(vec3(0.0, 0.45, -1.0)), k));
float u = clamp((P.w - 2.0) / 2.5, 0.0, 1.0), toss = (P.x > 1.5 && P.z < 0.01) ? 5.6 * u * (1.0 - u) : 0.0;
return h + n * 0.05 + vec3(0.0, toss, 0.0);
}`,MAIN_VS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uP, uV, uM; uniform vec4 uWind;
out vec3 vW; out vec3 vN; out vec2 vT; out vec3 vC; out float vK;
void main(){ vec4 w = uM * vec4(aP, 1.0); vN = mat3(uM) * aN;
if (uWind.x > 0.0) { if (uWind.z > 1.5) w.xz += vec2(sin(uWind.y * 1.25 + aT.x * 6.0), 0.6 * cos(uWind.y * 1.02 + aT.x * 9.0)) * aT.y * uWind.x;
else { float q = (w.x + w.z) * 2.1 - uWind.y * 2.3, k = aT.y * uWind.x; w.xyz += (normalize(vN + 1e-4) * (sin(q) + 0.45 * sin(q * 2.3 + 1.7)) + vec3(0.0, 0.12 * sin(q * 0.7), 0.0)) * k; vN += vec3(cos(q)) * k * 1.6; } }
vW = w.xyz; vT = aT; vC = vec3(1.0); vK = 0.0; gl_Position = uP * uV * w; }`,HFN=`bool bit(float f, float b) { return mod(floor(f / b), 2.0) > 0.5; }
float hitc(float x) { return max(exp(-x * 5.0), smoothstep(0.78, 1.0, x)); }
float gz(float x) { return exp(-x * x); }
vec3 gait(float f) { f = fract(f); return vec3(0.13 + 0.35 * cos(6.2831853 * (f + 0.05)), -(0.09 + 0.24 * gz((f - 0.14) / 0.08) + 0.98 * gz((f - 0.74) / 0.115)), 0.30 * (gz(f / 0.06) + gz((f - 1.0) / 0.09)) - 0.62 * gz((f - 0.62) / 0.095)); }`,MOVED=`uniform highp sampler2D uMvT; uniform vec4 uMv[32]; uniform vec4 uMvP;
bool CL = false, mvM = false, mvFar = false; ivec2 mvA, mvB; float mvFa, mvFb, mvX = 0.0, mvN = 0.0, mvW = 1.0, mvW2 = 1.0; vec2 mvO = vec2(0.0), mvL = vec2(0.0); vec4 mvUL, mvFL, mvUR, mvFR;
void mvSet(int k, float u, out ivec2 c, out float f) { vec4 m = uMv[k]; float x = fract(u) * m.y, i = min(floor(x), m.y - 1.0); c = ivec2(int(m.x + i + 0.5), int(m.x + mod(i + 1.0, m.y) + 0.5)); f = x - i; }
vec4 mvT(int j, ivec2 c, float f) { vec4 a = texelFetch(uMvT, ivec2(j + 16 * (c.x & 1), c.x >> 1), 0); if (mvFar) return a; vec4 b = texelFetch(uMvT, ivec2(j + 16 * (c.y & 1), c.y >> 1), 0); return j == 15 ? mix(a, b, f) : mix(a, dot(a, b) < 0.0 ? -b : b, f); }
vec4 qml(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
vec4 qx1(float a) { return vec4(sin(a * 0.5), 0.0, 0.0, cos(a * 0.5)); } vec4 qy1(float a) { return vec4(0.0, sin(a * 0.5), 0.0, cos(a * 0.5)); } vec4 qz1(float a) { return vec4(0.0, 0.0, sin(a * 0.5), cos(a * 0.5)); }
vec4 mvq(int j) {
int k = mvM && j > 2 ? ((j & 1) == 1 ? j + 1 : j - 1) : j; vec4 q = mvT(k, mvA, mvFa); if (mvX > 0.0) { vec4 e = mvT(k, mvB, mvFb); q = normalize(q); e = normalize(e); q = mix(q, dot(q, e) < 0.0 ? -e : e, mvX); } if (mvM) q.yz = -q.yz; q = normalize(q);
if (j >= 3 && j <= 6) { bool l = (j & 1) == 1; float o = l ? mvO.x : mvO.y; if (o > 0.0) { vec4 e = j < 5 ? (l ? mvUL : mvUR) : (l ? mvFL : mvFR); q = normalize(mix(q, dot(q, e) < 0.0 ? -e : e, o)); } }
if (j == 2 && mvN > 0.0) q = qml(q, qx1(-mvN));
if (j == 2 && mvL.y > 0.0) { vec4 e = qy1(mvL.x); q = normalize(mix(q, dot(q, e) < 0.0 ? -e : e, mvL.y)); } return q;
}
vec3 mvp() { vec3 p = mvT(15, mvA, mvFa).xyz * vec3(mvW, 1.0, mvW); if (mvX > 0.0) p = mix(p, mvT(15, mvB, mvFb).xyz * vec3(mvW2, 1.0, mvW2), mvX); return mvM ? vec3(-p.x, p.yz) : p; }
float mvUp(vec4 q) { return clamp((2.0 * (q.x * q.x + q.z * q.z) - 1.0 + 0.15) / 0.9, 0.0, 1.0); }`,HPOSE=`float seed = iA.z, fl = iD.w, H = iD.y, Wd = iD.z;
int mode = int(iC.z + 0.0001); float ph = fract(iC.z + 0.0001);
bool dj = bit(fl, 16.0), phone = bit(fl, 2.0), dance = mode == 0 || mode == 3, walk = mode == 1 || mode == 2 || mode == 11 || mode == 23 || mode == 44;
bool smoke = bit(fl, 1024.0); float sx = mod(uTime + seed * 10.0, 7.0), drag = smoke ? smoothstep(0.15, 0.5, sx) * smoothstep(1.5, 1.15, sx) : 0.0;
bool cup = mode == 2 || mode == 3 || (mode == 8 && ph < 0.55) || mode == 31 || mode == 32 || mode == 33 || mode == 34 || mode == 36 || (mode == 35 && ph >= 0.5);
bool flowM = mode >= 18 && mode <= 21; float fk = mode == 18 ? 0.0 : mode == 19 ? 1.0 : mode == 21 ? 2.0 : 3.0;
float ex = clamp((iC.x - uTime) * 0.7, 0.0, 1.0);
bool waving = uTime < iC.y;
float pr = h1(seed * 1.7);
float raise = mode == 0 ? max(smoothstep(pr - 0.12, pr + 0.12, uHype * 0.95 + uDrop * 0.25), ex * step(0.35, h1(seed * 1.3))) : 0.0;
float phoneUp = (phone && !waving && mode == 0) ? smoothstep(0.25, 0.45, uHype + 0.3 * h1(seed * 7.7) - 0.1) : 0.0;
bool show = mode != 10;
if (part == 8) show = show && bit(fl, 1.0);
if (part == 9) show = show && bit(fl, 8.0);
if (part == 7) show = show && bit(fl, 4.0) && uNight > 0.5 && mode == 0;
if (part == 5 || part == 6) show = show && phoneUp > 0.5;
if (part == 10) show = show && cup;
if (part == 11) show = show && bit(fl, 64.0);
if (part == 12) show = show && bit(fl, 128.0);
if (part == 13) show = show && bit(fl, 512.0);
if (part == 14 || part == 15) show = show && smoke;
if (part == 16) show = show && (mode == 32 || (mode == 37 && ph > 0.5));
if (part == 17) show = show && (mode == 34 || mode == 38 || (mode == 39 && ph > 0.5));
if (part == 18) show = show && mode == 33;
if (part == 19) show = show && mode == 35;
if (part == 23 || part == 24) show = show && mode >= 40 && mode <= 44;
float b = uBeat * 3.14159 + (h1(seed * 2.3) - 0.5) * 0.6;
float sq = 0.5 + 0.5 * cos(2.0 * b);
bool groove = dance && !dj; float tkA = floor(iA.w) / 31.0;
float halfT = step(0.8, h1(seed * 3.7)), lagB = (h1(seed * 2.9) - 0.5) * 0.16 + 0.03;
float bp = (uBeat - lagB) * (1.0 - 0.5 * halfT);
float kB = hitc(fract(bp)), kC = hitc(fract(bp - 0.06)), kH = hitc(fract(bp - 0.14)), kA = hitc(fract(bp - 0.1)), kA2 = hitc(fract(bp - 0.16));
float ws = (groove && mode == 0 && h1(seed * 6.3) < 0.5) ? 1.0 : 0.0;
float cs = -cos(3.14159 * bp), sideW = sign(cs) * pow(abs(cs), 0.6);
if (groove) sq = kB;
float wu = uDropAge - (iA.y + 12.0) / 10.0;
float waveK = (groove && mode == 0 && h1(seed * 1.9) > 0.15) ? smoothstep(0.0, 0.25, wu) * (1.0 - smoothstep(0.9, 1.7, wu)) : 0.0;
raise = max(raise, waveK);
float hop = waveK > 0.0 ? 0.17 * max(0.0, sin(3.14159 * clamp((wu - 0.05) / 0.5, 0.0, 1.0))) : 0.0;
float fsl = floor(uTime * 8.0), fpk = h1(seed * 13.7 + mod(fsl, 4096.0) * 1.618);
float flash = (phoneUp > 0.5 && fpk > 1.0 - (0.0025 + 0.006 * uHype + 0.035 * uDrop)) ? pow(1.0 - fract(uTime * 8.0), 2.0) : 0.0;
float energy = dance ? clamp(fract(iA.w) * (0.3 + uHype * 1.4) + ex * 0.2, 0.0, 0.3) * (mode == 3 ? 0.5 : 1.0) : 0.0;
float drop = sq * min(0.12, energy * 0.75) + (dj ? 0.04 * sq : 0.0) + ((mode >= 4 && mode <= 6) ? 0.06 : 0.0);
float jx = fract(bp);
float jump = mode == 0 ? uDrop * step(0.5, h1(seed * 4.1)) * (0.6 + 0.4 * uHype) * 4.0 * jx * (1.0 - jx) * 0.18 + hop : 0.0;
if (mode == 15) drop = 0.07 * sq; else if (flowM) drop = flowBob(uBeat); else if (mode == 16 || mode == 17 || mode == 22 || mode >= 24) drop = 0.0;
if ((mode >= 40 && mode <= 43) || mode == 45) drop = mode >= 43 ? 0.05 : 0.085;
float L = 0.42 * H, th = acos(clamp(1.0 - drop / (2.0 * L), -1.0, 1.0));
float lean = dance ? 0.04 + 0.08 * sq * (0.3 + uHype) + (dj ? 0.22 : 0.0) : 0.03;
float sway = dance ? 0.05 * sin(b * 0.5 + seed) * (0.4 + uHype) : 0.0, twist = dance ? 0.14 * sin(b * 0.5 + seed * 3.0) * (0.3 + uHype) : 0.0;
float nod = dance ? (0.06 + 0.16 * uHype) * sq + (dj ? 0.22 * sq : 0.0) : 0.0, look = (dance && !dj) ? 0.25 * sin(b * 0.125 + seed * 9.0) : 0.0;
if (groove) {
lean = 0.04 + 0.08 * kC * (0.3 + uHype);
nod = (0.05 + 0.15 * uHype) * kH + 0.03 * waveK;
sway = ws > 0.5 ? 0.045 * sideW * (0.5 + uHype) : 0.035 * sin(1.5708 * bp + seed) * (0.4 + uHype);
twist = 0.13 * sin(3.14159 * (bp - 0.35) + seed * 3.0) * (0.3 + uHype);
look = 0.22 * sin(b * 0.125 + seed * 9.0) - 0.06 * sideW * ws;
}
vec2 hipA = vec2(th), kneeA = vec2(-2.0 * th);
float hipShift = 0.0;
if (ws > 0.5) { float lf = 0.3 * (0.6 + 0.4 * uHype); vec2 fr = vec2(max(0.0, sideW), max(0.0, -sideW)) * lf;
hipA += 0.45 * fr; kneeA -= fr; hipShift = 0.045 * Wd * sideW * (0.6 + 0.4 * uHype); }
float lift = 0.0;
if (mode == 39) { float k = sin(ph * 3.14159); hipA = vec2(1.05 * k, 0.95 * k); kneeA = vec2(-1.95 * k, -1.8 * k); vec2 dl = 2.0 * L - L * (cos(hipA) + cos(hipA + kneeA)); drop = min(dl.x, dl.y); }
if (mode == 28) { hipA = vec2(1.42, 1.48); kneeA = vec2(-1.36, -1.5); vec2 dl = 2.0 * L - L * (cos(hipA) + cos(hipA + kneeA)); drop = min(dl.x, dl.y); }
float w = mode == 44 ? uTime * 6.2 * (1.0 + ph) + seed * 7.0 : 6.2831853 * ph; vec2 footA = vec2(0.0);
if (walk) {
vec3 gl = gait(w / 6.2831853), gr = gait(w / 6.2831853 + 0.5); hipA = vec2(gl.x, gr.x); kneeA = vec2(gl.y, gr.y); footA = vec2(gl.z, gr.z);
vec2 ex2 = L * (cos(hipA) + cos(hipA + kneeA)) + 0.13 * sin(max(vec2(0.0), -footA)) + 0.05 * sin(max(vec2(0.0), footA)); drop = 2.0 * L - max(ex2.x, ex2.y);
hipShift = 0.018 * sin(w);
}
float m = h1(seed * 5.3);
vec2 uL = vec2(0.1 + 0.1 * sin(b + seed), -0.12), uR = vec2(0.1 + 0.1 * sin(b + seed + 1.6), 0.12);
vec3 fL = vec3(0.25, 0.0, 0.0), fR = vec3(0.25, 0.0, 0.0);
float wr = 0.0;
if (!dance) { uL = vec2(0.05, -0.1); uR = vec2(0.05, 0.1); fL = fR = vec3(0.2, 0.0, 0.0); }
if (groove) { float aw = 0.5 + 0.5 * uHype, ab = smoothstep(0.30, 0.62, h1(seed * 12.1)), ac = smoothstep(0.2, 0.8, h1(seed * 9.7));
uL = vec2(mix(0.04, 0.12, ab) + 0.14 * kA * aw + 0.12 * sideW * ws, -0.15 - 0.10 * ac - 0.05 * kB); uR = vec2(mix(0.04, 0.12, ab) + 0.14 * kA2 * aw - 0.12 * sideW * ws, 0.15 + 0.10 * ac + 0.05 * kB);
fL = vec3(mix(0.34, 1.55, ab) + 0.36 * kA * aw, -mix(0.08, 0.50, ab), 0.0); fR = vec3(mix(0.34, 1.45, ab) + 0.36 * kA2 * aw, mix(0.08, 0.50, ab), 0.0); }
if (dj) { uL = vec2(0.5, -0.08); uR = vec2(0.5, 0.08); fL = vec3(1.1 + 0.12 * sin(2.0 * b), 0.0, 0.0); fR = vec3(1.05 + 0.12 * sin(2.0 * b + 1.0), 0.0, 0.0);
if (uDrop > 0.5) { uR = vec2(2.7, 0.15); fR = vec3(0.2, 0.0, 0.0); } }
else if (dance) {
vec2 aL = uL, aR = uR; vec3 bL = fL, bR = fR;
if (m < 0.2) { aR = vec2(2.0 + 0.45 * kA, 0.14); bR = vec3(0.1 + 1.05 * (1.0 - kA), 0.0, 0.0); }
else if (m < 0.44) { float s4 = sin(1.5708 * bp + seed), s4l = sin(1.5708 * bp + seed - 0.75);
aL = vec2(0.28, -2.62 + 0.26 * s4); aR = vec2(0.28, 2.62 + 0.26 * s4); bL = vec3(0.2 + 0.14 * kA, 0.0, 0.35 * s4l); bR = vec3(0.2 + 0.14 * kA2, 0.0, 0.35 * s4l); }
else if (m < 0.58) { float cp = hitc(fract(bp * 0.5 + 0.5));
aL = vec2(2.3, -0.36 + 0.33 * cp); aR = vec2(2.3, 0.36 - 0.33 * cp); bL = vec3(0.6 - 0.25 * cp, 0.0, 0.0); bR = bL; }
else if (m < 0.74) { float cl = 0.3 * kA; aL = vec2(0.85, 0.08); aR = vec2(0.85, -0.08); bL = vec3(1.2, -0.5 - cl, 0.0); bR = vec3(1.2, 0.5 + cl, 0.0); }
else { aR = vec2(2.55 + 0.15 * kA, 0.3); bR = vec3(0.18 + 0.24 * (1.0 - kA), 0.0, 0.0); aL = vec2(0.5 + 0.25 * kA2, -0.2); bL = vec3(1.2, 0.0, 0.0); }
uL = mix(uL, aL, raise); uR = mix(uR, aR, raise); fL = mix(fL, bL, raise); fR = mix(fR, bR, raise);
if (phoneUp > 0.0) { uR = mix(uR, vec2(1.5, 0.15), phoneUp); fR = mix(fR, vec3(0.6, 0.0, 0.0), phoneUp); }
if (tkA > 0.0) { float v = h1(seed * 8.3), rL = m < 0.2 ? 0.0 : raise, bL2 = 0.9 * sin(PI1 * rL) * tkA, bR2 = 0.9 * sin(PI1 * raise) * tkA; vec2 up2 = m >= 0.2 && m < 0.44 ? vec2(0.18 + 0.05 * sin(1.5708 * bp + seed), 2.97) : vec2(2.80, 0.10); bool hL = v < 0.62, hR = v < 0.34 || (v >= 0.62 && v < 0.82);
vec2 cu = hL ? vec2(0.12 + 0.10 * kA, -0.05) : vec2(0.03, -0.07), du = hR ? vec2(0.12 + 0.10 * kA2, 0.05) : vec2(0.10, 0.06); vec3 cf = hL ? vec3(1.80 + 0.28 * kA, -0.34, 0.0) : vec3(0.26 + 0.12 * kA, -0.10, 0.0), df = hR ? vec3(1.70 + 0.28 * kA2, 0.34, 0.0) : vec3(1.15 + 0.25 * kA2, 0.42, 0.0);
uL = mix(uL, mix(cu, vec2(up2.x, -up2.y), rL), tkA); fL = mix(fL, mix(cf, vec3(0.08 + 0.34 * (1.0 - kA), 0.0, 0.0), rL) + vec3(bL2, 0.0, 0.0), tkA);
uR = mix(uR, mix(mix(du, up2, raise), vec2(1.05, 0.05), phoneUp), tkA); fR = mix(fR, mix(mix(df, vec3(0.08 + 0.34 * (1.0 - kA2), 0.0, 0.0), raise) + vec3(bR2, 0.0, 0.0), vec3(1.75, 0.0, 0.0), phoneUp), tkA); }
if (mode == 3) {
float x = mod(uTime + seed * 10.0, 6.0), sip = smoothstep(0.0, 0.35, x) * smoothstep(1.4, 1.0, x);
uL = mix(vec2(0.45, -0.08), vec2(1.05, 0.05), sip); fL = vec3(mix(1.25, 2.1, sip), -0.78 * sip, 0.0); nod -= 0.2 * sip;
}
}
else if (walk) {
uL = vec2(0.04 - 0.36 * cos(w), -0.09); uR = vec2(0.04 + 0.36 * cos(w), 0.09); fL = vec3(0.34 - 0.16 * cos(w), 0.0, 0.0); fR = vec3(0.34 + 0.16 * cos(w), 0.0, 0.0);
if (mode == 2) { uL = vec2(0.45, -0.08); fL = vec3(1.25, 0.0, 0.0); }
if (mode == 11) { uL = vec2(1.15, -0.02); uR = vec2(1.15, 0.02); fL = fR = vec3(0.35, 0.0, 0.0); lean = 0.08; }
if (mode == 23) { uL = vec2(-0.45, -0.17); uR = vec2(-0.45, 0.17); fL = vec3(0.85, -1.68, 0.0); fR = vec3(0.85, 1.68, 0.0); lean = 0.1; nod = 0.32; }
if (mode == 44) { uR = vec2(0.45, 0.62); fR = vec3(1.15, -0.25, 0.0); wr = 1.0; uL = vec2(0.5, -0.2); fL = vec3(1.05, -0.5, 0.0); lean = 0.14; nod = 0.06; }
}
else if (mode == 4) {
float k = max(0.0, sin(uTime * 5.0 + seed * 3.0)), k2 = max(0.0, sin(uTime * 5.0 + seed * 3.0 + 2.2));
uL = vec2(0.95 + 0.5 * k, -0.12); uR = vec2(0.95 + 0.5 * k2, 0.12); fL = vec3(0.7 - 0.6 * k, 0.0, 0.0); fR = vec3(0.7 - 0.6 * k2, 0.0, 0.0);
lean = 0.2 + 0.08 * k; twist = 0.18 * sin(uTime * 3.0 + seed); nod = 0.12;
}
else if (mode == 5) { uL = vec2(1.35, 0.3); uR = vec2(1.35, -0.3); fL = vec3(0.8, -0.75, 0.0); fR = vec3(0.8, 0.75, 0.0); lean = -0.1; }
else if (mode == 6) { uL = vec2(-0.3 + 0.2 * sin(uTime * 6.0), -0.25); uR = vec2(-0.3 + 0.2 * sin(uTime * 6.0 + 2.0), 0.25); fL = fR = vec3(0.5, 0.0, 0.0); twist = 0.3 * sin(uTime * 7.0 + seed); lean = 0.1 * sin(uTime * 5.0); }
else if (mode == 7) {
float wv = uTime * 2.2 + seed * 3.0; uR = vec2(0.55 + 0.12 * sin(wv), 0.1 + 0.14 * cos(wv)); fR = vec3(0.7, 0.0, 0.0);
uL = vec2(0.35, -0.08); fL = vec3(0.45, 0.0, 0.0); lean = 0.2; nod = 0.16; look = 0.35 * sin(uTime * 0.4 + seed);
}
else if (mode == 8) { float k = sin(ph * 3.14159); uL = vec2(mix(0.45, 0.95, k), -0.08); fL = vec3(mix(1.25, 0.2, k), 0.0, 0.0); lean = 0.18 * k; nod = 0.2 * k; }
else if (mode == 9) { uL = vec2(0.35, 0.05); uR = vec2(0.35, -0.05); fL = vec3(1.55, -1.15, 0.0); fR = vec3(1.55, 1.15, 0.0); look = 0.5 * sin(uTime * 0.4 + seed * 5.0); }
else if (mode == 46) {
if (ph < 0.5) { uL = vec2(0.10, 0.02); uR = vec2(0.10, -0.02); fL = vec3(0.95, -0.62, 0.0); fR = vec3(0.95, 0.62, 0.0); lean = 0.0; nod = 0.12; }
else { float r1 = 0.09 * sin(uTime * 11.0 + seed); uL = vec2(0.52, -0.02); uR = vec2(0.52, 0.02); fL = vec3(0.92 + r1, -0.62, 0.0); fR = vec3(0.92 - r1, 0.62, 0.0); lean = 0.16; nod = 0.26; } }
else if (mode == 12) { uR = vec2(0.55 + 0.2 * sin(uTime * 3.0 + seed), 0.12); fR = vec3(1.0 + 0.35 * sin(uTime * 4.0), 0.0, 0.0); uL = vec2(0.3 + 0.15 * sin(uTime * 2.3), -0.12); fL = vec3(0.7 + 0.3 * sin(uTime * 3.1 + 1.0), 0.0, 0.0); look = 0.15 * sin(uTime * 1.3); }
else if (mode == 13) { float k = max(0.0, sin(uTime * 9.0)); uR = vec2(1.45, 0.1); fR = vec3(0.9 + 0.35 * k, 0.0, 0.0); lean = 0.05; }
else if (mode == 14) { look = 0.35 * sin(uTime * 0.6 + seed * 4.0); sway = 0.03 * sin(uTime * 1.1 + seed); }
else if (mode == 15) {
float sw = step(0.5, fract(uBeat / 8.0 + seed));
sway = 0.15 * sin(b * 0.5 + seed); twist = 0.32 * sin(b * 0.5 + seed * 2.0); lean = 0.05 + 0.08 * sq; nod = 0.12 * sq + 0.35 * uDrop * sq; look = 0.25 * sin(b * 0.25 + seed);
vec2 hiA = vec2(2.65 + 0.2 * sin(b), 0.2 + 0.25 * sin(b * 0.5)), loA = vec2(1.2 + 0.55 * sin(b + 1.0), 0.6 + 0.3 * cos(b));
vec3 hiF = vec3(0.3 + 0.3 * sin(2.0 * b), 0.0, 0.0), loF = vec3(1.1 + 0.4 * sin(b), 0.6, 0.0);
uR = mix(hiA, loA, sw); fR = mix(hiF, loF, sw); uL = mix(vec2(loA.x, -loA.y), vec2(hiA.x, -hiA.y), sw); fL = mix(vec3(loF.x, -loF.y, 0.0), hiF, sw);
if (uDrop > 0.5) { uL = vec2(2.7, -0.35); uR = vec2(2.7, 0.35); fL = fR = vec3(0.3 + 0.3 * sq, 0.0, 0.0); }
hipA += vec2(0.14, -0.14) * sin(b);
}
else if (mode == 16) {
float k = ph * 5.0, u = fract(k); int st = int(k);
if (st == 0) { uR = vec2(1.35, 0.2); fR = vec3(1.5, 0.0, 0.0); }
else if (st == 1) { uL = vec2(1.05, 0.1); uR = vec2(1.05, -0.1); fL = vec3(0.95, -0.75, 0.0); fR = vec3(0.95, 0.75, 0.0); }
else if (st == 2) { uR = vec2(1.45, -0.1); fR = vec3(0.45, 0.25, 0.0); }
else if (st == 3) { uR = vec2(0.95, -0.12); fR = vec3(0.55 + 0.14 * sin(uTime * 14.0), 0.35, 0.0); }
else { uR = vec2(0.95, -0.12); fR = vec3(0.6, 0.35, 0.0); uL = vec2(0.8 + 0.3 * u, 0.05); fL = vec3(0.9, -0.6, 0.0); }
nod = 0.1; lean = 0.06; look = 0.0;
}
else if (mode == 17) {
float hi = step(0.5, h1(seed * 8.1)) * 0.4;
uL = vec2(1.05 + hi, -0.35); uR = vec2(1.05 + hi, 0.35); fL = vec3(0.4, -1.3, 0.0); fR = vec3(0.4, 1.3, 0.0);
lean = 0.12; nod = 0.25; look = 0.45; sway = 0.06 * sin(uTime * 2.2);
}
else if (flowM) {
vec3 dd; flowArm(fk, uBeat, seed, -1.0, uL, fL, dd); flowArm(fk, uBeat, seed, 1.0, uR, fR, dd);
lean = flowLean(fk); twist = 0.0; sway = 0.0; nod = fk > 1.5 && fk < 2.5 ? 0.15 : 0.06; look = 0.0;
}
else if (mode == 22) {
uL = vec2(0.15, -0.1); uR = vec2(0.15, 0.1); fL = fR = vec3(0.35, 0.0, 0.0); nod = -0.32; lean = -0.05; sway = 0.05 * sin(uTime * 0.9 + seed);
}
else if (mode == 24) {
float k = smoothstep(0.0, 0.55, ph); uR = mix(vec2(-0.05, 0.12), vec2(0.85, 0.04), k); fR = mix(vec3(0.3, 0.0, 0.0), vec3(1.0, 0.25, 0.0), k); nod = 0.28; lean = 0.02; look = -0.1;
}
else if (mode == 25) {
float k = sin(ph * 3.14159); uL = vec2(0.35, 0.05); fL = vec3(1.55, -1.15, 0.0); uR = mix(vec2(0.3, 0.05), vec2(1.05, 0.06), k); fR = mix(vec3(1.0, 0.0, 0.0), vec3(0.3, 0.0, 0.0), k); nod = 0.12;
}
else if (mode == 26) {
float up = smoothstep(0.0, 0.25, ph) * (1.0 - smoothstep(0.62, 0.85, ph)), dn = smoothstep(0.62, 0.9, ph);
uL = vec2(0.35, 0.05); fL = vec3(1.55, -1.15, 0.0);
uR = mix(mix(vec2(0.3, 0.05), vec2(1.25, -0.12), up), vec2(0.05, 0.32), dn); fR = mix(mix(vec3(0.6, 0.0, 0.0), vec3(1.55, 0.2, 0.0), up), vec3(0.75, 0.0, 0.0), dn);
nod = mix(0.1, -0.08, up); look = -0.25 * up;
}
else if (mode == 27 || mode == 28) {
bool sit = mode == 28; float talk = sit && ph > 0.45 ? 1.0 : 0.0;
uL = sit ? vec2(0.55, -0.05) : vec2(0.35, 0.1); fL = sit ? vec3(0.45, 0.0, 0.0) : vec3(1.5, -1.1, 0.0);
uR = sit ? vec2(0.5, 0.1) : vec2(0.25, 0.08); fR = sit ? vec3(0.55, 0.0, 0.0) : vec3(0.5, 0.0, 0.0);
if (smoke) { uR = mix(sit ? vec2(0.5, -0.02) : vec2(0.42, -0.04), vec2(0.8, -0.3), drag); fR = mix(vec3(1.25, 0.0, 0.0), vec3(2.25, 0.0, 0.0), drag); }
else if (talk > 0.5) { uR = vec2(0.55 + 0.2 * sin(uTime * 3.0 + seed), 0.12); fR = vec3(1.0 + 0.35 * sin(uTime * 4.0), 0.0, 0.0); }
if (sit && !smoke && h1(seed * 9.3) < 0.45) { uL = vec2(0.25, -1.3); fL = vec3(0.3, 0.0, 0.0); }
float ex = smoke ? smoothstep(1.5, 1.9, sx) * smoothstep(3.2, 2.4, sx) : 0.0;
lean = sit ? -0.28 : 0.02; nod = -0.16 * ex + 0.04 * drag; look = 0.3 * sin(uTime * 0.35 + seed * 5.0) * (1.0 - drag); sway = sit ? 0.0 : 0.025 * sin(uTime * 0.8 + seed);
if (talk > 0.5) look += 0.12 * sin(uTime * 1.3);
}
else if (mode == 29) {
float up = smoothstep(0.0, 0.45, ph) * (1.0 - smoothstep(0.72, 1.0, ph)), slap = smoothstep(0.45, 0.55, ph) * (1.0 - smoothstep(0.55, 0.7, ph));
uR = mix(vec2(0.1, 0.1), vec2(2.35 - 0.45 * slap, 0.12), up); fR = vec3(0.25 + 0.2 * slap, 0.0, 0.0); lean = 0.04 + 0.1 * slap; nod = -0.1 * up;
}
else if (mode == 30) {
float v = h1(seed * 6.7);
if (v < 0.36) { uR = vec2(0.35, 2.25); fR = vec3(0.0, 0.0, 1.35); uL = vec2(0.2, -0.45); fL = vec3(1.5, 0.9, 0.0); }
else if (v < 0.68) { uL = vec2(0.3, -2.55); uR = vec2(0.3, 2.55); fL = fR = vec3(0.35, 0.0, 0.0); }
else { uR = vec2(0.12, 0.42); fR = vec3(1.7, -1.1, 0.0); uL = vec2(1.0, -0.9); fL = vec3(0.7, 0.0, 0.0); }
lean = 0.02; nod = -0.04; look = 0.0; twist = 0.12 * sign(v - 0.5); sway = 0.04 * sign(0.5 - v);
}
else if (mode >= 31 && mode <= 39) {
float tilt = smoothstep(0.1, 0.35, ph) * (1.0 - smoothstep(0.8, 0.95, ph));
uL = vec2(0.6, 0.25); fL = vec3(1.1, 0.0, 0.0); uR = vec2(0.1, 0.1); fR = vec3(0.25, 0.0, 0.0); lean = 0.06; nod = 0.18; look = 0.0; sway = 0.0; twist = 0.0;
if (mode == 31) {
float pull = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.88, 1.0, ph));
uL = vec2(0.95, 0.22); fL = vec3(0.75, 0.0, -0.8 * (1.0 - smoothstep(0.05, 0.8, ph)));
uR = vec2(1.38 - 0.22 * pull, 0.02); fR = vec3(0.45 + 0.25 * pull, 0.0, 0.0); nod = 0.3;
}
else if (mode == 32 || mode == 34 || (mode == 35 && ph >= 0.5)) {
float t2 = mode == 35 ? smoothstep(0.55, 0.65, ph) * (1.0 - smoothstep(0.9, 0.98, ph)) : tilt;
vec2 u2 = mode == 32 ? vec2(0.93, 0.14) : mode == 34 ? vec2(1.08, -0.28) : vec2(1.05, -0.22); vec3 f2 = mode == 32 ? vec3(1.77, 0.26, 1.60) : mode == 34 ? vec3(2.45, 0.45, 1.92) : vec3(2.30, 0.43, 1.90);
uR = mix(vec2(0.72, -0.02), u2, t2); fR = mix(vec3(1.0, 0.0, 0.0), f2, t2); nod = 0.28;
}
else if (mode == 33) { float pr = 0.08 * sin(ph * 9.42); uR = vec2(0.66, -0.2); fR = vec3(1.02 + pr, 0.55, 0.0); nod = 0.28; }
else if (mode == 35) {
float sk = sin(uTime * 17.0); uR = vec2(1.15 + 0.18 * sk, 0.12); fR = vec3(1.3, 0.35, 0.0); uL = vec2(1.1 + 0.18 * sk, 0.42); fL = vec3(1.25, -0.65, 0.0); nod = -0.02; lean = 0.02;
}
else if (mode == 36) { float k = sin(ph * 3.14159); uL = mix(vec2(0.6, 0.25), vec2(1.35, 0.08), k); fL = mix(vec3(1.1, 0.0, 0.0), vec3(0.35, 0.0, 0.0), k); lean = 0.06 + 0.14 * k; nod = 0.05; }
else if (mode == 37) {
float r1 = smoothstep(0.0, 0.45, ph), r2 = smoothstep(0.55, 1.0, ph);
uR = mix(mix(vec2(0.1, 0.1), vec2(2.45, 0.08), r1), vec2(0.72, -0.02), r2); fR = mix(mix(vec3(0.25, 0.0, 0.0), vec3(0.3, 0.0, 0.0), r1), vec3(1.0, 0.0, 0.0), r2);
uL = vec2(0.15, -0.1); fL = vec3(0.3, 0.0, 0.0); nod = -0.25 * r1 * (1.0 - r2); lean = -0.04 * r1;
}
else if (mode == 38) { float k = sin(ph * 3.14159); uR = mix(vec2(0.7, 0.0), vec2(1.3, 0.04), k); fR = mix(vec3(1.0, 0.0, 0.0), vec3(0.4, 0.0, 0.0), k); uL = vec2(0.15, -0.1); fL = vec3(0.35, 0.0, 0.0); lean = 0.05 + 0.08 * k; nod = 0.08; }
else if (mode == 39) {
float k = sin(ph * 3.14159), k1 = smoothstep(0.0, 0.45, ph) * (1.0 - smoothstep(0.55, 0.95, ph)), k2 = smoothstep(0.6, 1.0, ph);
uR = mix(mix(vec2(0.1, 0.1), vec2(0.55, 0.05), k1), vec2(0.72, -0.02), k2); fR = mix(mix(vec3(0.25, 0.0, 0.0), vec3(0.3, 0.0, 0.0), k1), vec3(1.0, 0.0, 0.0), k2);
uL = vec2(0.35 * k, -0.15); fL = vec3(0.4, 0.0, 0.0); lean = 0.42 * k; nod = 0.25 * k;
}
}
else if ((mode >= 40 && mode <= 43) || mode == 45) {
vec2 r0 = vec2(0.45, 0.62); vec3 q0 = vec3(1.15, -0.25, 0.0);
uR = r0; fR = q0; wr = 1.0; uL = vec2(0.5, -0.2); fL = vec3(1.05, -0.5, 0.0); lean = 0.15; nod = 0.08; look = 0.0; sway = 0.0; twist = 0.0;
if (mode >= 41) {
float a1 = smoothstep(0.0, 0.38, ph), a2 = smoothstep(0.38, 0.5, ph), a3 = smoothstep(0.5, 0.74, ph), a4 = smoothstep(0.74, 1.0, ph);
vec2 r1 = vec2(0.25, 1.05), r2 = vec2(0.95, 0.75), r3 = vec2(1.7, 0.1); vec3 q1 = vec3(0.55, -0.3, 0.0), q2 = vec3(0.25, 0.1, 0.0), q3 = vec3(1.3, 1.0, 0.0); float w1 = -0.62, w2 = 0.0, w3 = 0.5, c1 = 0.7, c2 = 0.15, c3 = 0.9;
if (mode == 42) { r1 = vec2(0.7, -0.48); q1 = vec3(1.35, 1.25, 0.0); w1 = 0.6; r2 = vec2(0.85, 0.12); q2 = vec3(0.45, 0.45, 0.0); w2 = 0.12; r3 = vec2(1.4, 1.1); q3 = vec3(0.2, -0.2, 0.0); w3 = -0.38; c1 = 0.9; c3 = 0.5; }
if (mode == 43 || mode == 45) { r1 = vec2(-0.8, 0.24); q1 = vec3(0.2, 0.0, 0.0); w1 = -0.35; r2 = vec2(mode == 45 ? 0.55 : 0.22, 0.18); q2 = vec3(0.25, 0.0, 0.0); r3 = vec2(mode == 45 ? 1.35 : 1.55, 0.06); q3 = vec3(mode == 45 ? 0.35 : 0.7, 0.35, 0.0); w3 = 0.3; c1 = 0.1; c2 = 0.0; c3 = 0.6;
uL = mix(vec2(0.85, -0.05), vec2(0.45, -0.2), a2); fL = mix(vec3(0.55, 0.0, 0.0), vec3(1.05, -0.5, 0.0), a3); }
uR = mix(mix(mix(mix(r0, r1, a1), r2, a2), r3, a3), r0, a4); fR = mix(mix(mix(mix(q0, q1, a1), q2, a2), q3, a3), q0, a4);
twist = mix(mix(mix(mix(0.0, w1, a1), w2, a2), w3, a3), 0.0, a4); lean = 0.15 + 0.06 * a2 * (1.0 - a4); wr = mix(mix(mix(mix(1.0, c1, a1), c2, a2), c3, a3), 1.0, a4);
}
}
if (waving && (dance || mode == 7 || mode == 9 || mode == 12 || mode == 14 || mode == 27 || mode == 28)) { uR = mix(vec2(0.25, 2.5), vec2(0.42, 0.34), tkA); fR = mix(vec3(0.3, 0.0, 0.5 * sin(uTime * 11.0)), vec3(2.25, 0.0, 0.22 * sin(uTime * 11.0)), tkA); }
if (!dance && !walk && mode != 10) lean += 0.012 * sin(uTime * 1.55 + seed * 5.0);
if (walk && mode != 23) { twist = 0.09 * cos(w); lean += 0.03; }
if ((dance || mode == 14) && !dj) { vec2 tm = uMe.xz - iA.xy; float dm = length(tm);
if (abs(iC.w - uMe.y) < 0.5 && dm < 3.4 && dm > 0.05) { float rel = atan(-tm.x, -tm.y) - iB.w; rel = atan(sin(rel), cos(rel));
float kk = smoothstep(3.4, 1.8, dm) * (1.0 - smoothstep(1.6, 2.2, abs(rel))); look = mix(look, clamp(rel, -1.0, 1.0), kk); mvL = vec2(clamp(rel, -1.0, 1.0), kk); } }
CL = uMvP.x > 0.5 && !dj && (groove || mode == 14 || mode == 12 || (mode == 28 && !smoke));
if (CL) {
mvM = h1(seed * 5.9) < 0.5; mvFar = distance(iA.xy, uMe.xz) > 8.0;
if (groove) {
float ub = uBeat - lagB * 0.7, off = floor(h1(seed * 4.7) * 32.0), sl = floor((ub + off) / 32.0), at = (ub + off) - sl * 32.0, n = bit(fl, 8192.0) ? uMvP.z : uMvP.y; sl = mod(sl, 512.0); int k = int(floor(h1(seed * 3.1 + sl * 1.7) * n));
float s0 = mod(sl + 511.0, 512.0); bool c1 = !bit(fl, 8192.0) && h1(seed * 7.7 + sl * 2.3) < 0.15, c0 = !bit(fl, 8192.0) && h1(seed * 7.7 + s0 * 2.3) < 0.15; float nd = (0.10 + 0.12 * uHype) * kH; mvW = c1 ? 0.5 : 1.0; mvN = c1 ? nd : 0.0;
if (c1) { k = 11 + int(floor(h1(seed * 3.1 + sl * 1.7) * 4.0)); mvSet(k, uTime / uMv[k].z + h1(seed * 8.8), mvA, mvFa); } else mvSet(k, ub / uMv[k].w, mvA, mvFa);
if (at < 2.0) { int k0 = c0 ? 11 + int(floor(h1(seed * 3.1 + s0 * 1.7) * 4.0)) : int(floor(h1(seed * 3.1 + s0 * 1.7) * n)); if (k0 != k) { if (c0) mvSet(k0, uTime / uMv[k0].z + h1(seed * 8.8), mvB, mvFb); else mvSet(k0, ub / uMv[k0].w, mvB, mvFb); mvX = 1.0 - smoothstep(0.0, 2.0, at); mvN = mix(mvN, c0 ? nd : 0.0, mvX); mvW2 = c0 ? 0.5 : 1.0; } }
mvO = vec2(max(raise * (m < 0.2 ? 0.0 : 1.0), tkA), max(max(raise, phoneUp), tkA)); if (mode == 3) mvO = vec2(1.0, tkA);
} else { int k = mode == 12 ? 15 : mode == 28 ? 20 + int(floor(h1(seed * 2.7) * 4.0)) : 11 + int(floor(h1(seed * 2.7) * 4.0)); mvSet(k, uTime / uMv[k].z + h1(seed * 8.8), mvA, mvFa); if (mode == 28) mvM = false;
if (mode == 12) { mvO = vec2(0.55 + 0.45 * tkA); uL = mix(uL, vec2(0.12, -0.06), tkA); fL = mix(fL, vec3(0.9, -0.3, 0.0), tkA); uR = mix(uR, vec2(0.16, 0.06), tkA); fR = mix(fR, vec3(1.35, 0.35, 0.0), tkA); }
else if (mode == 14 && tkA > 0.0) { mvO = vec2(tkA); uL = vec2(0.04, -0.07); uR = vec2(0.04, 0.07); fL = fR = vec3(0.29, 0.0, 0.0); } }
if (waving) mvO.y = 1.0;
mvUL = qml(qz1(uL.y), qx1(uL.x)); mvUR = qml(qz1(uR.y), qx1(uR.x)); mvFL = qml(qml(qz1(fL.z), qy1(fL.y)), qx1(fL.x)); mvFR = qml(qml(qz1(fR.z), qy1(fR.y)), qx1(fR.x));
}`,HROOM=`
  // make room for you, and for anyone walking through or scuffling nearby
  vec2 xz = iA.xy;
  if (dance && !dj) {
    for (int k = 0; k < 16; k++) { if (k >= uMovN) break; vec4 mv = uMov[k]; vec2 d = xz - mv.xy; float dl = length(d);
      if (abs(iC.w - mv.z) < 0.5 && dl < mv.w && dl > 0.02) xz = mv.xy + d / dl * mix(dl, mv.w, 0.85); }
    vec2 d = xz - uMe.xz; float dl = length(d);
    if (abs(iC.w - uMe.y) < 0.5 && dl < 0.5) xz = uMe.xz + (dl > 0.001 ? d / dl : vec2(1.0, 0.0)) * 0.5;
  }`,HUMAN_VS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; layout(location=6) in vec4 iD;
uniform mat4 uP, uV; uniform float uBeat, uHype, uTime, uDrop, uNight, uDropAge; uniform vec3 uMe; uniform vec3 uPal[64];
uniform vec3 uBott, uCan, uCupB, uPad;
uniform vec4 uMov[16]; uniform int uMovN;
out vec3 vW; out vec3 vN; out vec2 vT; out vec3 vC; out float vK;
float h1(float x) { x = fract(x * 0.1031); x *= x + 33.33; x *= x + x; return fract(x); }
${GPOSE}
${HFN}
${MOVED}
mat3 qm3(vec4 q) { vec3 a = q.xyz * 2.0, x = a * q.x, w = a * q.w; float yy = q.y * a.y, zz = q.z * a.z, yz = q.y * a.z; return mat3(1.0 - yy - zz, x.y + w.z, x.z - w.y, x.y - w.z, 1.0 - x.x - zz, yz + w.x, x.z + w.y, yz - w.x, 1.0 - x.x - yy); }
void main(){
int bone = int(aT.x + 0.5), part = int(aT.y + 0.5);
${HPOSE}
vec3 sc = vec3(Wd, H, mix(1.0, Wd, 0.6));
vec3 p = aP * sc, n = normalize(aN / sc);
if (bone >= 7) {
bool left = bone < 9; float side = left ? -1.0 : 1.0, ha = left ? hipA.x : hipA.y, ka = left ? kneeA.x : kneeA.y;
vec3 hip = vec3(side * 0.095 * Wd, 0.93 * H, 0.0), knee = hip - vec3(0.0, L, 0.0), ankle = knee - vec3(0.0, L, 0.0);
if (part == 4) { mat3 A = rX(-(ha + ka)); p = ankle + A * (p - ankle); n = A * n; }
if (bone == 8 || bone == 10) { mat3 K = rX(ka); p = knee + K * (p - knee); n = K * n; }
mat3 Tm = rZ(side * 0.03 - hipShift / (2.0 * L)) * rX(ha + (dance ? 0.04 * side * sin(b * 0.5 + seed) : 0.0)); p = hip + Tm * (p - hip); n = Tm * n;
} else if (CL && bone >= 3 && bone <= 6) {
int q = bone <= 4 ? 0 : 1; float side = q == 0 ? -1.0 : 1.0; vec3 sh = vec3(side * 0.175 * Wd, 1.41 * H, 0.0), el = vec3(side * 0.188 * Wd, 1.155 * H, 0.0), pel = vec3(0.0, 1.015 * H, 0.0); vec4 u4 = mvq(3 + q);
if (bone == 4 || bone == 6) { mat3 F = qm3(mvq(5 + q)); p = el + F * (p - el); n = F * n; } mat3 U = qm3(u4); p = sh + U * (p - sh); n = U * n; p += vec3(-side * 0.018, 0.045, 0.0) * mvUp(u4); mat3 S = qm3(mvq(1)); p = pel + S * (p - pel); n = S * n; S = qm3(mvq(0)); p = pel + S * (p - pel) + mvp() * H; n = S * n; drop = 0.0; hipShift = 0.0;
} else if (bone >= 1) {
if (bone == 2) { vec3 neck = vec3(0.0, 1.46 * H, 0.0); mat3 R = rY(-twist * 0.6 + look) * rX(-nod); p = neck + R * (p - neck); n = R * n; }
if (bone >= 3 && bone <= 6) {
bool left = bone <= 4; float side = left ? -1.0 : 1.0;
vec2 up = left ? uL : uR; vec3 fo = left ? fL : fR;
vec3 sh = vec3(side * 0.19 * Wd, 1.41 * H, 0.0), el = vec3(side * 0.2 * Wd, 1.13 * H, 0.0);
if (part == 23 || part == 24) { vec3 fist = vec3(0.2 * Wd, 0.79 * H, -0.01 * sc.z); mat3 Wr = rX(wr); p = fist + Wr * (p - fist); n = Wr * n; }
if (bone == 4 || bone == 6) { mat3 F = rZ(fo.z) * rY(fo.y) * rX(fo.x); p = el + F * (p - el); n = F * n; }
mat3 U = rZ(up.y) * rX(up.x); p = sh + U * (p - sh); n = U * n;
}
vec3 waist = vec3(0.0, 0.98 * H, 0.0);
mat3 S = rY(twist) * rZ(sway) * rX(-lean); p = waist + S * (p - waist); n = S * n;
}
p.y += jump - drop; p.x += hipShift;
mat3 Ry = rY(iB.w); p = Ry * p; n = Ry * n;
${HROOM}
if (!show) p = vec3(0.0, -50.0, 0.0);
vec3 wp = p + vec3(xz.x, iC.w, xz.y);
vW = wp; vN = n; vT = vec2(0.0);
vec3 col = part == 0 ? uPal[int(iB.x)] : part == 1 ? uPal[int(iB.y)] : part == 2 ? uPal[int(iB.z)] : (part == 3 || part == 9) ? uPal[int(iD.x)]
: part == 4 ? (h1(seed * 3.1) < 0.45 ? vec3(0.86) : vec3(0.12)) : part == 7 ? uPal[40 + int(mod(seed * 13.0, 6.0))]
: part == 8 ? mix(vec3(0.42, 0.3, 0.18), vec3(0.12, 0.1, 0.1), step(0.6, h1(seed * 6.1))) : part == 6 ? vec3(1.0) : part == 10 ? (bit(fl, 2048.0) ? vec3(0.95, 0.62, 0.14) : bit(fl, 4096.0) ? uCupB : vec3(0.78, 0.07, 0.08))
: part == 11 ? uPal[40 + int(mod(floor(seed * 13.0) + floor(aP.y * 44.0) * 5.0, 6.0))] : part == 12 ? uPal[40 + int(mod(floor(seed * 7.0) + 2.0, 6.0))]
: part == 13 ? vec3(0.93, 0.93, 0.95) : part == 14 ? vec3(0.9, 0.88, 0.82) : part == 15 ? vec3(1.0, 0.3, 0.06) * (0.3 + 0.7 * drag)
: part == 16 ? uBott : part == 17 ? uCan : part == 18 ? vec3(0.32, 0.72, 0.12) : part == 19 ? vec3(0.78, 0.79, 0.82)
: part == 23 ? uPad : part == 20 ? vec3(0.92, 0.88, 0.78) : part == 21 ? vec3(0.018, 0.014, 0.012) : part == 22 ? uPal[int(iD.x)] : vec3(0.1);
bool seq = (part == 0 || part == 1) && bit(fl, 256.0);
vK = part == 2 ? 1.0 : (part == 3 || part == 9) ? 2.0 : part == 4 ? 3.0 : part == 6 ? 4.0 + 0.45 * flash : (part == 5 && flash > 0.02) ? 4.0 + 0.45 * flash : part == 7 ? 5.0 : part == 10 ? 6.0 : part == 11 ? 7.0 : part == 12 ? 8.0 : seq ? 9.0 : part == 13 ? 10.0 : part == 15 ? 11.0 : part == 16 ? 12.0 : part == 17 ? 13.0 : part == 19 ? 14.0 : part == 23 ? 15.0 : (part >= 20 && part <= 22) ? 1.0 : 0.0;
float occ = mix(0.42, 1.0, smoothstep(0.05, 1.45, p.y - jump + drop));
vC = col * ((part == 6 || part == 7 || part >= 11) ? 1.0 : (0.55 + 0.45 * smoothstep(0.0, 1.0, aP.y)) * occ);
gl_Position = uP * uV * vec4(wp, 1.0);
}`,REAL_VS=`#version 300 es
precision highp float;
layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aT;
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; layout(location=6) in vec4 iD;
layout(location=7) in vec4 a0; layout(location=8) in vec4 a1; layout(location=9) in vec4 a2; layout(location=10) in vec4 aK;
uniform mat4 uP, uV; uniform float uBeat, uHype, uTime, uDrop, uNight, uDropAge; uniform vec3 uMe, uEye; uniform vec3 uPal[64];
uniform vec4 uMov[16]; uniform int uMovN; uniform vec3 uJ[8]; uniform float uHw, uPx; uniform vec4 uTop, uBot; uniform float uKeep; uniform vec3 uHairC[4]; flat out float vFade;
uniform float uHr, uFd; uniform vec4 uQ[16]; uniform vec3 uHp; uniform float uFp; uniform vec4 uSw; uniform vec4 uGc[2], uGa[2]; uniform vec2 uGk;
out vec3 vW; out vec3 vN; out vec2 vT; flat out vec4 vTint; flat out int vKd; out float vOcc; out float vAo; out vec3 vRp;
#ifndef FAR
out mat3 vR; flat out float vMi; flat out float vSd;
#endif
#ifdef SOFT
out vec4 vH; out vec4 vHk;
#endif
mat3 qm(vec4 q) { vec3 a = q.xyz * 2.0, x = a * q.x, w = a * q.w; float yy = q.y * a.y, zz = q.z * a.z, yz = q.y * a.z; return mat3(1.0 - yy - zz, x.y + w.z, x.z - w.y, x.y - w.z, 1.0 - x.x - zz, yz + w.x, x.z + w.y, yz - w.x, 1.0 - x.x - yy); }
mat3 qw(vec4 q, float k) { return qm(normalize(vec4(q.xyz * k, mix(1.0, q.w, k)))); }
float h1(float x) { x = fract(x * 0.1031); x *= x + 33.33; x *= x + x; return fract(x); }
${GPOSE}
${HFN}
${MOVED}
vec4 QQ(int j) { return uHr > 0.5 ? uQ[j] : mvq(j); }
mat3 rA(vec3 a, float t) { float c = cos(t), s = sin(t), k = 1.0 - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }
/* A hand. Every finger has its own three joints and bends at them, and the thumb goes round the other way to meet them. The joints were measured on the hands themselves: out of the palm, along the
fingers from the wrist, toward the little finger, for a forearm of 23.3 cm.
q: a spot on the hand, from the wrist. o: 1 flat, 0 at rest, -1 a fist. gc, ga: what it holds: each bone of each finger lies against it, whatever its thickness (8 to 50 mm), the fingers side by side */
const vec3 HK1[4] = vec3[4](vec3(.007, .084, -.035), vec3(.004, .088, -.006), vec3(.005, .083, .019), vec3(.009, .074, .036)), HA[4] = vec3[4](vec3(.186, 1.007, 1.012), vec3(.351, 1.074, 1.091), vec3(.418, 1.190, 1.161), vec3(.423, 1.344, 1.443)), HL[4] = vec3[4](vec3(.0326, .0225, .0177), vec3(.0320, .0273, .0203), vec3(.0295, .0269, .0188), vec3(.0219, .0200, .0147));
const vec4 HK2[4] = vec4[4](vec4(.013, .116, .032, .128), vec4(.015, .118, .039, .131), vec4(.017, .110, .042, .120), vec4(.018, .094, .0375, .0985)); const float HSH[4] = float[4](.0085, .0005, -.0045, -.0095);
mat3 arcM(vec3 a, vec3 b) { vec3 v = cross(a, b); float k = 1.0 / (1.0 + max(dot(a, b), -0.98)); return mat3(1.0 - k * (v.y * v.y + v.z * v.z), v.z + k * v.x * v.y, -v.y + k * v.x * v.z, -v.z + k * v.x * v.y, 1.0 - k * (v.x * v.x + v.z * v.z), v.x + k * v.y * v.z, v.y + k * v.x * v.z, -v.x + k * v.y * v.z, 1.0 - k * (v.x * v.x + v.y * v.y)); }
float lay(vec2 m, vec2 c, float r, float l, float e) { vec2 v = c - m; float d = max(length(v), 1e-4), a = atan(v.x, v.y); if (e < 0.0 && a < -0.6) a += 6.2832; return a + e * acos(clamp((d * d + l * l - r * r) / (2.0 * d * l), -1.0, 1.0)); }
vec3 bend(vec3 p, vec2 c, float t) { float k = cos(t), s = sin(t); vec2 d = p.xy - c; return vec3(c.x + d.x * k + d.y * s, c.y - d.x * s + d.y * k, p.z); }
vec3 handy(vec3 v, float side, float hs, float o, vec4 gc, vec4 ga, out mat3 G) {
vec3 S = vec3(-side, -1.0, 1.0), q = v * S / hs, C = gc.xyz * S / hs, ax = ga.xyz * S; if (ax.z < 0.0) ax = -ax; float r = gc.w / hs, kg = ga.w, fist = max(-o, 0.0), flat1 = max(o, 0.0); vec2 tl = clamp(ax.xy / max(ax.z, 0.3), -0.9, 0.9);
vec2 tv = vec2(q.y - .024, q.z + .030); float tt = tv.y * -.505 + tv.x * .863, la = tv.y * .863 + tv.x * .505, th = q.z < -.018 ? smoothstep(-.006, .024, tt) * (1.0 - smoothstep(.0095, .0205, la)) : 0.0;
int f = q.z < -.0215 ? 0 : q.z < .0055 ? 1 : q.z < .0280 ? 2 : 3; vec3 k1 = HK1[f], A = HA[f], L = HL[f], w, d = vec3(flat1 * -.20 + fist * .95, flat1 * -.80 + fist * .80, flat1 * -.10 + fist * .65); vec4 k2 = HK2[f]; G = mat3(1.0); vec3 p = q;
{ float m1 = (A.x + A.y) * .5, m2 = (A.y + A.z) * .5; w = vec3(smoothstep(-.012, .010, dot(q.xy - k1.xy, vec2(sin(A.x), cos(A.x)))) * (1.0 - th), smoothstep(-.006, .006, dot(q.xy - k2.xy, vec2(sin(m1), cos(m1)))), smoothstep(-.005, .005, dot(q.xy - k2.zw, vec2(sin(m2), cos(m2))))); }
if (w.x > 0.001) {
if (kg > 0.001) { vec2 c = C.xy + tl * (k1.z - C.z); float R = r + .0085, a1 = clamp(lay(k1.xy, c, R, L.x, -1.0), 0.05, 1.75); vec2 j = k1.xy + L.x * vec2(sin(a1), cos(a1)); float a2 = clamp(lay(j, c, R, L.y, -1.0), a1, a1 + 1.75); j += L.y * vec2(sin(a2), cos(a2)); float a3 = clamp(lay(j, c, R, L.z, -1.0), a2, a2 + 1.25); vec3 g = vec3(a1, a2, a3) - A; d = mix(d, vec3(g.x, g.y - g.x, g.z - g.y), kg); }
w.y *= step(0.001, w.x); w.z *= w.y; p = bend(p, k2.zw, d.z * w.z); p = bend(p, k2.xy, d.y * w.y); p = bend(p, k1.xy, d.x * w.x); p.z += HSH[f] * w.x * (.35 + .65 * w.y) * max(kg, fist); float t = -side * dot(d, w), c = cos(t), s = sin(t); G = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
float kt = max(kg, fist * .85); if (th * kt > 0.001) {
const vec3 B = vec3(.012, .024, -.030), T1 = vec3(.030, .053, -.052), T2 = vec3(.044, .072, -.060), T3 = vec3(.057, .088, -.067); float zt = -.050, R = mix(.0150, r, kg) + .0095; vec2 c = mix(vec2(.0355, .066), C.xy + tl * (zt - C.z), kg); float l1 = length(T1 - B), l2 = length(T2 - T1), l3 = length(T3 - T2), h1 = sqrt(l1 * l1 - (zt - B.z) * (zt - B.z));
float a1 = min(lay(B.xy, c, R, h1, 1.0), 1.75); vec3 p1 = vec3(B.xy + h1 * vec2(sin(a1), cos(a1)), zt); float a2 = clamp(lay(p1.xy, c, R, l2, 1.0), a1 - 1.2, a1 + 0.1); vec3 d2 = vec3(sin(a2), cos(a2), 0.0), p2 = p1 + l2 * d2; float a3 = clamp(lay(p2.xy, c, R, l3, 1.0), a2 - 1.2, a2 + 0.1);
mat3 M1 = arcM((T1 - B) / l1, (p1 - B) / l1), M2 = arcM((T2 - T1) / l2, d2), M3 = arcM((T3 - T2) / l3, vec3(sin(a3), cos(a3), 0.0)); float g1 = smoothstep(-.008, .008, dot(q - T1, normalize(T2 - B))), g2 = smoothstep(-.006, .006, dot(q - T2, normalize(T3 - T1)));
vec3 t = mix(B + M1 * (q - B), mix(p1 + M2 * (q - T1), p2 + M3 * (q - T2), g2), g1); mat3 M = M1 * (1.0 - g1) + (M2 * (1.0 - g2) + M3 * g2) * g1; float m = th * kt; p = mix(p, t, m); mat3 X = mat3(S.x, 0.0, 0.0, 0.0, S.y, 0.0, 0.0, 0.0, S.z); M = X * M * X; G = G * (1.0 - m) + M * m; }
return p * S * hs;
}
/* Whatever hangs over both legs (a dress, a skirt, a coat, a long tee: realDrape in real.js marks it) isn't glued to them. Every spot of it could go with the right leg, with the left one, or
just hang there, and it goes with whichever pushes it out the farthest. So the cloth goes round both legs like a band, tight between them when you stride, and a leg never comes through it.
sl: how far off the leg this spot hangs when you stand still; wt, kw: how much it's part of the hip and of the knee */
vec3 drape(vec3 p, float sl, mat3 HR, mat3 HL, mat3 KR, mat3 KL, vec3 hp, vec3 kn, vec3 an, vec4 sw, out mat3 R) {
vec2 ax = p.y > kn.y ? mix(hp.xz, kn.xz, clamp((hp.y - p.y) / (hp.y - kn.y), 0.0, 1.0)) : mix(kn.xz, an.xz, clamp((kn.y - p.y) / (kn.y - an.y), 0.0, 1.0));
float ez = smoothstep(0.02, 0.09, sl); vec2 q = mix(vec2(sign(p.x) * max(abs(p.x) - ax.x, 0.0), p.z - ax.y), vec2(p.x * 0.75, p.z - ax.y), ez); float l = length(q); vec3 d = l > 1e-4 ? vec3(q.x, 0.0, q.y) / l : vec3(0.0, 0.0, -1.0), m = vec3(-1.0, 1.0, 1.0), e = p - d * sl, hl = hp * m, kl = kn * m;
mat3 RR = HR * KR, RL = HL * KL; vec3 a = hp + HR * (kn + KR * (e - kn) - hp), b = hl + HL * (kl + KL * (e - kl) - hl), kR = hp + HR * (kn - hp) - kn, kL = hl + HL * (kl - hl) - kl;
float up = (hp.y - kn.y), dn = min((kR.y + kn.y - hp.y) / up, (kL.y + kn.y - hp.y) / up), hang = smoothstep(-0.30, -0.70, dn), h = clamp((hp.y + 0.10 - p.y) / 0.62, 0.0, 1.5), lo = 0.2 + 0.8 * smoothstep(0.01, 0.07, sl);
vec3 c = p + d * max(max(dot(kR, d), dot(kL, d)), 0.0) * smoothstep(kn.y + 0.16, kn.y - 0.06, p.y); { float t = -sw.w * h * lo, cs = cos(t), sn = sin(t); c.xz = vec2(c.x * cs + c.z * sn, c.z * cs - c.x * sn); c += (vec3(sw.x, 0.0, sw.y) * h * h + d * sw.z * h) * lo; c.y += abs(sw.z) * 0.35 * h * h * lo; }
{ float f = 0.8 * hang * ez; a.y = mix(a.y, p.y, f); b.y = mix(b.y, p.y, f); }
vec3 o = normalize(RR * d + RL * d + d * (0.6 * hang)); float sR = dot(a, o), sL = dot(b, o), s0 = dot(c, o) - 9.0 * (1.0 - hang), mx = max(max(sR, sL), s0); vec3 w = exp((vec3(sR, sL, s0) - mx) / (0.028 + 0.09 * ez)); w /= w.x + w.y + w.z;
vec3 g = a * w.x + b * w.y + c * w.z; R = RR * w.x + RL * w.y + mat3(1.0) * w.z; return g + o * (mx - dot(g, o) + 0.055 * (w.x * (1.0 - KR[1][1]) + w.y * (1.0 - KL[1][1])) + clamp(length(kR.xz - kL.xz) * 4.0, 0.0, 1.0) * (0.016 * (1.0 - ez) * smoothstep(kn.y + 0.12, kn.y - 0.12, p.y) + 0.06 * smoothstep(0.34, 0.14, p.y)));
}
const vec3 WEAR[14] = vec3[14](vec3(.93, .92, .90), vec3(.05, .05, .055), vec3(.52, .06, .12), vec3(.10, .18, .44), vec3(.12, .32, .20), vec3(.28, .38, .56), vec3(.36, .37, .40), vec3(.08, .34, .72), vec3(.42, .20, .58), vec3(.88, .24, .56), vec3(.08, .46, .50), vec3(.62, .82, .94), vec3(.20, .08, .30), vec3(.90, .74, .10));
void main(){
int part = 0;
#ifndef SOFT
if (int(aP.w + 0.5) == 2) { gl_Position = vec4(0.0, 0.0, -9.0, 1.0); return; }
#endif
${HPOSE}
if (mode == 10) { gl_Position = vec4(0.0, 0.0, -9.0, 1.0); return; }
vRp = aP.xyz; float kd = aP.w, mi = 1.0; vKd = int(kd + 0.5); if (vKd > 31) { vKd &= 15; mi = 0.0; } else if (vKd > 15) { vKd -= 16; mi = -1.0; }
#ifndef FAR
vMi = mi; vSd = seed;
#endif
vec3 sc = vec3(Wd, H, mix(1.0, Wd, 0.6)), p = aP.xyz * sc, n = aN.xyz, hn = aK.xyz; float side = aP.x < 0.0 ? -1.0 : 1.0; mat3 R = mat3(1.0); vec3 mr = vec3(side, 1.0, 1.0) * sc;
if (vKd != 2) { float bt = fract(uTime * 0.23 + h1(seed * 3.3)), bl = smoothstep(0.0, 0.012, bt) * smoothstep(0.045, 0.022, bt); if (mode == 22) bl = 1.0; p += aK.xyz * 0.02 * bl; }
else { float sw = aT.y * aT.y * smoothstep(1.62, 1.3, aP.y); p.x += sw * (0.05 * sin(b * 0.5 + seed * 3.0 - 0.7) * (dance ? 0.4 + uHype : 0.12) - twist * 0.04); p.z -= sw * lean * 0.05; }
if (uFp > 0.5 && a2.x > 0.30) p = uJ[0] * sc + vec3(0.0, -0.012, 0.0);
if (uHr > 0.5 || CL) {
int s = side < 0.0 ? 0 : 1; vec4 q15 = uQ[15], qU = a0.x > 0.002 ? QQ(3 + s) : vec4(0.0, 0.0, 0.0, 1.0); if (CL && uHr < 0.5) { q15 = vec4(0.0, 0.0, mode == 3 ? -0.45 : dance ? -0.3 : 0.0, dance ? (bit(fl, 4.0) && uNight > 0.5 ? -0.85 : -0.3) : 0.0); if (a0.x > 0.002) { float up = mvUp(qU); q15.xy = vec2(up); } }
if (a0.x > 0.002) { vec3 sh = uJ[1] * mr, el = uJ[2] * mr, wp0 = uJ[3] * mr; float rs = s == 0 ? q15.x : q15.y;
/* A hand that holds something closes round it (handy, above). uGc: the middle of what's held, from the wrist, and how thick it is; uGa: which way it runs, and how far the fingers have closed;
uGk: how firmly nothing of the hand may be inside it. */
if (a0.z > 0.5 && vKd != 2) { float o = s == 0 ? q15.z : q15.w; vec4 gc = uGc[s], ga = uGa[s]; float gp = s == 0 ? uGk.x : uGk.y, hs = length((uJ[2] - uJ[3]) * sc) / 0.233; mat3 G; p = wp0 + handy(p - wp0, side, hs, o, gc, ga, G); R = G * R;
if (gp > 0.001) { vec3 gd = p - wp0 - gc.xyz, gq = gd - ga.xyz * dot(gd, ga.xyz); float gl2 = length(gq); vec3 ge = gq / max(gl2, 1e-5); float lim = gc.w + 0.0010 + 0.012 * hs * clamp(0.5 + 0.5 * dot(R * n, ge), 0.0, 1.0); if (gl2 < lim) p += ge * (lim - gl2) * gp; } }
if (a0.z > 0.002) { mat3 K = qw(QQ(7 + s), a0.z); p = wp0 + K * (p - wp0); R = K * R; }
if (a0.y > 0.002) { mat3 F = qw(QQ(5 + s), a0.y); p = el + F * (p - el); R = F * R; }
mat3 U = qw(qU, a0.x); p = sh + U * (p - sh); R = U * R; p += vec3(-side * 0.018, 0.045, 0.0) * rs * a0.x; }
float wt = vKd == 2 ? 0.0 : a1.x + a1.y;
if (wt > 0.002 && aK.w > 0.004) { float kw = a1.z + a1.w; mat3 D; p = drape(p, (aK.w * 127.0 - 1.0) / 504.0, qw(QQ(10), wt), qw(QQ(9), wt), qw(QQ(12), kw), qw(QQ(11), kw), uJ[4] * sc, uJ[5] * sc, uJ[6] * sc, (uHr > 0.5 ? uSw : dance ? vec4(0.0, 0.0, 0.015, 0.0) : vec4(0.0)), D); R = D * R; }
else if (wt > 0.002) { float wR = a1.x, wL = a1.y, kr = a1.z, kl = a1.w, s2 = wL > wR ? -1.0 : 1.0; int l = s2 < 0.0 ? 0 : 1; vec3 hs = vec3(s2, 1.0, 1.0) * sc, hip = uJ[4] * hs, knee = uJ[5] * hs, ankle = uJ[6] * hs;
if (a2.y > 0.002) { mat3 A = qw(QQ(13 + l), a2.y); p = ankle + A * (p - ankle); R = A * R; }
if (kr + kl > 0.002) { mat3 K = qw(QQ(11 + l), l == 0 ? kl : kr); p = knee + K * (p - knee); R = K * R; }
vec4 h9 = wL > 0.0 ? QQ(9) : vec4(0.0), h10 = wR > 0.0 ? QQ(10) : vec4(0.0), tq = normalize(vec4(h9.xyz * wL + h10.xyz * wR, 1.0 - wt + h9.w * wL + h10.w * wR)); mat3 Tm = qm(tq); vec3 hp = vec3(wR > 0.0 && wL > 0.0 ? hip.x * abs(wR - wL) : hip.x, hip.yz); p = hp + Tm * (p - hp); R = Tm * R; }
if (a2.x > 0.002) { vec3 neck = uJ[0] * sc; mat3 K = qw(QQ(2), a2.x); p = neck + K * (p - neck); R = K * R; }
if (a0.w > 0.002) { vec3 waist = uJ[7] * sc; mat3 S = qw(QQ(1), a0.w); p = waist + S * (p - waist); R = S * R; }
vOcc = mix(0.62, 1.0, smoothstep(0.0, 1.1, p.y));
vec3 pel = vec3(0.0, uJ[7].y * sc.y, 0.0); mat3 Q = qm(QQ(0)); p = pel + Q * (p - pel); R = Q * R; if (uHr < 0.5) { p += mvp() * (groove || mode == 28 ? vec3(H) : vec3(0.45, 1.0, 0.45) * H); p.y += jump; mat3 Ry = rY(iB.w); p = Ry * p; R = Ry * R; } n = R * n; hn = R * hn;
} else {
if (a0.x > 0.002) {
bool left = side < 0.0; vec2 up = left ? uL : uR; vec3 fo = left ? fL : fR, sh = uJ[1] * mr, el = uJ[2] * mr, wp0 = uJ[3] * mr;
if (a0.z > 0.002) { float hv = 0.16 + 0.10 * sin(uTime * 1.3 + seed * 7.0 + side); mat3 K = rX(a0.z * (dance ? hv * 1.6 : hv) + (part == 0 && left ? 0.0 : clamp(wr, -0.4, 0.2) * a0.z)); p = wp0 + K * (p - wp0); R = K * R; }
if (a0.y > 0.002) { mat3 F = rZ(fo.z * a0.y) * rY(fo.y * a0.y) * rX(fo.x * a0.y); p = el + F * (p - el); R = F * R; }
float rs = clamp((abs(up.y) - 1.2) * 0.8 + (up.x - 1.5) * 0.5, 0.0, 1.0);
mat3 U = rZ(up.y * a0.x) * rX(up.x * a0.x); p = sh + U * (p - sh); R = U * R; p += vec3(-side * 0.018, 0.045, 0.0) * rs * a0.x;
}
float wt = vKd == 2 ? 0.0 : a1.x + a1.y;
if (wt > 0.002 && aK.w > 0.004) { float kw = a1.z + a1.w, z0 = hipShift / (2.0 * L), sb = dance ? 0.04 * sin(b * 0.5 + seed) : 0.0; mat3 D;
p = drape(p, (aK.w * 127.0 - 1.0) / 504.0, rZ((0.03 - z0) * wt) * rX((hipA.y + sb) * wt), rZ((-0.03 - z0) * wt) * rX((hipA.x - sb) * wt), rX(kneeA.y * kw), rX(kneeA.x * kw), uJ[4] * sc, uJ[5] * sc, uJ[6] * sc, vec4(-hipShift * 1.5, walk ? 0.035 + 0.03 * sin(w * 2.0) : 0.0, dance ? 0.02 * sq : 0.0, dance ? twist * 1.2 : 0.0), D); R = D * R; }
else if (wt > 0.002) {
float wR = a1.x, wL = a1.y, kr = a1.z, kl = a1.w, s2 = wL > wR ? -1.0 : 1.0; vec3 hip = uJ[4] * vec3(s2, 1.0, 1.0) * sc, knee = uJ[5] * vec3(s2, 1.0, 1.0) * sc, ankle = uJ[6] * vec3(s2, 1.0, 1.0) * sc;
float ha = hipA.x * wL + hipA.y * wR, ka = kneeA.x * kl + kneeA.y * kr;
if (a2.y > 0.002) { mat3 A = rX((-((s2 < 0.0 ? hipA.x : hipA.y) + (s2 < 0.0 ? kneeA.x : kneeA.y)) + (s2 < 0.0 ? footA.x : footA.y)) * a2.y); p = ankle + A * (p - ankle); R = A * R; }
if (kr + kl > 0.002) { mat3 K = rX(ka); p = knee + K * (p - knee); R = K * R; }
mat3 Tm = rZ((s2 * 0.03 - hipShift / (2.0 * L)) * wt) * rX(ha + (dance ? 0.04 * s2 * sin(b * 0.5 + seed) * wt : 0.0)); vec3 hp = vec3(wR > 0.0 && wL > 0.0 ? hip.x * abs(wR - wL) : hip.x, hip.yz); p = hp + Tm * (p - hp); R = Tm * R;
}
if (a2.x > 0.002) { vec3 neck = uJ[0] * sc; mat3 K = rY((-twist * 0.6 + look) * a2.x) * rX(-nod * a2.x) * rZ(0.05 * sin(uTime * 0.37 + seed * 5.0) * a2.x); p = neck + K * (p - neck); R = K * R; }
if (a0.w > 0.002) { vec3 waist = uJ[7] * sc; mat3 S = rY(twist * a0.w) * rZ(sway * a0.w) * rX(-lean * a0.w); p = waist + S * (p - waist); R = S * R; }
vOcc = mix(0.5, 1.0, smoothstep(0.0, 1.3, p.y));
p.y += jump - drop; p.x += hipShift; mat3 Ry = rY(iB.w); p = Ry * p; R = Ry * R; n = R * n; hn = R * hn;
}
${HROOM}
vFade = uFd * (uFp < -0.5 ? smoothstep(0.24, 0.50, length(uEye.xz - xz)) : uHr < 0.5 ? smoothstep(0.34, 0.80, length(uEye.xz - xz)) : 1.0);
vec3 wp = p + (uHr > 0.5 ? uHp : vec3(xz.x, iC.w, xz.y)); vT = aT; vAo = aN.w;
#ifndef FAR
vR = R;
#endif
#ifdef SOFT
vH = vec4(0.0); vHk = vec4(0.0, 0.0, 0.0, aN.w);
if (vKd == 2) {
vec3 T = normalize(n), Vd = normalize(uEye - wp), Bn = normalize(cross(T, Vd) + vec3(1e-5)); float w = aN.w * (a1.w > 0.001 ? mix(0.03, uHw, 0.3) : uHw), px = length(uEye - wp) * uPx; vHk = vec4(vec3(a1.x, a1.y, a1.z * 0.25) * 255.0, min(1.0, w / px)); wp += Bn * aT.x * max(w, px) * 0.5; vH = vec4(aT.x, aT.y, a2.z, aK.w); vR = mat3(T, normalize(hn), Bn); n = normalize(hn);
}
#endif
float rc = h1(seed * 17.3), rd = h1(seed * 23.9); int st = int(iB.x + 0.5); vTint = vKd == 2 ? vec4(uHairC[int(a2.w * 255.0 + 0.5)], 0.0) : vec4(1.0, 1.0, 1.0, 0.0);
if (uKeep < 0.5) {
if (vKd == 3) { if (st > 45) vTint = vec4(pow(uPal[st], vec3(1.5)), 1.0); else if (uTop.w > 0.5 && rc > 0.22) vTint = vec4(pow(WEAR[int(rd * 13.99)], vec3(2.2)), 1.0); vTint.rgb /= max(uTop.rgb, vec3(0.02)); }
if (vKd == 8) { if (uBot.w > 0.5 && rd > 0.4) vTint = vec4(pow(WEAR[int(rc * 6.99)], vec3(2.2)) * 0.8, 1.0); vTint.rgb /= max(uBot.rgb, vec3(0.02)); }
}
vW = wp; vN = n; gl_Position = uP * uV * vec4(wp, 1.0);
}`,REAL_FS=`#version 300 es
precision highp float; precision highp int;
in vec3 vW; in vec3 vN; in vec2 vT; flat in vec4 vTint; flat in int vKd; in float vOcc; in float vAo; flat in float vFade; in vec3 vRp; uniform sampler2D uPrn; uniform vec4 uPrnR;
#ifndef FAR
in mat3 vR; flat in float vMi; flat in float vSd;
#endif
#ifdef SOFT
in vec4 vH; in vec4 vHk;
#endif
uniform sampler2D uAl, uNm; uniform sampler2D uTex, uScr; uniform float uNear;
uniform vec3 uEye, uLight, uFog; uniform vec2 uFogR; uniform float uDay, uTime, uFloorK, uScrOn;
uniform vec3 uWC, uWX, uWY, uWCol; uniform vec3 uSpP[12], uSpD[12], uSpC[12]; uniform int uSpN; uniform vec2 uSpA; uniform vec3 uSkyA, uGndA, uSunD, uSunC;
uniform vec3 uPtP[8], uPtC[8]; uniform int uPtN; uniform vec4 uSunH; uniform vec3 uSunHC, uSunHF; uniform float uFace, uSoft, uRim; uniform vec3 uKeyC, uBackC;
out vec4 o;
${GOUT}
const float PI = 3.14159265;
float hh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vn1(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y); }
float Dg(float NH, float a) { float a2 = a * a, d = NH * NH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float Vs(float NV, float NL, float a) { float k = a * 0.5; return 0.25 / ((NV * (1.0 - k) + k) * (NL * (1.0 - k) + k)); }
const int HAIR = 0;
vec3 N, V, Tg, dif, F0, wr; float a, NV, gls; bool hairy;
vec3 lit(vec3 L, vec3 rad) {
float nl = dot(N, L); if (hairy) { vec3 H = normalize(L + V); float th = dot(Tg, H), s = sqrt(max(1.0 - th * th, 0.0)), k = clamp((nl + 0.45) / 1.45, 0.0, 1.0); return rad * k * (dif / PI * 0.9 + vec3(0.045) * pow(s, 90.0) + (dif * 0.9 + 0.006) * pow(s, 14.0) * 0.42); }
vec3 w = clamp((vec3(nl) + wr) / (1.0 + wr), 0.0, 1.0); vec3 c = dif / PI * w * (1.0 - F0);
#ifndef FAR
if (nl > 0.0) { vec3 H = normalize(L + V); float NH = max(dot(N, H), 0.0), VH = max(dot(V, H), 0.0); vec3 F = F0 + (1.0 - F0) * pow(1.0 - VH, 5.0); c += F * min(Dg(NH, a) * Vs(NV, max(nl, 1e-3), a), 40.0) * nl * gls; }
#endif
return rad * c;
}
void main(){
float cov = 1.0;
#ifdef SOFT
if (vFade < 0.99) { vec2 g = mod(floor(gl_FragCoord.xy), 4.0); float th = mod(g.x * 5.0 + g.y * 9.0 + floor(g.x * 0.5) * 3.0, 16.0) / 16.0; if (uSoft > 0.5) { cov = clamp(vFade * 1.5 - th * 0.5, 0.0, 1.0); if (cov < 0.06) discard; } else if (vFade <= th + 0.03) discard; }
#endif
V = normalize(uEye - vW); hairy = vKd == 2; int K = vKd == 11 ? 0 : vKd == 12 ? 5 : vKd == 13 ? 4 : vKd; vec3 alb; float rough = 0.75, metal = 0.0, ao = 1.0, sp = 0.04; gls = 1.0; wr = vec3(0.16); vec3 em = vec3(0.0); float dist = length(vW - uEye), sheen = 0.0;
#ifdef SOFT
if (hairy) {
vec4 ha = hairAt(vH.x, vH.y, vH.z, vHk.xyz); ha.x *= mix(1.0, vHk.w, 0.75); if (uSoft > 0.5) { cov *= smoothstep(0.10, 0.62, ha.x); if (cov < 0.06) discard; } else if (ha.x < 0.36) discard;
float ht = ha.y * (0.80 + 0.36 * vH.z); ht = mix(ht, 0.92, 0.58 * smoothstep(0.03, 0.26, dot(vTint.rgb, vec3(0.3, 0.6, 0.1)))); alb = vTint.rgb * ht * mix(0.80, 1.08, smoothstep(0.0, 0.5, vH.y)); ao = mix(0.25, 1.0, vH.w) * ha.z; Tg = normalize(vR[0]); N = normalize(vR[1] + vR[2] * ha.w); N = normalize(N - Tg * dot(N, Tg)); rough = 0.4;
} else
#endif
{
vec4 tx = texture(uAl, vT); alb = pow(tx.rgb, vec3(2.2)); float inn = vKd != 0 && vKd != 11 ? 1.0 : !gl_FrontFacing && vKd == 0 && abs(vAo - 0.945) > 0.012 ? 0.05 : mix(0.12, 1.0, smoothstep(0.16, 0.42, vAo)); alb *= inn; if (vTint.a > 0.5) { float l = clamp(dot(alb, vec3(0.3, 0.6, 0.1)) , 0.0, 1.0); alb = alb * vTint.rgb; alb = min(alb, vec3(0.9)); }
if (uPrnR.w > 0.5 && vKd == 3 && vRp.z * uPrnR.x > 0.02) { vec2 pu = vec2(vRp.x * uPrnR.x / uPrnR.z + 0.5, 0.5 - (vRp.y - uPrnR.y) / (uPrnR.z * 0.625)); if (pu.x > 0.0 && pu.x < 1.0 && pu.y > 0.0 && pu.y < 1.0 && abs(vRp.x) < 0.2) { vec4 pr = texture(uPrn, pu); alb = mix(alb, pow(pr.rgb, vec3(2.2)) * 0.92, pr.a); } }
N = normalize(vN); float hm = 0.0;
#ifndef FAR
if (uNear > 0.5 && vKd < 11 && vMi != 0.0) { vec3 m = texture(uNm, vT).xyz * 2.0 - 1.0; m.x *= vMi; hm = smoothstep(0.92, 0.62, length(m)); N = normalize(vR * vec3(-m.x, m.y, -m.z)); vec3 g = normalize(vN); if (K != 0 && dot(N, g) < 0.25) N = g; if (dot(g, V) < 0.0 && K != 0) N = -N; }
#endif
if (K == 0) { rough = 0.46; wr = vec3(0.42, 0.22, 0.15); sp = 0.028; gls = 0.85 * inn * inn; if (hm > 0.0) { rough = mix(rough, 0.62, hm); alb *= 1.0 + 0.45 * hm; gls *= 1.0 - 0.80 * hm; wr = mix(wr, vec3(0.16), hm); } } else if (K == 1) { rough = 0.10; sp = 0.04; gls = 0.7; } else if (K == 4) { rough = 0.36; sp = 0.045; } else if (K == 5) { rough = 0.28; metal = 0.92; } else if (K == 7) { rough = 0.3; }
else if (K == 6) { metal = 0.85; rough = 0.24; vec2 q = floor(vT * 520.0); float r1 = hh(q), r2 = hh(q + 31.7), r3 = hh(q + 7.1); if (uNear > 0.5) N = normalize(N + (vec3(r1, r2, r3) - 0.5) * 0.9); float g = fract(r1 * 57.0 + dot(V, vec3(9.0, 13.0, 11.0)) + uTime * 0.15); em = alb * step(0.965, g) * (uLight * 6.0 + uWCol * 0.25 + 0.05); }
else if (K == 10) { rough = 0.40; sp = 0.05; sheen = 1.0; } else { rough = 0.82; sheen = 0.6; }
}
if (dot(N, V) < 0.02) N = normalize(N + V * (0.02 - dot(N, V)) * 1.02);
a = max(rough * rough, 0.004); F0 = mix(vec3(sp), alb, metal); dif = alb * (1.0 - metal); NV = max(dot(N, V), 1e-3);
float up = N.y * 0.5 + 0.5; vec3 c = em, toC = uWC - vW; float dW = length(toC); vec3 Lc = toC / dW; float fc = clamp(dot(N, Lc) * 0.5 + 0.5, 0.0, 1.0), oc = vOcc * ao;
vec3 am = mix(uGndA, uSkyA, up) * 0.9 + uLight * (0.35 + 0.4 * up) * (0.25 + 1.25 * fc * fc); am += uFace * (0.35 + 0.65 * NV) * vec3(1.0, 0.92, 0.84) / (1.0 + dist * dist * 0.10);
c += (dif * am + F0 * mix(uGndA, uSkyA, up) * (1.0 - rough)) * oc;
{ vec3 kp = normalize(uWC + vec3(0.0, 5.0, 2.0) - vW), bp = normalize(vec3(vW.x * -0.05, 0.75, 0.75)); c += lit(kp, uKeyC) * mix(0.35, 1.0, oc) * mix(1.0, uRim, 0.5) + lit(bp, uBackC) * mix(0.35, 1.0, oc) * uRim + lit(normalize(vec3(-0.85, 0.35, 0.1)), uKeyC.bgr * 0.35) * oc + lit(normalize(vec3(0.85, 0.35, 0.1)), uBackC * 0.35) * oc; }
vec3 Wn = normalize(cross(uWX, uWY)); float area = 4.0 * length(uWX) * length(uWY), face = max(dot(-Lc, Wn), 0.0), ww = area * face / (dW * dW + area * 0.5); vec3 w2 = clamp((vec3(dot(N, Lc)) + wr + 0.10) / (1.10 + wr), 0.0, 1.0);
c += dif * uWCol * ww * w2 * 0.36 * mix(0.75, 1.0, oc);
#ifndef FAR
if (!hairy) { vec3 R = reflect(-V, N); float den = dot(R, Wn); vec3 hit = den < -1e-3 ? vW + R * (dot(uWC - vW, Wn) / den) : uWC, ex = normalize(uWX), ey = normalize(uWY), dd = hit - uWC, P = uWC + ex * clamp(dot(dd, ex), -length(uWX), length(uWX)) + ey * clamp(dot(dd, ey), -length(uWY), length(uWY)), Ls = P - vW; float dl = length(Ls); Ls /= dl; float aw = clamp(a + 0.6 * length(uWX) / dl, 0.0, 1.0); vec3 Hh = normalize(Ls + V); float nl = max(dot(N, Ls), 0.0);
c += uWCol * (F0 + (1.0 - F0) * pow(1.0 - max(dot(V, Hh), 0.0), 5.0)) * Dg(max(dot(N, Hh), 0.0), aw) * Vs(NV, max(nl, 1e-3), aw) * nl * (a / aw) * (a / aw) * 6.0 * gls * oc; }
else { vec3 H = normalize(Lc + V); float th = dot(Tg, H), s = sqrt(max(1.0 - th * th, 0.0)); c += uWCol * ww * 0.5 * clamp(dot(N, Lc) + 0.4, 0.0, 1.0) * (vec3(0.03) * pow(s, 60.0) + (dif + 0.004) * pow(s, 10.0) * 0.5) * oc; }
#endif
#ifdef NEAR
for (int i = 0; i < 12; i++) { if (i >= uSpN) break; vec3 Lv = uSpP[i] - vW; float d2 = dot(Lv, Lv); vec3 L = Lv * inversesqrt(d2); float cone = smoothstep(uSpA.y, uSpA.x, dot(-L, uSpD[i])); if (cone > 0.0) c += lit(L, uSpC[i] * cone / d2) * mix(0.55, 1.0, oc); }
for (int i = 0; i < 8; i++) { if (i >= uPtN) break; vec3 Lv = uPtP[i] - vW; float d2 = dot(Lv, Lv); if (d2 < 220.0) c += lit(Lv * inversesqrt(d2), uPtC[i] * (1.0 - d2 / 220.0) / (d2 + 0.6)) * mix(0.55, 1.0, oc); }
#else
{ vec3 sd = vec3(0.0), sr = vec3(0.0); for (int i = 0; i < 12; i++) { if (i >= uSpN) break; vec3 Lv = uSpP[i] - vW; float d2 = dot(Lv, Lv); vec3 L = Lv * inversesqrt(d2); float k = smoothstep(uSpA.y, uSpA.x, dot(-L, uSpD[i])) / d2; vec3 r = uSpC[i] * k; sr += r; sd += L * (r.x + r.y + r.z); }
for (int i = 0; i < 8; i++) { if (i >= uPtN) break; vec3 Lv = uPtP[i] - vW; float d2 = dot(Lv, Lv); vec3 r = uPtC[i] * max(1.0 - d2 / 220.0, 0.0) / (d2 + 0.6); sr += r; sd += Lv * inversesqrt(d2) * (r.x + r.y + r.z); }
float sl = length(sd); if (sl > 1e-5) c += lit(sd / sl, sr * mix(0.75, 1.0, min(1.0, sl / (sr.x + sr.y + sr.z + 1e-5)))) * mix(0.55, 1.0, oc); }
#endif
if (uDay > 0.0) c += lit(uSunD, uSunC * uDay) * oc;
vec3 vd = (vW - uEye) / dist, fogC = lin(uFog) * 1.6 + uWCol * 0.06 * pow(max(dot(vd, normalize(uWC - uEye)), 0.0), 6.0);
if (uSunH.w > 0.0) { float sw = smoothstep(-0.5, 1.0, dot(normalize(vd.xz + vec2(1e-4)), normalize(uSunH.xz))); fogC = mix(fogC, uSunHF, sw * sw * uSunH.w); }
float rm = pow(1.0 - NV, 3.0); c += (uWCol * 0.07 * rm * smoothstep(0.1, 1.0, dot(-V, Lc)) + (lin(uFog) * 1.6 + uLight * 0.35) * rm * 0.5 * (0.4 + 0.6 * up) * (0.35 + alb + sheen * 0.3)) * oc * uRim;
c = mix(c, fogC, clamp(smoothstep(uFogR.x, uFogR.y, dist) * 0.95 + (1.0 - exp(-dist * 0.012)) * 0.25, 0.0, 1.0));
if (any(isnan(c))) c = vec3(0.0); o = vec4(outc(min(c, vec3(6.0e4))), cov);
}`,MAIN_FS=`#version 300 es
precision highp float;
#ifdef LOW
#define LOWG true
#else
#define LOWG (uDirect > 0.5)
#endif
#ifndef FLOORK
#define FLOORK uFloorK
#endif
#if defined(SPLIT) && defined(DRESS)
#define CLOTH true
#define METL false
#elif defined(SPLIT) && defined(METAL)
#define CLOTH false
#define METL true
#else
#define CLOTH true
#define METL true
#endif
in vec3 vW; in vec3 vN; in vec2 vT; in vec3 vC; in float vK;
uniform vec3 uCol, uEye, uLight, uMul; uniform int uMat; uniform sampler2D uTex, uScr; uniform float uOp, uFill, uEm; uniform vec4 uUV;
uniform vec3 uFog; uniform vec2 uFogR; uniform float uDay, uTime, uFloorK, uScrOn;
uniform vec2 uRM;
uniform vec3 uWC, uWX, uWY, uWCol;
uniform vec3 uSpP[12], uSpD[12], uSpC[12]; uniform int uSpN; uniform vec2 uSpA;
uniform vec3 uSkyA, uGndA, uSunD, uSunC;
uniform vec3 uPtP[8], uPtC[8]; uniform int uPtN;
uniform vec4 uSunH; uniform vec3 uSunHC, uSunHF;
uniform sampler2D uGM; uniform vec4 uGR;
out vec4 o;
${GOUT}
${GNOISE}
const float PI = 3.14159265;
float Dggx(float NH, float a) { float a2 = a * a, d = NH * NH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float Vis(float NV, float NL, float a) { float k = a * 0.5; return 0.25 / ((NV * (1.0 - k) + k) * (NL * (1.0 - k) + k)); }
vec3 Fs(vec3 F0, float x) { return F0 + (1.0 - F0) * pow(1.0 - x, 5.0); }
#if !defined(SPLIT) || defined(LED)
vec3 ledShell() {
vec3 d = vW - uUV.xyz; float r = length(d), rh = length(d.xz); d /= max(r, 1e-3);
float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1.0, 1.0)), kind = uRM.x, bt = fract(uOp);
float bk = max(max(uCol.r, uCol.g), uCol.b); vec3 pc = uCol / max(bk, 1e-3);
float ang = acos(clamp(-d.z, -1.0, 1.0));
float rv = smoothstep(0.0, 1.0, (uTime - uFill) * 0.55 - ang * 0.5 - (kind > 0.5 ? 0.4 : 0.0));
if (kind < 0.5) {
float rowH = 1.9 / uUV.w, row = floor(el / rowH), tw = 1.9 / (uUV.w * max(cos((row + 0.5) * rowH), 0.08));
float tu = az / tw + mod(row, 2.0) * 0.5; vec2 f = vec2(fract(tu), fract(el / rowH)), e = min(f, 1.0 - f);
float seam = 1.0 - smoothstep(0.0, 0.04, min(e.x, e.y)), h = hash2(vec2(floor(tu), row));
vec3 show = lin(textureLod(uScr, vec2(clamp(0.5 + az / PI * 0.85, 0.0, 1.0), clamp(0.4 + (el - 0.1) * 1.15, 0.0, 1.0)), 6.5).rgb);
float band = 0.5 + 0.5 * sin(el * 8.0 - az * 2.0 + uTime * 0.33) * sin(az * 3.0 + el * 4.0 + uTime * 0.19);
float q1 = (ang - bt * 2.8) * 6.0, ring = exp(-q1 * q1) * (1.0 - bt);
float age = uTime - uRM.y, q2 = (ang - age * 1.5) * 4.0, wave = step(0.0, age) * exp(-age * 0.45) * exp(-q2 * q2);
float star = step(0.993, h) * (1.0 - smoothstep(0.04, 0.16, length(f - 0.5))) * (0.5 + 0.5 * sin(uTime * (1.3 + h * 3.0) + h * 50.0)) * smoothstep(0.5, 1.2, ang);
vec3 c = mix(vec3(0.004, 0.005, 0.012), vec3(0.008, 0.008, 0.022), clamp(el * 1.4 + 0.25, 0.0, 1.0));
c += show * (0.62 * exp(-ang * 1.15) + 0.025) * (0.3 + 0.7 * band);
c += pc * (band * band * 0.035 + ring * 0.38 * bk) + vec3(1.0, 0.8, 0.5) * wave * 0.55 + vec3(0.8, 0.86, 1.0) * star * 2.2;
return c * mix(1.0, 0.18, seam) * (0.88 + 0.24 * h) * rv;
}
if (kind < 1.5) {
if (abs(normalize(vN).y) > 0.6) return vec3(0.009, 0.009, 0.012) * (0.8 + 0.4 * hash2(floor(vW.xz * 1.5)));
float u = az * rh / 0.56, fu = fract(u) - 0.5, fv = vT.y - 0.72;
float h = hash2(vec2(floor(u), floor(vW.y * 1.6 + 0.2))), on = step(0.7, h) * (0.55 + 0.45 * sin(uTime * (0.7 + h * 2.4) + h * 40.0));
float dot1 = (1.0 - smoothstep(0.04, 0.24, length(vec2(fu, fv * 2.4))));
vec3 pcol = h > 0.9 ? vec3(1.0, 0.72, 0.3) : vec3(0.72, 0.8, 1.0);
vec3 c = vec3(0.011, 0.011, 0.016) * (0.65 + 0.35 * step(0.5, fract(u + 0.25)));
return (c + pcol * dot1 * on * (0.8 + bk * 0.7)) * max(rv, 0.15);
}
if (kind > 2.5 && kind < 3.5) {
vec3 n = normalize(vN); float dist = length(vW - uEye), sd = vT.x * 97.0; vec3 c = vec3(0.007, 0.009, 0.016) * (0.7 + 0.6 * fract(sd * 0.71));
if (abs(n.y) < 0.5) {
vec2 q = vec2((abs(n.x) > abs(n.z) ? vW.z : vW.x) / 1.9, vW.y / 3.6), id = floor(q), f = fract(q);
float h = hash2(id + sd), fl = hash2(vec2(id.y, sd)), dens = 0.62 + 0.3 * fract(sd * 0.53), lit = step(dens - 0.35 * step(0.86, fl), h) * (0.8 + 0.2 * sin(uTime * 0.25 + h * 60.0));
float win = smoothstep(0.14, 0.2, f.x) * (1.0 - smoothstep(0.8, 0.86, f.x)) * smoothstep(0.22, 0.28, f.y) * (1.0 - smoothstep(0.82, 0.88, f.y));
vec3 wc = h > 0.93 ? vec3(0.45, 0.85, 1.0) : h > 0.7 ? vec3(1.0, 0.8, 0.52) : vec3(0.92, 0.9, 0.84);
float aa = clamp(max(fwidth(q.x), fwidth(q.y)) * 1.5 - 0.3, 0.0, 1.0);
c += wc * mix(win * lit, 0.16, aa) * 0.3 * (0.7 + 0.6 * fract(sd * 0.37));
}
return mix(c, lin(uFog) * 1.6, clamp((dist - 80.0) / 320.0, 0.0, 0.78));
}
if (kind > 4.5 && kind < 5.5) {
vec3 b = vec3(vT.x, vT.y, 1.0 - vT.x - vT.y); float e = min(min(b.x, b.y), b.z), w = fwidth(e);
float edge = 1.0 - smoothstep(w * 0.8, w * 1.8 + 0.006, e), sh = 0.5 + 0.5 * abs(dot(normalize(vN), vec3(0.32, 0.8, 0.5)));
float band = smoothstep(0.7, 1.0, 0.5 + 0.5 * sin(el * 11.0 - uTime * 1.4 - bt * 6.2832));
float q3 = (ang - bt * 2.6) * 5.0, beat = exp(-q3 * q3) * (1.0 - bt);
vec3 lc = mix(vec3(0.12, 0.85, 1.0), vec3(1.0, 0.18, 0.72), 0.5 + 0.5 * sin(az * 2.0 + el * 3.0 + uTime * 0.23));
float fh = hash2(vN.xz * 41.0 + vN.y * 17.0), lit = step(0.93, fh) * (0.5 + 0.5 * sin(uTime * (0.6 + fh) + fh * 40.0));
vec3 c = vec3(0.011, 0.012, 0.017) * sh * (0.8 + 0.4 * vnoise(vW.xz * 0.06)) + lc * lit * 0.05 * (0.4 + band);
c += lc * edge * (0.07 + 0.95 * band + 0.75 * beat * bk) + vec3(0.9, 0.95, 1.0) * edge * band * band * 0.12;
return c * rv;
}
if (kind > 5.5 && kind < 6.5) {
vec3 n = normalize(vN); float fh = hash2(n.xz * 53.0 + n.y * 29.0), glint = step(0.985, hash2(n.xz * 71.0 + floor(uTime * 6.0 + fh * 7.0)));
vec3 sc = lin(textureLod(uScr, vec2(0.5 + n.x * 0.45, 0.5 + n.y * 0.45), 4.0).rgb);
return vec3(0.02, 0.021, 0.025) + sc * (0.12 + 0.3 * fh) + pc * bk * 0.08 + vec3(1.0, 0.97, 0.92) * glint * 3.0;
}
if (kind > 6.5 && kind < 7.5) {
vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), vv = normalize(uEye - vW); float f = abs(dot(n, vv)), fr = pow(1.0 - f, 2.5);
float hue = fract(dot(n, vec3(0.37, 0.71, 0.29)) * 1.7 + vW.y * 0.04 + uTime * 0.04);
vec3 rb = 0.5 + 0.5 * cos(6.2832 * (hue + vec3(0.0, 0.33, 0.67))), core = mix(vec3(1.0, 0.8, 0.52), pc, 0.25) * (0.3 + 0.7 * bk);
float streak = pow(0.5 + 0.5 * sin(vW.y * 1.3 - uTime * 1.1 + dot(n, vec3(3.0, 0.0, 2.0))), 8.0);
return (vec3(0.02, 0.025, 0.035) + core * (0.06 + 0.12 * f + 0.5 * streak) + rb * fr * 0.55 + vec3(1.0) * pow(fr, 7.0) * 0.35) * max(rv, 0.3);
}
if (kind > 3.5) {
float u = az * rh / 14.0 - uTime * (0.35 + 0.2 * fract(rh * 0.13)), s = fract(u), k = pow(s, 6.0) + 0.6 * step(0.985, s);
return pc * k * 2.2 * step(0.5, hash2(vec2(floor(u), floor(rh))));
}
float u = az * rh / 1.1, s = fract(u), ch = 0.5 + 0.5 * sin(floor(u) * 0.5 - uTime * 2.6);
return pc * (0.18 + 0.82 * ch * ch) * (0.5 + bk * 0.9) * smoothstep(0.0, 0.12, s) * (1.0 - smoothstep(0.88, 1.0, s)) * rv;
}
#endif
float nz(vec2 p) { return LOWG ? vnoise(p) : fbm(p); }
#if !defined(SPLIT) || defined(GROUND)
float keep(float px, float f) { return 1.0 - smoothstep(0.22, 0.7, px * f); }
vec3 pebbles(vec2 q, float sc, float many) { vec2 c = q * sc, id = floor(c), f = fract(c) - 0.5; float h = hash2(id); if (h < many) return vec3(0.0); float k = fract(h * 91.7), r = 0.05 + 0.20 * k * k * k;
vec2 d = f - (vec2(fract(h * 191.0), fract(h * 53.0)) - 0.5) * 0.5; float an = h * 60.0; d = vec2(cos(an) * d.x - sin(an) * d.y, (sin(an) * d.x + cos(an) * d.y) * (1.2 + 0.7 * fract(h * 29.0))); r *= 0.72 + 0.5 * vnoise(d / r * 1.3 + id); float l = length(d), px = fwidth(c.x) + 1e-4;
float in1 = 1.0 - smoothstep(r - px, r + px, l), sh = (1.0 - smoothstep(r * 0.7, r * 1.9, length(d - r * vec2(0.35, -0.45)))) * (1.0 - in1); return vec3(in1 * (0.55 * fract(h * 17.0) - 0.32) - 0.34 * sh, d / r * in1); }
float prints(vec2 q, float many, float px) { vec2 c = q / 0.62, id = floor(c); float h = hash2(id + 3.7); if (h > many) return 0.0; vec2 f = (fract(c) - 0.5) * 0.62; float a = h * 40.0, cs = cos(a), sn = sin(a);
f = vec2(cs * f.x - sn * f.y, sn * f.x + cs * f.y); float sd = f.x > 0.0 ? 1.0 : -1.0; f.x = abs(f.x) - 0.095; f.y += sd * 0.13;
float d = min(length((f - vec2(0.004, 0.035)) / vec2(0.043, 0.080)), length((f + vec2(0.0, 0.088)) / vec2(0.033, 0.037)));
return (1.0 - smoothstep(0.55, 1.12, d)) * (0.82 + 0.18 * sin(f.y * 300.0) * keep(px, 48.0)) * smoothstep(0.32, 0.62, vnoise(q * 7.0 + h * 9.0)); }
vec2 tires(vec2 q, vec2 a, vec2 b, float bend) { vec2 ab = b - a; float L = length(ab), t = clamp(dot(q - a, ab) / (L * L), 0.0, 1.0); vec2 n = vec2(-ab.y, ab.x) / L; float s = dot(q - a, n) - bend * sin(t * 3.14159) + 0.05 * sin(t * L * 0.9), w = abs(abs(s) - 0.78);
float on = (1.0 - smoothstep(0.1, 0.135, w)) * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.95, 1.0, t)); return vec2(on, on * sin((t * L + abs(s) * 0.6) * 62.0)); }
#endif
vec3 light1(vec3 N, vec3 V, vec3 L, vec3 rad, vec3 dif, vec3 F0, float a, float wrap) {
float nl = dot(N, L), NL = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0); if (NL <= 0.0) return vec3(0.0);
vec3 H = normalize(L + V); float NH = max(dot(N, H), 0.0), NV = max(dot(N, V), 1e-3), VH = max(dot(V, H), 0.0);
vec3 F = Fs(F0, VH);
return rad * ((1.0 - F) * dif / PI * NL + F * Dggx(NH, a) * Vis(NV, max(nl, 1e-3), a) * max(nl, 0.0));
}
#ifdef CUT
uniform int uCutN; uniform vec4 uCutA[8], uCutB[8];
#endif
void main(){
#ifdef CUT
for (int i = 0; i < 8; i++) { if (i >= uCutN) break; vec4 b = uCutB[i]; if (all(greaterThan(vW, uCutA[i].xyz)) && all(lessThan(vW, b.xyz))) { vec2 g = mod(floor(gl_FragCoord.xy), 4.0); if (b.w <= (mod(g.x * 5.0 + g.y * 9.0 + floor(g.x * 0.5) * 3.0, 16.0) + 0.5) / 16.0) discard; } }
#endif
#if !defined(SPLIT) || defined(BASE)
if (uMat == 2 && vW.y < 0.03 && uGR.z > 0.0) { vec4 t = texture(uTex, uUV.xy + (gl_FrontFacing ? vT : vec2(1.0 - vT.x, vT.y)) * uUV.zw), g = textureLod(uGM, (vW.xz - uGR.xy) * uGR.zw, 0.0); o = vec4(outc(lin(t.rgb) * uMul * uEm * g.r * mix(0.7, 1.0, g.b)) * uOp, t.a * uOp); return; }
if (uMat == 2) { vec4 t = texture(uTex, uUV.xy + (gl_FrontFacing ? vT : vec2(1.0 - vT.x, vT.y)) * uUV.zw); o = vec4(outc(lin(t.rgb) * uMul * uEm) * uOp, t.a * uOp); return; }
if (uMat == 3) { o = vec4(outc(lin(uCol) * uEm), 1.0); return; }
#endif
#if !defined(SPLIT) || defined(DRESS) || defined(METAL)
if (uMat == 36) { float nv = abs(dot(normalize(vN), normalize(uEye - vW))); o = vec4(outc(lin(uCol) * (0.5 + 5.5 * pow(nv, 7.0)) * uEm), 1.0); return; }
#endif
#if !defined(SPLIT) || defined(LED)
if (uMat == 11) { o = vec4(outc(ledShell() * uEm), 1.0); return; }
#endif
#if !defined(SPLIT) || !defined(LED)
vec3 N = normalize(vN), V = normalize(uEye - vW);
if (dot(N, V) < 0.0) N = -N;
float open = 1.0, wear = 0.0, sees = 1.0; vec3 lamp = vec3(0.0);
if (uMat != 4 && uGR.z > 0.0 && vW.y < 5.2) { bool flr = vW.y < 0.05 && N.y > 0.5; vec2 gq = (vW.xz + (flr ? vec2(0.0) : N.xz * 0.38) - uGR.xy) * uGR.zw;
if (gq.x > 0.0 && gq.y > 0.0 && gq.x < 1.0 && gq.y < 1.0) { vec4 g = textureLod(uGM, gq, 0.0); lamp = vec3(1.0, 0.64, 0.31) * (g.a * g.a * 1.6);
if (flr) { open = g.r; wear = g.g; sees = g.b; } else { open = mix(0.42, 1.0, smoothstep(-0.05, 0.5, vW.y + 0.5 * max(N.y, 0.0))); lamp *= (0.5 + 0.8 * smoothstep(0.0, 2.3, vW.y)) * (1.0 - smoothstep(3.3, 5.2, vW.y)) * (N.y > 0.7 ? 0.8 : 1.0); } } }
vec3 alb = albc(uCol * vC); float rough = uRM.x, metal = uRM.y, wrap = 0.0; vec3 em = vec3(0.0);
if (uMat == 21) {
vec4 t = texture(uTex, vT); alb = albc(t.rgb); rough = 0.62; if (vT.y < 0.96875 && vT.y > 0.9375) { rough = 0.26; metal = 0.8; } if (vT.y < 0.9375 && vT.y > 0.5625) { em = lin(t.rgb) * uEm; alb *= 0.25; } }
#if !defined(SPLIT) || defined(PEOPLE)
if (uMat == 4) { int k = int(vK + 0.5);
rough = k == 1 ? 0.48 : k == 2 ? 0.42 : k == 3 ? 0.5 : k == 6 ? 0.3 : 0.82; wrap = k == 1 ? 0.4 : 0.2; metal = 0.0;
if (k == 4) { float fl = clamp((vK - 4.0) / 0.45, 0.0, 1.0); em = vec3(0.7, 0.82, 1.0) * 7.0 * (1.0 - fl) + vec3(1.0, 0.96, 0.9) * 11.0 * fl; alb *= 0.1; }
if (k == 5) { em = lin(uCol * vC) * 9.0; }
if (k == 7) { rough = 0.3; em = lin(uCol * vC) * 0.75; }
if (k == 8) { rough = 1.0; wrap = 0.7; em = lin(uCol * vC) * 0.45; }
if (k == 9) { metal = 0.75; rough = 0.22;
float g = fract(sin(dot(floor(vW * 70.0), vec3(12.9898, 78.233, 37.719)) + floor(uTime * 10.0)) * 43758.5453);
em = lin(uCol * vC + 0.35) * step(0.985, g) * 6.0; }
if (k == 10) { rough = 0.22; wrap = 0.3; em = lin(uCol * vC) * 0.08; }
if (k == 11) { em = lin(uCol * vC) * 16.0; alb *= 0.2; }
if (k == 12) { rough = 0.06; wrap = 0.3; em = lin(uCol * vC) * 0.04; }
if (k == 13) { rough = 0.28; metal = 0.7; }
if (k == 14) { rough = 0.2; metal = 1.0; }
if (k == 15) { rough = 0.32; wrap = 0.3; em = lin(uCol * vC) * 0.3; }
}
#endif
#if !defined(SPLIT) || defined(BASE)
if (uMat == 5) {
vec2 q = vec2(abs(vN.x) > 0.5 ? vW.z : vW.x, vW.y) / vec2(0.23, 0.075); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
vec2 f = fract(q), id = floor(q); float mort = 1.0 - smoothstep(0.0, 0.06, min(min(f.x, 1.0 - f.x) * 0.33, min(f.y, 1.0 - f.y)));
alb *= mix(0.65 + 0.6 * hash2(id) + 0.25 * nz(vW.xy * 6.0 + vW.z), 1.9, mort); rough = 0.93;
}
if (uMat == 12 || uMat == 13) {
vec3 an = abs(vN); bool top = an.y > 0.5;
vec2 q = top ? vW.xz / vec2(1.6, 1.2) : vec2(an.x > an.z ? vW.z : vW.x, vW.y) / vec2(1.6, 0.75); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
vec2 f = fract(q), id = floor(q); float j = 1.0 - smoothstep(0.0, 0.03, min(min(f.x, 1.0 - f.x) * 0.45, min(f.y, 1.0 - f.y)));
alb *= (0.72 + 0.45 * hash2(id)) * (0.8 + 0.4 * nz(vW.xz * 0.7 + vW.y * 0.9)) * mix(1.0, 0.35, j); rough = 0.86;
if (uMat == 13 && !top) {
vec2 t = fract(vec2(an.x > an.z ? vW.z : vW.x, vW.y) / 1.2) - 0.5; float dd = abs(t.x) + abs(t.y), rg = fract(dd * 5.0), gr = 1.0 - smoothstep(0.08, 0.2, min(rg, 1.0 - rg));
alb *= mix(1.0, 0.45, gr); em += vec3(1.0, 0.62, 0.22) * gr * step(0.3, dd) * step(dd, 0.42) * 0.16;
}
}
if (uMat == 14) {
vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(fn, V) < 0.0) fn = -fn; N = normalize(mix(N, fn, 0.5));
float s = vT.x, y = vW.y + 2.6 * vnoise(vec2(s * 0.02, vW.y * 0.012)) + (vW.x - vW.z) * 0.012;
vec3 sc = mix(vec3(0.5, 0.2, 0.13), vec3(0.72, 0.34, 0.17), smoothstep(6.5, 8.5, y));
sc = mix(sc, vec3(0.8, 0.5, 0.37), smoothstep(23.0, 25.0, y));
sc = mix(sc, vec3(0.86, 0.72, 0.55), smoothstep(35.0, 37.5, y));
sc = mix(sc, vec3(0.62, 0.27, 0.16), smoothstep(52.0, 54.0, y));
float L = (y + 1.1 * vnoise(vec2(s * 0.045, y * 0.35))) / 2.1, lf = fract(L), aa = fwidth(L), bed = (1.0 - smoothstep(0.0, 0.06 + aa * 2.0, min(lf, 1.0 - lf))) * (1.0 - smoothstep(0.3, 0.8, aa));
sc *= (0.86 + 0.22 * hash2(vec2(floor(L), 5.0))) * (1.0 - 0.12 * bed);
float cs = hash2(vec2(floor(L), 9.0)) > 0.5 ? 0.45 : -0.45, cq = (y + s * cs) / 0.42, cb = fract(cq), ca = fwidth(cq);
sc *= 1.0 - 0.1 * (1.0 - smoothstep(0.0, 0.12 + ca, min(cb, 1.0 - cb))) * (1.0 - smoothstep(0.3, 0.7, ca)) * smoothstep(8.0, 9.5, y) * (1.0 - smoothstep(21.5, 23.0, y));
float streak = smoothstep(0.46, 0.76, vnoise(vec2(s * 0.5, y * 0.03))) * (1.0 - smoothstep(0.35, 0.7, abs(N.y))), gr = fbm(vec2(s * 0.9, vW.y * 1.3));
sc *= (1.0 - 0.55 * streak) * (0.8 + 0.36 * gr);
sc = mix(sc, vec3(0.7, 0.5, 0.36) * (0.85 + 0.25 * gr), smoothstep(0.55, 0.85, N.y) * 0.55);
alb = albc(uCol * sc) * (1.0 - clamp(vT.y * 0.06, 0.0, 0.45)); rough = 0.9; metal = 0.0;
if (uSunH.w > 0.0) {
float sl = 30.0 + 10.0 * vnoise(vec2(s * 0.025, 1.7)) + 4.0 * vnoise(vec2(s * 0.11, 9.0));
em += alb * (uSunHC * smoothstep(sl - 1.2, sl + 1.2, vW.y) * clamp(dot(N, uSunH.xyz) * 1.3, 0.0, 1.0) + uSunHF * 0.05 * max(dot(N, normalize(vec3(uSunH.x, 0.35, uSunH.z))), 0.0)) * uSunH.w;
}
}
if (uMat == 15) {
float lam = vT.y * 7.0, lf = fract(lam), li = floor(lam), aa = fwidth(lam);
float grain = fbm(vec2(vT.x * 0.45 + li * 5.1, lf * 1.5 + li * 2.3)), seam = (1.0 - smoothstep(0.0, 0.07 + aa * 1.5, min(lf, 1.0 - lf))) * (1.0 - smoothstep(0.4, 1.0, aa));
alb *= (0.8 + 0.3 * hash2(vec2(li, 2.0))) * (0.78 + 0.42 * grain) * (1.0 - 0.3 * seam); rough = 0.55; metal = 0.0;
}
if (uMat == 16) {
vec3 an = abs(N); vec2 q = an.y > 0.6 ? vW.xz : vec2(an.x > an.z ? vW.z : vW.x, vW.y);
vec2 e = (0.5 - abs(fract(q / vec2(2.4, 1.2)) - 0.5)) * vec2(2.4, 1.2); float seam = 1.0 - smoothstep(0.0, 0.015 + fwidth(q.x) * 1.5, min(e.x, e.y));
float p = fbm(q * 0.9), run = vnoise(vec2(q.x * 2.2, q.y * 0.3)), bl = smoothstep(0.55, 0.8, fbm(q * 0.35 + 4.0));
alb *= (0.6 + 0.5 * p) * (0.75 + 0.35 * run) * (1.0 + 0.35 * bl) * (1.0 - 0.45 * seam); rough = 0.8; metal = 0.1;
}
if (uMat == 17) {
int k = int(vT.x + 0.5); float q = vT.y, y = vW.y, sp = 0.0; vec3 an = abs(vN), rN = reflect(-V, N), T0 = normalize(vec3(vN.z, 0.0, -vN.x) + vec3(1e-4, 0.0, 0.0));
float room = smoothstep(0.2, 0.9, rN.y) * 0.55 + 0.35 * pow(0.5 + 0.5 * sin(rN.x * 5.0 + rN.y * 3.0 + rN.z * 4.0), 6.0);
if (k < 2 || k == 18) {
vec3 b = k == 0 ? uCol : k == 1 ? vec3(0.34, 0.37, 0.36) : vec3(0.42, 0.44, 0.45); float aa = 1.0 - smoothstep(0.25, 0.7, fwidth(q / 0.095)), f = fract(q / 0.095), bd = smoothstep(0.36, 0.40, y) * (1.0 - smoothstep(1.76, 1.80, y)) * step(an.y, 0.5) * step(0.0, q) * aa;
N = normalize(N + T0 * bd * 0.5 * ((1.0 - smoothstep(0.0, 0.16, f)) - smoothstep(0.42, 0.58, f) * (1.0 - smoothstep(0.58, 0.70, f)))); b *= 1.0 - 0.20 * bd * smoothstep(0.60, 0.72, f) * (1.0 - smoothstep(0.88, 1.0, f));
float m = fbm(vec2(q * 2.3 + vW.z, y * 1.7 + vW.x)), sc = smoothstep(0.80, 0.95, vnoise(vec2(q * 9.0 + y * 120.0, q * 34.0 - y * 5.0))) * smoothstep(0.52, 0.70, vnoise(vec2(q * 4.0, y * 3.0) + 5.0)) * smoothstep(1.6, 0.5, y), run = smoothstep(0.62, 0.86, vnoise(vec2(q * 17.0, y * 0.55 + 3.0)));
b *= 0.86 + 0.24 * m; b = mix(b, b * 1.4 + 0.03, sc * 0.35); b *= 1.0 - 0.13 * run; float du = (1.0 - smoothstep(0.06, 0.62, y + 0.34 * (m - 0.5))); if (k < 2) b = mix(b, vec3(0.44, 0.35, 0.26) * (0.8 + 0.4 * m), du * 0.62);
alb = albc(b); rough = 0.36 + 0.4 * du + 0.12 * m; sp = 0.05; if (k == 18) em = alb * 0.05; }
else if (k == 2) { float f = abs(fract(vW.z / 0.2) - 0.5); alb = vec3(0.62, 0.66, 0.66); rough = 0.45; em = vec3(0.60, 0.68, 0.70) * (0.17 + 0.10 * smoothstep(0.5, 0.2, f)) * (0.85 + 0.3 * vnoise(vW.xz * 3.0)); }
else if (k == 3) { alb = vec3(0.022, 0.023, 0.026) * (0.8 + 0.4 * vnoise(vW.xz * 9.0 + y * 7.0)); rough = 0.62; }
else if (k == 4) { alb = vec3(0.50, 0.51, 0.53) * (0.90 + 0.2 * vnoise(vec2((vW.x + vW.z) * 4.0, y * 160.0))); rough = 0.42; metal = 0.9; sp = 0.55; }
else if (k == 5) { alb = vec3(0.76, 0.55, 0.28); rough = 0.24; metal = 1.0; sp = 0.75; }
else if (k == 6) { alb = vec3(0.74, 0.74, 0.72); rough = 0.12; sp = 0.10; em = alb * 0.035; }
else if (k == 7) { em = vec3(1.0, 0.74, 0.42) * 2.4 * q; alb = vec3(0.0); }
else if (k == 8 || k == 13) {
vec3 p = k == 13 ? vec3(vW.xz, 0.0) : vec3(vW.x + y * 0.4, vW.z - y * 0.3, y); vec2 g = vec2(p.x * 0.8 + p.y * 1.5, p.y * 0.5 - p.x * 1.9) + vec2(fbm(p.yx * 2.7 + 3.1), fbm(p.xy * 2.9)) * 1.1; float n1 = fbm(g * vec2(0.7, 1.9)), n2 = fbm(g * vec2(1.6, 4.4) + 7.0), a2 = fwidth(n1), v1 = pow(1.0 - smoothstep(0.0, 0.030 + a2, abs(n1 - 0.5)), 2.5) * smoothstep(0.40, 0.72, vnoise(p.xy * 2.1 + 9.0)), v2 = pow(1.0 - smoothstep(0.0, 0.022 + a2 * 2.0, abs(n2 - 0.52)), 2.0) * smoothstep(0.35, 0.75, vnoise(p.xy * 3.3 + 2.0));
alb = vec3(0.012, 0.011, 0.012) * (0.7 + 0.8 * fbm(p.xy * 3.0)) + vec3(0.34, 0.23, 0.11) * v1 * 0.50 + vec3(0.26, 0.25, 0.24) * v2 * 0.28; rough = 0.10; sp = 0.12;
if (k == 13) { vec2 t = vW.xz / 0.6, ft = abs(fract(t) - 0.5); float jt = smoothstep(0.490, 0.496, max(ft.x, ft.y)), ch = mod(floor(t.x) + floor(t.y), 2.0); alb = mix(alb, vec3(0.42, 0.40, 0.37) * (0.86 + 0.2 * fbm(g)) * (1.0 - 0.45 * v1), ch); alb *= 1.0 - 0.7 * jt; rough = 0.09 + 0.3 * jt; } }
else if (k == 9) { alb = vec3(0.016, 0.015, 0.017); rough = 0.20; sp = 0.09; }
else if (k == 21) { float h2x = dot(vW.xz, abs(T0.xz)), f = fract(h2x / 0.12), a2x = 1.0 - smoothstep(0.3, 0.8, fwidth(h2x / 0.12)); N = normalize(N + T0 * (f - 0.5) * 1.5 * a2x); alb = vec3(0.028, 0.024, 0.024) * mix(1.0, 0.45 + 1.1 * smoothstep(0.0, 0.5, f) * smoothstep(1.0, 0.5, f), a2x); rough = 0.26; sp = 0.16; em = vec3(1.0, 0.66, 0.34) * 0.10 * exp(-y * 1.7) * (0.6 + 0.4 * f); }
else if (k == 10) { alb = vec3(0.035, 0.115, 0.045) * (0.6 + 0.9 * q); rough = 0.42; wrap = 0.35; }
else if (k == 11) { float f = fract(y / 0.030); alb = vec3(0.10, 0.105, 0.11) * mix(0.12, 1.0, smoothstep(0.30, 0.55, f)); rough = 0.55; }
else if (k == 12) { alb = vec3(0.70, 0.69, 0.66) * (0.86 + 0.2 * vnoise((vW.xz + y) * 190.0)); rough = 0.95; wrap = 0.35; em = alb * 0.03; }
else if (k == 14) { em = mix(vec3(1.0, 0.03, 0.02), vec3(0.05, 0.85, 0.16), clamp(uOp, 0.0, 1.0)) * (1.1 + 1.1 * q); alb = vec3(0.0); }
else if (k == 15) { em = vec3(1.0, 0.80, 0.50) * 2.2 * (1.0 - clamp(uOp, 0.0, 1.0)); alb = vec3(0.004); }
else if (k == 17) { float f = pow(1.0 - max(dot(N, V), 0.0), 3.0); alb = vec3(0.02); rough = 0.06; em = (min(uSkyA, vec3(0.05)) * 0.5 + uLight * 0.4 + vec3(0.045, 0.036, 0.028)) * (0.35 + 0.65 * smoothstep(0.25, 0.75, vnoise(vec2((rN.x + rN.z) * 2.4, rN.y * 1.2)))) * (1.0 - 0.5 * smoothstep(1.2, 2.2, y)) + vec3(0.9, 0.7, 0.45) * 0.08 * f; }
else if (k == 19) { float g = fbm(vec2((vW.x + vW.z) * 26.0, y * 0.9)); alb = vec3(0.105, 0.055, 0.028) * (0.62 + 0.75 * g); rough = 0.34; sp = 0.05; }
else { alb = vec3(0.085, 0.074, 0.066) * (0.92 + 0.12 * vnoise(vW.xz * 6.0 + y * 5.0)); rough = 0.8; }
if (k > 2 && k != 7 && k != 10 && k != 14 && k != 15) { alb *= q; em *= q; } if (sp > 0.0) em += mix(vec3(0.05), alb, metal) * sp * room * (uSkyA * 6.0 + uLight * 2.5 + uWCol * 0.05 + vec3(0.30, 0.24, 0.17));
}
#endif
#if !defined(SPLIT) || defined(DRESS) || defined(METAL)
if (uMat >= 30 && uMat <= 39 && uMat != 34) {
vec3 an = abs(vN); bool top = an.y > max(an.x, an.z) * 1.2, sx = an.x > an.z; vec2 q = top ? vW.xz : vec2(sx ? vW.z : vW.x, vW.y); vec3 tu = top || !sx ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), tv = top ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
float px = max(fwidth(q.x), fwidth(q.y)), low = top ? 1.0 : smoothstep(0.0, 0.5, vW.y);
if (CLOTH && uMat == 30) {
float sway = LOWG ? 0.0 : uRM.x * (1.0 - smoothstep(0.3, 3.4, vW.y)) * sin(uTime * 1.1 + q.x * 0.8), ph = q.x * 12.5 + 7.0 * vnoise(vec2(q.x * 1.3, vW.y * 0.22 + 0.3)) + sway, near = 1.0 - smoothstep(0.35, 1.3, px * 17.0), deep = 0.7; if (!LOWG) { ph += 3.2 * vnoise(vec2(q.x * 2.1 + 4.0, vW.y * 0.55)); deep = 0.35 + 0.65 * vnoise(vec2(q.x * 1.7, vW.y * 0.3 + 8.0)); }
float f = sin(ph + 0.5 * sin(ph)) * 0.74 + 0.26 * sin(ph * 2.37 + 1.0), d = (cos(ph) * 0.72 + 0.3 * cos(ph * 2.37 + 1.0)) * deep; f = mix(0.35, f, deep); if (top) { f = 0.6; d = 0.0; }
N = normalize(N + tu * d * 0.95 * near); alb *= mix(0.62, mix(0.16, 1.12, smoothstep(-0.95, 0.75, f)), near) * (0.6 + 0.4 * low) * (1.0 + 1.4 * pow(1.0 - max(dot(N, V), 0.0), 2.5)); rough = 0.92; metal = 0.0;
} else if (CLOTH && uMat == 31) {
float ph = q.x * 41.9, near = 1.0 - smoothstep(0.35, 1.4, px * 41.9), f = sin(ph), lap = fract(q.x / 1.05), run = vnoise(vec2(q.x * 3.1, q.y * 0.35)), st = smoothstep(0.52, 0.86, LOWG ? run : vnoise(vec2(q.x * 7.0, q.y * 0.4 + 3.0)));
N = normalize(N + tu * cos(ph) * 0.62 * near); alb *= mix(0.8, 0.52 + 0.5 * smoothstep(-1.0, 0.6, f), near) * (0.75 + 0.45 * run) * (1.0 - 0.6 * (1.0 - smoothstep(0.004, 0.012 + px, min(lap, 1.0 - lap))));
vec2 sc = vec2((fract(q.x / 0.45) - 0.5) * 0.45, min(abs(q.y - 0.35), min(abs(q.y - 1.5), abs(q.y - 2.62)))); float dt = length(sc); alb *= 1.0 - 0.7 * (1.0 - smoothstep(0.012, 0.018, dt)) * near;
float old = clamp((uCol.r / max(uCol.b, 0.02) - 1.0) * 0.8, 0.07, 1.0); vec3 rust = vec3(0.34, 0.13, 0.05) * (0.7 + 0.6 * run); alb = mix(alb, rust, clamp(st * 0.55 * old + (1.0 - smoothstep(0.0, 0.35, vW.y)) * 0.35 * old, 0.0, 0.85)); rough = 0.5 + 0.35 * st; metal = 0.35 * (1.0 - st);
} else if (CLOTH && uMat == 32) {
vec2 e = abs(fract(vec2(q.x / 1.22, q.y / 2.44 + 0.02)) - 0.5) * vec2(1.22, 2.44), j = vec2(0.61, 1.22) - e; float ed = min(j.x, j.y), gr = nz(vec2(q.x * 9.0, q.y * 0.9)), sf = nz(q * vec2(5.0, 3.1) + 9.0), kick = (1.0 - smoothstep(0.05, 0.5, vW.y)) * 0.16;
float wn = smoothstep(0.68, 0.72, sf + kick + 0.15 * (1.0 - smoothstep(0.0, 0.05, ed))); vec2 sq = abs(fract(q / 0.3) - 0.5) * 0.3; float scr = (1.0 - smoothstep(0.004, 0.007 + px * 0.5, length(vec2(j.x - 0.03, 0.15 - sq.y)))) * (1.0 - smoothstep(0.004, 0.02, px));
alb = mix(alb * (0.82 + 0.3 * gr) * (0.85 + 0.3 * sf), vec3(0.36, 0.22, 0.11) * (0.7 + 0.6 * gr), wn * 0.85) * (1.0 - 0.75 * (1.0 - smoothstep(0.0015, 0.005 + px, ed))) * (1.0 - 0.5 * scr); rough = mix(0.55, 0.85, wn); metal = 0.0;
} else if (CLOTH && uMat == 33) {
vec2 b = uRM.y > 0.5 ? q.yx : q; float w = uRM.y > 0.5 ? 0.062 : 0.112, r = b.y / w, id = floor(r), f = fract(r), near = 1.0 - smoothstep(0.3, 0.9, px / w), g = smoothstep(0.0, 0.05, f - 0.03) * (1.0 - smoothstep(0.86, 0.9, f)), h = hash2(vec2(id, floor(b.x / 2.6 + hash2(vec2(id, 4.0)))));
float gn = nz(vec2(b.x * 1.7 + id * 3.7, f * 2.6 + id)); N = normalize(N + (uRM.y > 0.5 ? tu : tv) * (smoothstep(0.62, 0.9, f) - (1.0 - smoothstep(0.03, 0.26, f))) * 0.55 * near);
alb *= (0.72 + 0.5 * h) * (0.66 + 0.62 * gn) * mix(0.82, mix(0.05, 1.0, g), near); rough = uRM.x; metal = 0.0;
} else if (METL && uMat == 35) {
float br = px > 0.0026 ? 0.5 : mix(vnoise(vec2(dot(vW.xz, vec2(31.0, 17.0)), vW.y * 420.0)), 0.5, smoothstep(0.0008, 0.0026, px)); rough = 0.3 + 0.12 * br; metal = 1.0; vec3 r0 = reflect(-V, N); float hi = smoothstep(-0.1, 0.35, r0.y) * (1.0 - smoothstep(0.45, 0.95, r0.y)), sd = 0.5 + 0.5 * sin(atan(r0.x, r0.z) * 3.0 + 0.8);
em += alb * ((uSkyA + uLight * 0.5) * (0.5 + 1.2 * hi) + vec3(1.0, 0.8, 0.55) * (0.035 + 0.30 * hi * hi * sd) + lamp * (0.16 + 0.55 * hi * sd)) * (0.8 + 0.35 * br) * mix(0.4, 1.0, low);
} else if (METL && uMat == 37) {
float sf = nz(q * 2.3 + 5.0), scr = px > 0.02 || LOWG ? 0.0 : smoothstep(0.78, 0.86, vnoise(vec2(q.x * 26.0 + q.y * 9.0, q.y * 2.6 - q.x * 1.3))) * (1.0 - smoothstep(0.004, 0.02, px)); alb = alb * (0.72 + 0.5 * sf) * mix(0.75, 1.0, low) + vec3(0.10) * scr; rough = clamp(rough + 0.25 * (sf - 0.4), 0.12, 0.95);
} else if (CLOTH && uMat == 38) {
float rail = 1.24, near = 1.0 - smoothstep(0.006, 0.03, px);
if (vW.y < rail && !top) { float f = fract(q.x / 0.075), g = smoothstep(0.0, 0.16, f) * (1.0 - smoothstep(0.72, 0.8, f)); alb = vec3(0.075, 0.045, 0.026) * (0.7 + 0.6 * nz(vec2(q.x * 13.0, q.y * 0.8))) * mix(0.75, mix(0.12, 1.1, g), near); N = normalize(N + tu * (f - 0.4) * 0.9 * near * g); rough = 0.42; }
else { vec2 e = (0.5 - abs(fract(vec2(q.x / 1.9, (q.y - rail) / 2.3)) - 0.5)) * vec2(1.9, 2.3); float ed = min(e.x, e.y); alb *= (0.85 + 0.3 * vnoise(q * 90.0)) * (0.9 + 0.2 * hash2(floor(vec2(q.x / 1.9, (q.y - rail) / 2.3)))) * mix(0.12, 1.0, smoothstep(0.012, 0.03 + px, ed)); N = normalize(N + (e.x < e.y ? tu * sign(fract(q.x / 1.9) - 0.5) : tv * sign(fract((q.y - rail) / 2.3) - 0.5)) * (1.0 - smoothstep(0.02, 0.1, ed)) * 0.5); rough = 0.95;
float gl = exp(-max(vW.y - rail - 0.03, 0.0) * 5.0); em += vec3(1.0, 0.62, 0.28) * (gl * 0.022 + (1.0 - smoothstep(0.012, 0.02 + px, abs(vW.y - rail - 0.02))) * 0.55); }
metal = 0.0;
} else if (CLOTH) {
float l1 = vnoise(q * 34.0 + vW.y * 9.0), l2 = vnoise(q * 71.0 + 5.0), near = 1.0 - smoothstep(0.01, 0.05, px); alb *= mix(0.8, 0.25 + 1.25 * l1 * (0.5 + l2), near) * mix(0.7, 1.15, smoothstep(0.1, 1.0, vW.y)); N = normalize(N + (tu * (l1 - 0.5) + tv * (l2 - 0.5)) * 1.4 * near); rough = 0.8; metal = 0.0;
}
}
if (uMat == 34) { vec4 t = texture(uTex, uUV.xy + vT * uUV.zw); alb = albc(t.rgb * uMul) * (0.86 + 0.2 * vnoise(vT * 23.0 + vW.xy * 3.0)); rough = 0.7; metal = 0.0; }
#endif
#if !defined(SPLIT) || defined(BASE)
if (uMat == 6) {
float pz = vW.z / 0.15, row = floor(pz), gp = smoothstep(0.0, 0.07, min(fract(pz), 1.0 - fract(pz)));
float grain = nz(vec2(vW.x * 2.2 + row * 7.3, fract(pz) * 3.0)) ;
alb *= (0.62 + 0.45 * hash2(vec2(row, floor(vW.x / 2.4 + hash2(vec2(row, 1.0)))))) * (0.75 + 0.5 * grain) * mix(0.15, 1.0, gp); rough = 0.62;
}
if (uMat >= 7 && uMat <= 10) {
vec3 an = abs(vN); bool top = an.y > max(an.x, an.z), sx = an.x > an.z;
vec2 q = top ? vW.xz : sx ? vW.zy : vW.xy;
vec3 tu = top || !sx ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), tv = top ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
if (uMat == 9) {
float g = nz(vec2(q.x * 1.3 + q.y * 0.2, q.y * 24.0)), rg = sin((q.y + 0.25 * nz(q * 2.0)) * 70.0) * 0.5 + 0.5;
alb *= (0.72 + 0.5 * g) * (0.9 + 0.12 * rg); rough = min(rough, 0.32);
} else {
float sh = pow(1.0 - max(dot(N, V), 0.0), 2.2);
if (!top && uMat != 10) {
vec2 d = vec2(q.x + q.y, q.x - q.y) / 0.2, f = fract(d), e2 = min(f, 1.0 - f);
float puff = smoothstep(0.0, 0.32, min(e2.x, e2.y)), btn = smoothstep(0.035, 0.1, length(e2));
alb *= mix(0.5, 1.0, puff) * mix(0.3, 1.0, btn);
vec2 g = 0.5 - f; g = vec2(g.x + g.y, g.x - g.y);
N = normalize(N - (tu * g.x + tv * g.y) * (1.0 - puff) * 0.8);
} else alb *= 0.9 + 0.2 * nz(q * 7.0);
if (uMat == 7) alb *= 1.0 + 1.4 * sh;
if (uMat == 10) alb *= 1.0 + 0.5 * sh;
if (uMat == 8) rough = min(rough, 0.4);
}
}
#endif
float wet = 0.0;
#if !defined(SPLIT) || defined(GROUND)
if (uMat == 1) {
vec2 q = vW.xz;
if (FLOORK < 0.5) {
vec2 g = abs(fract(q * 0.5) - 0.5); float seam = 1.0 - smoothstep(0.0, 0.018, min(g.x, g.y));
alb *= (0.7 + 0.6 * fbm(q * 0.8)) * (1.0 - seam * 0.6);
rough = mix(0.1, 0.4, smoothstep(0.35, 0.75, fbm(q * 0.3 + 7.0))) + seam * 0.4; wet = 1.0 - smoothstep(0.08, 0.3, rough);
} else if (FLOORK < 1.5) {
float pud = smoothstep(0.5, 0.6, fbm(q * 0.16 + 3.0) - wear * 0.05), fa = 1.0 - smoothstep(0.006, 0.02, fwidth(q.x) + fwidth(q.y)); float ck = 1.0 - smoothstep(0.008, 0.03 + fwidth(q.x), abs(fbm(q * 0.22 + 31.0) - 0.47) * 1.6);
alb *= 1.7 * (0.55 + 0.9 * fbm(q * 1.4)) * mix(1.0, 0.5, pud) * (1.0 + 0.5 * wear * (1.0 - pud)) * (1.0 - 0.45 * ck) * mix(1.0, 0.62 + 0.9 * vnoise(q * 95.0), keep(fwidth(q.x) + fwidth(q.y), 95.0) * (1.0 - pud) * 0.8); rough = mix(0.6, 0.05, pud); wet = pud;
vec2 rip = vec2(vnoise(q * 9.0 + uTime * 0.6), vnoise(q * 9.0 - uTime * 0.5)) - 0.5; N = normalize(N + vec3(rip.x, 0.0, rip.y) * 0.04 * pud);
} else if (FLOORK < 2.5) {
float px = fwidth(q.x) + fwidth(q.y), fa = 1.0 - smoothstep(0.012, 0.05, px), n1 = fbm(q * 0.8), w = smoothstep(0.3, 0.72, wear * 1.15 + (n1 - 0.5) * 0.9), g1 = vnoise(q * vec2(96.0, 17.0) + n1 * 9.0), g2 = vnoise(vec2(q.x * 21.0 + q.y * 44.0, q.y * 52.0 - q.x * 78.0));
vec3 grass = mix(vec3(0.40, 0.50, 0.15), vec3(0.92, 0.78, 0.36), clamp(n1 * 1.5 - 0.25 + 0.25 * vnoise(q * 0.23), 0.0, 1.0)), earth = vec3(0.78, 0.60, 0.42) * (0.78 + 0.4 * fbm(q * 2.5));
grass *= mix(0.92, 0.48 + 0.72 * max(g1, g2), keep(px, 115.0)) * mix(1.0, 0.72 + 0.56 * vnoise(q * vec2(17.0, 7.0) + n1 * 5.0), keep(px, 14.0)); vec3 pb = fa > 0.0 ? pebbles(q, 7.0, 0.88) * fa * w : vec3(0.0); float fp = fa > 0.0 ? prints(q, 0.6, px) * w * fa : 0.0;
alb *= mix(grass, earth, w) * 1.7 * (1.0 + pb.x * 0.8 - fp * 0.15); N = normalize(N + vec3(pb.y, 0.0, pb.z) * 0.45); rough = 0.93;
} else if (FLOORK < 3.5) {
vec2 g = abs(fract(q / 2.4) - 0.5); float seam = 1.0 - smoothstep(0.0, 0.012, min(g.x, g.y));
alb *= (0.75 + 0.35 * fbm(q * 0.35)) * (1.0 - seam * 0.5); rough = 0.36 + 0.12 * fbm(q * 0.6) + seam * 0.3;
} else if (FLOORK < 4.5) {
vec2 g = abs(fract(q / 1.2) - 0.5); float gap = 1.0 - smoothstep(0.0, 0.02, min(g.x, g.y)), pud = smoothstep(0.56, 0.66, fbm(q * 0.13 + 11.0));
float fa = 1.0 - smoothstep(0.006, 0.02, fwidth(q.x) + fwidth(q.y)), st = smoothstep(0.55, 0.75, fbm(q * 0.6 + 40.0));
alb *= 1.5 * (0.7 + 0.35 * hash2(floor(q / 1.2))) * (0.85 + 0.3 * fbm(q * 1.7)) * (1.0 - gap * 0.6) * mix(1.0, 0.5, pud) * (1.0 + 0.25 * wear - 0.22 * st) * mix(1.0, 0.7 + 0.65 * vnoise(q * 88.0), keep(fwidth(q.x) + fwidth(q.y), 88.0) * (1.0 - pud));
rough = mix(0.58, 0.06, pud) + gap * 0.3; wet = pud;
} else if (FLOORK > 7.5) {
float px = fwidth(q.x) + fwidth(q.y), fa = 1.0 - smoothstep(0.012, 0.055, px), far = 1.0 - smoothstep(0.25, 1.1, px), n1 = fbm(q * 0.7), n0 = vnoise(q * 0.05), w = smoothstep(0.26, 0.74, wear + (n1 - 0.5) * 0.7);
vec3 pb = vec3(0.0); float fp = 0.0, rp = 0.0, gr = 1.0; vec2 tt = tires(q, vec2(-20.5, -2.4), vec2(-9.0, -7.6), 1.6); vec2 t2 = tires(q, vec2(14.4, 9.8), vec2(12.2, -8.2), 0.9); tt = max(tt, t2 * vec2(0.8, 1.0));
if (LOWG) { if (fa > 0.0) { pb = pebbles(q, 3.7, mix(0.86, 0.96, w)) * fa; fp = prints(q, 0.2 + 0.6 * w, px) * fa; gr = mix(1.0, 0.8 + 0.4 * vnoise(q * 90.0), keep(px, 90.0)); } }
else if (fa > 0.0) { float cl = smoothstep(0.35, 0.8, vnoise(q * 0.42 + 2.0)); pb = pebbles(q, 3.7, mix(mix(0.93, 0.74, cl), 0.97, w)) + pebbles(q + 7.3, 11.0, mix(mix(0.9, 0.6, cl), 0.93, w)) * 0.8 * keep(px, 14.0); pb *= fa; fp = max(prints(q, 0.25 + 0.6 * w, px), prints(q + vec2(0.29, 0.37), 0.7 * w, px)) * fa * (1.0 - tt.x * 0.7); gr = mix(1.0, 0.84 + 0.32 * vnoise(q * 120.0), keep(px, 120.0));
float rs = q.y * 34.0 + 5.0 * vnoise(q * vec2(1.1, 0.6)) + q.x * 6.0; rp = sin(rs) * (1.0 - w) * fa * smoothstep(0.4, 0.75, vnoise(q * 0.33 + 4.0)) * (1.0 - smoothstep(0.1, 0.4, px * 34.0)); }
alb *= mix(0.88, 0.70 + 0.38 * n1, far) * (0.84 + 0.24 * n0) * mix(vec3(0.93, 0.86, 0.82), vec3(1.16, 1.12, 1.06), w * far) * gr * (1.0 + pb.x - fp * 0.24 + rp * 0.06 - tt.x * (0.10 + 0.07 * tt.y * keep(px, 10.0))) ; if (!LOWG) alb *= mix(1.0, 0.86 + 0.28 * vnoise(q * 13.0), fa); N = normalize(N + vec3(pb.y, 0.0, pb.z) * 0.55 + vec3(0.12, 0.0, 0.5) * rp * 0.35 + vec3(0.0, 0.0, 0.16) * tt.y * fa * (1.0 - smoothstep(0.02, 0.05, px))); rough = 0.93;
} else if (FLOORK > 6.5) {
vec2 g = q / 2.4, f = fract(g); float chk = mod(floor(g.x) + floor(g.y), 2.0), vn = abs(fbm(q * 0.45 + floor(g) * 3.1) - 0.5), vein = 1.0 - smoothstep(0.0, 0.035, vn);
float jt = 1.0 - smoothstep(0.0, 0.006, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
alb *= mix(0.07, 1.0, chk) * (0.92 + 0.12 * fbm(q * 2.3)) * mix(1.0, chk > 0.5 ? 0.55 : 2.6, vein * 0.7) * (1.0 - jt * 0.4); rough = 0.11 + jt * 0.3;
} else if (FLOORK > 5.5) {
vec2 g = q / vec2(1.6, 1.1); g.x += mod(floor(g.y), 2.0) * 0.37; vec2 f = fract(g), id = floor(g);
float jt = 1.0 - smoothstep(0.0, 0.025, min(min(f.x, 1.0 - f.x) * 0.69, min(f.y, 1.0 - f.y)));
float px = fwidth(q.x) + fwidth(q.y), fa = 1.0 - smoothstep(0.008, 0.03, px), ed = min(min(f.x, 1.0 - f.x) * 1.6, min(f.y, 1.0 - f.y) * 1.1), chip = 1.0 - smoothstep(0.0, 0.05, ed - 0.05 * vnoise(q * 9.0)), moss = smoothstep(0.52, 0.8, fbm(q * 0.5 + 21.0)) * (1.0 - wear), pit = smoothstep(0.72, 0.9, vnoise(q * 31.0)) * keep(px, 31.0);
alb *= (0.7 + 0.4 * hash2(id)) * (0.75 + 0.45 * fbm(q * 0.9)) * mix(1.0, 0.4, jt) * (1.0 - 0.25 * chip) * (1.0 - 0.3 * pit) * (1.0 + 0.22 * wear) * mix(1.0, 0.8 + 0.4 * vnoise(q * 64.0), keep(px, 64.0)); alb = mix(alb, alb * vec3(0.72, 0.95, 0.5), moss * (0.35 + 0.65 * (jt + chip)));
N = normalize(N + vec3(f.x < 0.5 ? -1.0 : 1.0, 0.0, f.y < 0.5 ? -1.0 : 1.0) * chip * 0.12 * fa); rough = 0.8 - 0.25 * smoothstep(0.6, 0.75, fbm(q * 0.2 + 5.0)) - 0.12 * wear;
} else {
vec2 p = q / 1.3, rr = vec2(1.0, 1.7320508), hh = rr * 0.5, ha = mod(p, rr) - hh, hb = mod(p - hh, rr) - hh, gv = dot(ha, ha) < dot(hb, hb) ? ha : hb, ab = abs(gv);
float ed = 0.5 - max(dot(ab, vec2(0.5, 0.8660254)), ab.x), seam = 1.0 - smoothstep(0.0, 0.035, ed);
alb *= (0.55 + 0.35 * hash2(floor((p - gv) * 2.0))) * (1.0 - seam * 0.5); rough = 0.14 + seam * 0.4;
em += (uLight * 3.0 + vec3(0.01, 0.05, 0.07)) * seam;
}
}
#endif
float a = max(rough * rough, 0.003);
#if defined(LOW) && (defined(DRESS) || defined(METAL))
const bool matt = true; vec3 matK = alb * (1.0 - 0.55 * metal) * (0.96 / PI);
#else
bool matt = a > (LOWG ? 0.2 : 0.6) && uMat != 4; vec3 matK = alb * (1.0 - metal) * (0.96 / PI);
#endif
vec3 F0 = mix(vec3(0.04), alb, metal), dif = alb * (1.0 - metal);
float NV = max(dot(N, V), 1e-3);
vec3 c = em;
float up = N.y * 0.5 + 0.5;
vec3 Lst = normalize(uWC - vW);
float facing = uMat == 4 ? 0.2 + 1.25 * clamp(dot(N, Lst) * 0.5 + 0.5, 0.0, 1.0) * clamp(dot(N, Lst) * 0.5 + 0.5, 0.0, 1.0) : 1.0;
vec3 amb = mix(uGndA, uSkyA, up) * (uMat == 4 ? 0.8 : 1.0) + uLight * (0.35 + 0.4 * up) * facing + uFill * uSkyA * 0.6;
c += dif * (amb * open + lamp) + Fs(F0, NV) * mix(uGndA, uSkyA, up) * (1.0 - rough) * 0.5 * open;
vec3 Wn = normalize(cross(uWX, uWY)), toC = uWC - vW; float dW = length(toC); vec3 Lc = toC / dW;
float area = 4.0 * length(uWX) * length(uWY), face = max(dot(-Lc, Wn), 0.0);
c += dif * uWCol * (area * face / (dW * dW + area * 0.5)) * clamp((dot(N, Lc) + wrap) / (1.0 + wrap), 0.0, 1.0) * 0.32 * sees * open;
vec3 R = reflect(-V, N);
if (!matt) { float den = dot(R, Wn); vec3 hit = den < -1e-3 ? vW + R * (dot(uWC - vW, Wn) / den) : uWC;
vec3 ex = normalize(uWX), ey = normalize(uWY), dd = hit - uWC;
vec3 P = uWC + ex * clamp(dot(dd, ex), -length(uWX), length(uWX)) + ey * clamp(dot(dd, ey), -length(uWY), length(uWY));
vec3 Ls = P - vW; float dl = length(Ls); Ls /= dl;
float aw = clamp(a + 0.6 * length(uWX) / dl, 0.0, 1.0);
vec3 Hh = normalize(Ls + V); float nl = max(dot(N, Ls), 0.0);
if (uMat != 1 || uScrOn < 0.5) c += uWCol * Fs(F0, max(dot(V, Hh), 0.0)) * Dggx(max(dot(N, Hh), 0.0), aw) * Vis(NV, max(nl, 1e-3), aw) * nl * (a / aw) * (a / aw) * 6.0;
}
#if !defined(SPLIT) || defined(GROUND)
if (uMat == 1 && uScrOn > 0.5 && R.z < -0.02) {
float t = (uWC.z - vW.z) / R.z; vec3 h = vW + R * t;
vec2 uv = vec2((h.x - uWC.x) / (2.0 * length(uWX)) + 0.5, (h.y - uWC.y) / (2.0 * length(uWY)) + 0.5);
float edge = max(max(-uv.x, uv.x - 1.0), max(-uv.y, uv.y - 1.0)), inside = 1.0 - smoothstep(0.0, 0.03 + rough * 0.6, edge);
float lod = clamp(rough * 10.0 + log2(1.0 + t) * 0.7, 0.0, 8.0);
vec3 img = lin(textureLod(uScr, clamp(uv, 0.0, 1.0), lod).rgb);
float F = 0.04 + 0.96 * pow(1.0 - NV, 5.0);
c += img * inside * step(0.0, t) * F * (1.0 - rough) * (1.0 - rough) * uScrOn;
}
#endif
for (int i = 0; i < 12; i++) { if (i >= uSpN) break;
vec3 Lv = uSpP[i] - vW; float d2 = dot(Lv, Lv); vec3 L = Lv * inversesqrt(d2);
float cone = smoothstep(uSpA.y, uSpA.x, dot(-L, uSpD[i]));
if (cone > 0.0) c += matt ? matK * uSpC[i] * (cone / d2 * max(dot(N, L), 0.0)) : light1(N, V, L, uSpC[i] * cone / d2, dif, F0, a, wrap);
}
for (int i = 0; i < 8; i++) { if (i >= uPtN) break;
vec3 Lv = uPtP[i] - vW; float d2 = dot(Lv, Lv); if (d2 > 220.0) continue;
if (matt) c += matK * uPtC[i] * (max(dot(N, Lv), 0.0) * inversesqrt(d2) * (1.0 - d2 / 220.0) / (d2 + 0.6) * mix(0.35, 1.0, open)); else c += light1(N, V, Lv * inversesqrt(d2), uPtC[i] * clamp(1.0 - d2 / 220.0, 0.0, 1.0) / (d2 + 0.6) * mix(0.35, 1.0, open), dif, F0, a, wrap);
}
if (uDay > 0.0) c += light1(N, V, uSunD, uSunC * uDay * sees, dif, F0, a, wrap) * open;
float dist = length(vW - uEye);
vec3 vd = (vW - uEye) / dist, fogC = lin(uFog) * 1.6 + uWCol * 0.06 * pow(max(dot(vd, normalize(uWC - uEye)), 0.0), 6.0);
if (uSunH.w > 0.0) { float sw = smoothstep(-0.5, 1.0, dot(normalize(vd.xz + vec2(1e-4)), normalize(uSunH.xz))); fogC = mix(fogC, uSunHF, sw * sw * uSunH.w); }
if (uMat == 4) c += uWCol * 0.06 * pow(1.0 - NV, 4.0) * smoothstep(0.2, 1.0, dot(-V, Lc));
if (uMat == 4 && int(vK + 0.5) < 4) c += (lin(uFog) * 2.2 + uLight * 0.35) * pow(1.0 - NV, 3.0) * 0.55 * (0.5 + 0.5 * up);
c += dif * uFill * (uLight * 1.5 + uSkyA * 3.0);
c = mix(c, fogC, clamp(smoothstep(uFogR.x, uFogR.y, dist) * 0.95 + (1.0 - exp(-dist * 0.012)) * 0.25, 0.0, 1.0));
if (any(isnan(c))) c = vec3(0.0);
o = vec4(outc(min(c, vec3(6.0e4))), 1.0);
#endif
}`,BEAM_VS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uP, uV, uM; out vec3 vW; out vec3 vN; out float vA;
void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = mat3(uM) * aN; vA = aT.y; gl_Position = uP * uV * w; }`,BEAM_FS=`#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; in float vA; uniform vec3 uCol, uEye; uniform float uAl, uTime, uK; out vec4 o;
${GOUT}
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main(){
float f = abs(dot(normalize(vN), normalize(uEye - vW)));
vec3 q = vW * 0.9 + vec3(uTime * 0.12, -uTime * 0.2, 0.0);
float dust = 0.35 + 1.3 * n3(q) * (0.6 + 0.8 * n3(q * 2.7 + 5.0));
float near = smoothstep(0.5, 3.0, length(vW - uEye));
float al = uAl * pow(max(1.0 - vA, 0.0), 1.5) * (0.12 + 0.88 * pow(f, 1.6)) * dust * near;
o = vec4(outc(lin(uCol) * al * uK), al);
}`,PT_VS=`#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uP, uV; uniform float uT, uPx; out float vD;
void main(){ vec3 p = aP; p.x += sin(uT * 0.15 + aP.z) * 0.7; p.y = mod(aP.y + uT * 0.12, 9.0) + 0.4; p.z += cos(uT * 0.11 + aP.x) * 0.5;
vec4 v = uV * vec4(p, 1.0); vD = -v.z; gl_Position = uP * v; gl_PointSize = clamp(70.0 * uPx / max(vD, 1.0), 1.0, 48.0); }`,PT_FS=`#version 300 es
precision highp float; in float vD; uniform vec3 uCol; out vec4 o;
${GOUT}
void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(c)) * 0.03 * smoothstep(2.0, 6.0, vD); o = vec4(outc(lin(uCol) * a), a); }`,SKY_VS=`#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uP, uV; uniform vec3 uEye; out vec3 vD;
void main(){ vD = aP; gl_Position = uP * uV * vec4(uEye + aP * 80.0, 1.0); }`,SKY_FS=`#version 300 es
precision highp float;
in vec3 vD; uniform int uSky; uniform float uT; uniform vec3 uGlow, uFog, uWCol; out vec4 o;
${GOUT}
${GNOISE}
float hs(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
void main(){
vec3 d = normalize(vD); float h = d.y; vec3 c;
if (uSky == 4) {
vec3 sd = normalize(vec3(0.601, 0.061, -0.797)); float mu = max(dot(d, sd), 0.0);
float w = smoothstep(-0.5, 1.0, dot(normalize(d.xz + vec2(1e-4)), normalize(sd.xz))), w2 = w * w;
vec3 hor = mix(vec3(0.1, 0.08, 0.16), vec3(1.55, 0.5, 0.14), w2);
c = mix(hor, mix(vec3(0.2, 0.09, 0.17), vec3(0.62, 0.2, 0.2), w), smoothstep(0.0, 0.12, h));
c = mix(c, vec3(0.045, 0.035, 0.12), smoothstep(0.08, 0.4, h));
c = mix(c, vec3(0.006, 0.008, 0.03), smoothstep(0.32, 0.9, h));
c += vec3(1.5, 0.55, 0.16) * pow(mu, 7.0) * 0.6 + vec3(3.2, 1.4, 0.5) * pow(mu, 110.0) * 0.7 + vec3(34.0, 19.0, 8.0) * smoothstep(0.99935, 0.99965, mu);
if (h > 0.0) {
vec2 uv = d.xz / (h + 0.1) * vec2(0.7, 2.4) + vec2(uT * 0.004, 0.0);
float cl = smoothstep(0.52, 0.82, fbm(uv)) * smoothstep(0.03, 0.14, h) * (1.0 - smoothstep(0.5, 0.85, h));
c = mix(c, mix(vec3(0.06, 0.035, 0.08), vec3(2.0, 0.7, 0.32), clamp(w2 * 0.85 + pow(mu, 3.0), 0.0, 1.0)), cl * 0.8);
float st = hs(floor(d * 520.0));
c += step(0.9982, st) * smoothstep(0.3, 0.75, h) * (1.0 - 0.8 * w) * (0.6 + 0.4 * sin(uT * 2.0 + st * 60.0)) * vec3(1.0, 1.05, 1.25);
float vv = dot(d, normalize(vec3(0.736, 0.358, -0.575)));
c += vec3(5.0, 4.6, 4.0) * smoothstep(0.999993, 0.999998, vv) + vec3(0.2, 0.17, 0.15) * pow(max(vv, 0.0), 3000.0);
} else c = hor * 0.85;
o = vec4(outc(c), 1.0); return;
}
if (uSky == 2) {
vec3 sd = normalize(vec3(0.5, 0.07, -0.86)); float mu = max(dot(d, sd), 0.0);
c = mix(vec3(1.7, 0.66, 0.28), vec3(0.95, 0.38, 0.42), smoothstep(0.0, 0.16, h));
c = mix(c, vec3(0.1, 0.12, 0.32), smoothstep(0.12, 0.68, h));
c += vec3(1.8, 0.85, 0.35) * pow(mu, 8.0) * 0.9 + vec3(4.0, 2.2, 1.0) * pow(mu, 90.0) + vec3(60.0, 40.0, 22.0) * smoothstep(0.99935, 0.99965, mu);
if (h > 0.0) {
vec2 uv = d.xz / (h + 0.1) * 1.4 + vec2(uT * 0.006, 0.0);
float cl = smoothstep(0.42, 0.78, fbm(uv)), lit = smoothstep(0.42, 0.78, fbm(uv + sd.xz * 0.12));
vec3 cc = mix(vec3(0.25, 0.12, 0.2), vec3(2.6, 1.25, 0.6), clamp(0.55 + (cl - lit) * 2.5 + pow(mu, 3.0) * 0.8, 0.0, 1.0));
c = mix(c, cc, cl * smoothstep(0.0, 0.1, h) * 0.9);
}
} else {
c = mix(lin(uGlow) * 4.0 + uWCol * 0.04 * max(-d.z, 0.0), vec3(0.0015, 0.002, 0.007), smoothstep(-0.02, 0.45, h));
if (uSky != 3) c += vec3(0.35, 0.16, 0.06) * exp(-max(h, 0.0) * 30.0) * 0.25;
float st = hs(floor(d * 520.0));
if (uSky == 3) { float mw = dot(d, normalize(vec3(0.42, 0.62, -0.66))), band = exp(-mw * mw * 30.0) * smoothstep(0.0, 0.3, h);
c += vec3(0.05, 0.045, 0.06) * band * (0.4 + 0.9 * fbm(d.xz * 9.0 + d.y * 4.0)) + step(0.9965, st) * band * vec3(0.7, 0.75, 0.9); }
c += step(0.9975, st) * smoothstep(0.03, 0.2, h) * (0.55 + 0.45 * sin(uT * 2.0 + st * 60.0)) * vec3(1.2, 1.3, 1.5);
vec3 md = normalize(vec3(-0.55, 0.38, 0.75)); float mm = max(dot(d, md), 0.0);
c += vec3(5.0, 5.0, 4.6) * smoothstep(0.99955, 0.99975, mm) + vec3(0.06, 0.07, 0.1) * pow(mm, 40.0);
if (h > 0.0) { vec2 uv = d.xz / (h + 0.12) * 1.2 + vec2(uT * 0.004, 0.0); float cl = smoothstep(0.5, 0.85, fbm(uv));
c = mix(c, vec3(0.012, 0.012, 0.02) + uWCol * 0.02 * max(-d.z, 0.0) + vec3(0.05, 0.05, 0.07) * pow(mm, 6.0), cl * 0.7); }
float ang = atan(d.x, d.z), cell = floor(ang * 46.0), bh = (0.012 + 0.07 * pow(hs(vec3(cell, 1.0, 2.0)), 3.0)) * smoothstep(-0.35, 0.2, d.z + 0.0) ;
if (uSky != 3 && h < bh && h > -0.02) { vec2 wc = vec2(fract(ang * 46.0) * 6.0, h * 260.0); float win = step(0.62, hs(vec3(floor(wc), cell))) * step(0.25, fract(wc.x)) * step(0.3, fract(wc.y));
c = vec3(0.004, 0.004, 0.007) + win * vec3(1.2, 0.85, 0.45) * 0.6; }
}
c = mix(c, lin(uFog) * 1.6, smoothstep(0.0, -0.04, h));
o = vec4(outc(c), 1.0);
}`,FX_VS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
uniform mat4 uP, uV; uniform float uT, uPx; uniform vec4 uE[24], uK[24], uD[24]; uniform vec3 uC[24];
out vec3 vC; out float vA;
float hh(float x) { return fract(sin(x * 91.7 + 3.1) * 43758.5453); }
void main(){
float fi = floor(aN.x + 0.01), tr = floor(fract(aN.x + 0.01) * 8.0 + 0.5);
int i = int(fi); vec4 e = uE[i], k = uK[i]; vec3 p = e.xyz, col = uC[i]; float a = 0.0, sz = 1.0;
if (k.x < 0.5) {
float st = k.w, life = k.z; bool willow = st > 0.5 && st < 1.5, ring = st > 2.5 && st < 3.5;
float age = uT - e.w - tr * (willow ? 0.085 : 0.042);
if (age < 0.0) {
float u = 1.0 + age / 1.1, rise = uD[i].x > 0.5 ? uD[i].x : 30.0;
if (aN.y < 0.06 && u > 0.0) {
p = vec3(e.x + 0.35 * sin(u * 9.0 + e.z) * (1.0 - u), mix(e.y - rise, e.y, 1.0 - (1.0 - u) * (1.0 - u)), e.z);
a = 0.85 * (1.0 - tr * 0.17) * (0.8 + 0.2 * sin(uT * 40.0 + aN.z * 20.0)); col = vec3(1.0, 0.72, 0.42); sz = 0.65 * (1.0 - tr * 0.12);
}
} else {
vec3 dir = aP;
if (ring) { vec3 ax = normalize(vec3(0.35 * sin(e.x * 1.7), 0.25, 1.0)); dir = normalize(dir - dot(dir, ax) * ax + vec3(1e-4)); }
float sp = k.y * (ring ? 0.97 + 0.03 * aN.z : 0.72 + 0.28 * aN.z), dg = willow ? 2.6 : 1.7, gr = willow ? 1.25 : 0.9;
p = e.xyz + dir * sp * (1.0 - exp(-age * dg)) / dg - vec3(0.0, gr * age * age, 0.0);
float f = age / life;
a = f > 1.0 ? 0.0 : 1.1 * pow(1.0 - f, 1.4) * (0.75 + 0.25 * sin(uT * 31.0 + aN.y * 57.0));
if (st > 1.5 && st < 2.5) { a *= f < 0.45 ? 1.0 : step(0.55, hh(aN.y * 77.0 + floor(uT * 22.0))) * 2.2; col = mix(vec3(1.0, 0.92, 0.7), col, 0.3); }
if (st > 3.5) col = mix(vec3(1.0, 0.95, 0.85), col, smoothstep(0.26, 0.42, f));
if (willow) col = mix(vec3(1.0, 0.8, 0.42), vec3(1.0, 0.52, 0.18), f);
a *= tr < 0.5 ? 1.0 : 0.55 * (1.0 - tr * 0.17); sz = 1.0 - tr * 0.15;
if (aN.y < 0.03 && tr < 0.5) { float fa = exp(-age * 10.0); a = max(a, 1.4 * fa); sz = max(sz, 2.4 * fa); col = mix(col, vec3(1.0), 0.5); }
}
} else {
float since = uT - e.w - tr * 0.03, la = mod(since + aN.y * k.z, k.z), born = since - la;
vec3 dir = normalize(uD[i].xyz + aP * uD[i].w);
p = e.xyz + dir * k.y * (0.8 + 0.4 * aN.z) * la - vec3(0.0, 3.2 * la * la, 0.0);
a = (born < 0.0 || born > k.w) ? 0.0 : pow(1.0 - la / k.z, 1.3) * (1.0 - tr * 0.2); sz = 1.0 - tr * 0.15;
}
vC = col; vA = a;
vec4 v = uV * vec4(p, 1.0);
gl_Position = a > 0.003 ? uP * v : vec4(2.0, 2.0, 2.0, 1.0);
gl_PointSize = clamp((k.x < 0.5 ? 520.0 : 300.0) * uPx * sz / max(-v.z, 1.0), 1.5, 40.0);
}`,FX_FS=`#version 300 es
precision highp float; in vec3 vC; in float vA; out vec4 o;
${GOUT}
void main(){ float r = length(gl_PointCoord - 0.5), core = smoothstep(0.16, 0.0, r); float a = vA * (smoothstep(0.5, 0.0, r) * 0.55 + core); o = vec4(outc((lin(vC) * 2.6 + core * 1.5) * a), a); }`,BLOB_VS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=3) in vec4 iA; layout(location=5) in vec4 iC;
uniform mat4 uP, uV; uniform vec3 uMe; uniform vec4 uMov[16]; uniform int uMovN, uOwn; uniform ivec4 uHero[4]; out vec2 vQ; out float vK;
void main(){ int mode = int(iC.z + 0.0001); vec2 xz = iA.xy; vK = 1.0;
if (uOwn == 1) { vK = iA.w; vQ = aP.xy * 2.0; gl_Position = uP * uV * vec4(xz.x + aP.x * iA.z, iC.w + 0.012, xz.y + aP.y * iA.z, 1.0); return; }
for (int k = 0; k < 4; k++) if (any(equal(uHero[k], ivec4(gl_InstanceID)))) { vQ = vec2(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
if (mode == 0 || mode == 3) {
for (int k = 0; k < 16; k++) { if (k >= uMovN) break; vec4 mv = uMov[k]; vec2 d = xz - mv.xy; float dl = length(d);
if (abs(iC.w - mv.z) < 0.5 && dl < mv.w && dl > 0.02) xz = mv.xy + d / dl * mix(dl, mv.w, 0.85); }
vec2 d = xz - uMe.xz; float dl = length(d);
if (abs(iC.w - uMe.y) < 0.5 && dl < 0.5) xz = uMe.xz + (dl > 0.001 ? d / dl : vec2(1.0, 0.0)) * 0.5;
}
vQ = aP.xy * 2.0; gl_Position = mode == 10 ? vec4(2.0, 2.0, 2.0, 1.0) : uP * uV * vec4(xz.x + aP.x * 0.95, iC.w + 0.012, xz.y + aP.y * 0.8, 1.0); }`,BLOB_FS=`#version 300 es
precision highp float; in vec2 vQ; in float vK; uniform float uK; out vec4 o;
void main(){ float r = length(vQ); o = vec4(0.0, 0.0, 0.0, min(0.92, smoothstep(1.0, 0.15, r) * uK * vK)); }`,FULL_VS=`#version 300 es
out vec2 vU; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vU = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`,DOWN_FS=`#version 300 es
precision highp float; in vec2 vU; uniform sampler2D uSrc; uniform vec2 uTx; uniform float uThr, uPre, uDec; out vec4 o;
vec3 s(vec2 d) { return texture(uSrc, vU + d * uTx).rgb; }
void main(){
vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2)), d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0)), g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2));
vec3 j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
vec3 r = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
r *= uDec;
if (uPre > 0.5) { float br = max(r.r, max(r.g, r.b)), kn = uThr * 0.5, q = clamp(br - uThr + kn, 0.0, 2.0 * kn); q = q * q / (4.0 * kn + 1e-4);
r *= max(q, br - uThr) / max(br, 1e-4); r = min(r, vec3(40.0)); }
o = vec4(r, 1.0);
}`,UP_FS=`#version 300 es
precision highp float; in vec2 vU; uniform sampler2D uSrc; uniform vec2 uTx; uniform float uK; out vec4 o;
vec3 s(vec2 d) { return texture(uSrc, vU + d * uTx).rgb; }
void main(){ vec3 r = s(vec2(0)) * 4.0 + (s(vec2(-1, 0)) + s(vec2(1, 0)) + s(vec2(0, -1)) + s(vec2(0, 1))) * 2.0 + s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1));
o = vec4(r / 16.0 * uK, 1.0); }`,SHAFT_FS=`#version 300 es
precision highp float; in vec2 vU; uniform sampler2D uSrc; uniform vec2 uL; uniform float uK; out vec4 o;
void main(){ vec2 d = (vU - uL) * (0.92 / 48.0), uv = vU; vec3 acc = vec3(0.0); float w = 1.0;
for (int i = 0; i < 48; i++) { uv -= d; acc += texture(uSrc, uv).rgb * w; w *= 0.962; }
o = vec4(acc * (uK / 48.0), 1.0); }`,FINAL_FS=`#version 300 es
precision highp float; in vec2 vU;
uniform sampler2D uHdr, uBloom, uShaft; uniform float uBloomK, uShaftK, uExpo, uDec, uTime, uBar, uVig, uCA, uGrain, uSat, uCon, uDirt;
uniform vec3 uLift, uGain; uniform vec2 uRes; uniform float uNos; out vec4 o;
float hh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 acesT(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float dirt(vec2 uv) { vec2 p = uv * vec2(uRes.x / uRes.y, 1.0) * 3.0; float s = 0.0;
for (int i = 0; i < 6; i++) { vec2 c = vec2(hh(vec2(float(i), 1.3)) * 3.0 * uRes.x / uRes.y, hh(vec2(float(i), 7.1)) * 3.0); s += smoothstep(0.55, 0.0, length(p - c)) * (0.4 + 0.6 * hh(vec2(float(i), 3.3))); }
return s; }
void main(){
vec2 uv = vU, dc = uv - 0.5; float ca = uCA * dot(dc, dc);
vec3 h = vec3(texture(uHdr, uv - dc * ca).r, texture(uHdr, uv).g, texture(uHdr, uv + dc * ca).b) * uDec;
vec3 bl = texture(uBloom, uv).rgb;
if (uNos > 0.002) { float e = smoothstep(0.16, 0.60, length(dc * vec2(1.0, 0.86))) * uNos; vec3 b = h; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854 + 0.39, r = (i % 2 == 0 ? 0.009 : 0.019) * e; b += texture(uHdr, uv + vec2(cos(a), sin(a) * uRes.x / uRes.y) * r).rgb * uDec; } h = mix(h, b / 9.0, min(1.0, e * 2.0)); bl *= 1.0 + 1.3 * uNos; }
vec3 c = h + bl * uBloomK * (1.0 + uDirt * dirt(uv)) + texture(uShaft, uv).rgb * uShaftK;
c = acesT(c * uExpo);
float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
c = mix(vec3(l), c, uSat);
c = mix(uLift, vec3(1.0), c) * uGain;
c = pow(max(c, 0.0), vec3(1.0 / 2.2));
c = clamp((c - 0.5) * uCon + 0.5, 0.0, 1.0);
c *= 1.0 - uVig * dot(dc, dc) * 1.8;
if (uNos > 0.002) { float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722)), lk1 = smoothstep(0.95, 0.0, distance(uv, vec2(1.06 + 0.05 * sin(uTime * 0.31), 0.92 + 0.10 * sin(uTime * 0.23)))), lk2 = smoothstep(0.75, 0.0, distance(uv, vec2(-0.08, 0.20 + 0.08 * sin(uTime * 0.27 + 2.0))));
vec3 w = mix(vec3(l2), c, 0.66) * vec3(1.10, 0.985, 0.80) + vec3(0.050, 0.030, 0.012); w = 1.0 - (1.0 - w) * (1.0 - vec3(0.62, 0.30, 0.09) * lk1 * lk1 * 0.85) * (1.0 - vec3(0.50, 0.20, 0.08) * lk2 * lk2 * 0.6); c = mix(c, w, uNos * 0.92); }
c += (hh(uv * uRes + fract(uTime * 7.3) * 91.0) - 0.5) * uGrain;
if (uv.y < uBar || uv.y > 1.0 - uBar) c = vec3(0.0);
o = vec4(c, 1.0);
}`,FLOW_VS=`#version 300 es
layout(location=0) in vec3 aP;
uniform mat4 uP, uV; uniform vec3 uEye; uniform float uBeat;
uniform vec4 uFA[8], uFB[8], uFC[8];
out vec2 vR; out vec3 vCol; out float vK, vI;
${GPOSE}
vec3 hsv(float h) { return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
vec3 emitB(float kind, int e, float bt, float sd, float H, float Wd) {
float s = kind > 1.5 ? (e < 5 ? -1.0 : 1.0) : (e == 0 ? -1.0 : 1.0);
vec2 up; vec3 fo, d; flowArm(kind, bt, sd, s, up, fo, d);
vec3 h = handB(s, up, fo, H, Wd, flowLean(kind)); h.y -= flowBob(bt);
if (kind < 1.5) return h + d * 0.5;
float f = float(e < 5 ? e : e - 5), q = TAU * (bt * 1.5 + f * 0.21) + s;
return h + vec3((f - 2.0) * 0.026 * s + 0.055 * cos(q), 0.08 + 0.055 * sin(q), -0.06);
}
void main() {
int I = gl_InstanceID; vec4 A = uFA[I], B = uFB[I], Cc = uFC[I];
float kind = B.x; int e = int(aP.z + 0.5), ne = kind > 2.5 ? 0 : kind > 1.5 ? 10 : 2;
if (e >= ne || Cc.x < 0.01) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); vR = vec2(0.0); vCol = vec3(0.0); vK = 0.0; vI = 0.0; return; }
float len = kind > 1.5 ? 0.45 : kind > 0.5 ? 0.28 : 0.55;
float bt = uBeat - aP.x * len;
mat3 R = rY(A.w); vec3 base = A.xyz;
vec3 p0 = base + R * emitB(kind, e, bt, B.y, B.z, B.w), p1 = base + R * emitB(kind, e, bt - 0.012, B.y, B.z, B.w);
vec3 tg = p0 - p1; tg = length(tg) > 1e-5 ? normalize(tg) : vec3(0.0, 1.0, 0.0);
vec3 sd = cross(tg, normalize(uEye - p0)); sd = length(sd) > 1e-4 ? normalize(sd) : vec3(1.0, 0.0, 0.0);
float wid = kind > 1.5 ? 0.017 : kind > 0.5 ? 0.085 * (1.0 - 0.45 * aP.x) : 0.026 * (1.0 - 0.5 * aP.x);
vR = aP.xy; vK = kind; vI = Cc.x;
float hue = kind > 1.5 ? Cc.y + float(e) * 0.1 + uBeat * 0.04 : (e == 0 ? Cc.y : Cc.z) + floor(uBeat / 8.0) * 0.17;
vCol = hsv(hue);
gl_Position = uP * uV * vec4(p0 + sd * aP.y * wid, 1.0);
}`,FLOW_FS=`#version 300 es
precision highp float;
in vec2 vR; in vec3 vCol; in float vK, vI; uniform float uTime; out vec4 o;
${GOUT}
float hsh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
float s = clamp(vR.x, 0.0, 1.0), core = 1.0 - smoothstep(0.0, 1.0, abs(vR.y));
vec3 c;
if (vK > 0.5 && vK < 1.5) {
float n = hsh(vec2(floor(s * 16.0 + uTime * 28.0), floor(vR.y * 2.5 + 3.0)));
float k = core * pow(1.0 - s, 1.3) * (0.55 + 0.7 * n);
c = mix(vec3(1.0, 0.22, 0.03), vec3(1.0, 0.72, 0.28), clamp(k * 1.4, 0.0, 1.0)) * k * 10.0 + vec3(1.0, 0.92, 0.75) * pow(core, 5.0) * (1.0 - smoothstep(0.0, 0.07, s)) * 26.0;
} else {
float k = core * pow(1.0 - s, 1.7), glove = step(1.5, vK);
c = vCol * k * mix(7.0, 9.0, glove) + mix(vec3(1.0), vCol + 0.25, glove) * pow(core, 4.0) * (1.0 - smoothstep(0.0, 0.05, s)) * mix(9.0, 3.0, glove);
}
o = vec4(outc(c * vI), 1.0);
}`,STAR_VS=`#version 300 es
layout(location=0) in vec3 aP;
uniform mat4 uP, uV; uniform float uBeat;
uniform vec4 uFA[8], uFB[8], uFC[8];
out vec2 vQ; out float vSpin, vI, vHue;
${GPOSE}
void main() {
int I = gl_InstanceID; vec4 A = uFA[I], B = uFB[I], Cc = uFC[I];
vQ = aP.xy; vSpin = TAU * uBeat * 2.3; vI = Cc.x; vHue = Cc.y;
if (B.x < 2.5 || Cc.x < 0.01) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
vec3 n; vec3 c = starB(uBeat, B.y, B.z, B.w, n);
mat3 R = rY(A.w); c = A.xyz + R * c; n = R * n;
vec3 t1 = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), t2 = cross(n, t1);
gl_Position = uP * uV * vec4(c + (t1 * aP.x + t2 * aP.y) * 0.36, 1.0);
}`,STAR_FS=`#version 300 es
precision highp float;
in vec2 vQ; in float vSpin, vI, vHue; out vec4 o;
${GOUT}
vec3 hsv(float h) { return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
float starR(float a) { return mix(0.52, 1.0, pow(0.5 + 0.5 * cos(6.0 * a), 2.0)); }
void main() {
float r = length(vQ); if (r > 1.0) discard;
float a = atan(vQ.y, vQ.x) + vSpin, cov = 0.0;
for (int k = 0; k < 6; k++) cov += smoothstep(0.03, -0.03, r - starR(a + float(k) * 0.09));
cov /= 6.0;
vec3 art = hsv(vHue + r * 0.9 + 0.06 * sin(a * 6.0));
vec3 c = art * cov * 1.7 + hsv(vHue + 0.5) * smoothstep(0.07, 0.0, abs(r - 0.9)) * 5.0 + vec3(0.9) * smoothstep(0.08, 0.04, r) * 0.6;
o = vec4(outc(c * vI), 1.0);
}`,DUST_VS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uP, uV; uniform float uT, uPx; uniform vec3 uAirC; out vec4 vC;
void main(){ vec3 p = aP; float k = aN.x, s = aN.y, r = aN.z, a = 0.0; vec3 c = vec3(1.0);
if (k < 0.5) { float w = uT * (1.3 + s * 1.7) + s * 40.0; p += vec3(sin(w * 1.7) + 0.5 * sin(w * 4.3 + 1.0), 0.6 * sin(w * 2.3 + 2.0) + 0.3 * sin(w * 5.1), cos(w * 1.3) + 0.4 * sin(w * 3.7)) * (0.12 + 0.24 * s); a = 0.55 + 0.45 * sin(uT * 31.0 * (0.8 + s)); c = vec3(1.0, 0.82, 0.55); }
else if (k < 1.5) { float u = fract(uT * (0.16 + 0.05 * s) + s * 7.3); p += vec3(sin(uT * 0.6 + s * 20.0) * 0.12 * u + 0.35 * u * u, u * 1.5, cos(uT * 0.5 + s * 13.0) * 0.12 * u); r *= 0.35 + 1.5 * u; a = 0.16 * smoothstep(0.0, 0.12, u) * (1.0 - u) * (1.0 - u); c = vec3(0.82, 0.78, 0.74); }
else { float u = (uT - aT.x) / 0.9; if (u < 0.0 || u > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vC = vec4(0.0); return; } p += vec3(sin(s * 40.0) * 0.2 * u, 0.02 + 0.16 * u, cos(s * 40.0) * 0.2 * u); r *= 0.4 + 1.3 * sqrt(u); a = aT.y * smoothstep(0.0, 0.1, u) * (1.0 - u) * (1.0 - u); c = uAirC; }
vec4 v = uV * vec4(p, 1.0); float d = max(-v.z, 0.05); gl_Position = uP * v; float px = r * uPx / d; a *= min(1.0, px * 0.7) * smoothstep(0.35, 1.1, d); gl_PointSize = clamp(px, 1.0, 160.0); vC = vec4(c, k < 0.5 ? -a : a); }`,DUST_FS=`#version 300 es
precision highp float; in vec4 vC; uniform vec3 uCol; out vec4 o;
${GOUT}
void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, m = 1.0 - smoothstep(0.1, 1.0, r); if (vC.a < 0.0) o = vec4(outc(lin(vC.rgb) * 1.6 * m) * -vC.a, 0.0); else { float a = vC.a * m; o = vec4(outc(lin(vC.rgb) * uCol) * a, a); } }`;export{BEAM_FS,BEAM_VS,BLOB_FS,BLOB_VS,DOWN_FS,DUST_FS,DUST_VS,FINAL_FS,FLOW_FS,FLOW_VS,FULL_VS,FX_FS,FX_VS,HUMAN_VS,MAIN_FS,MAIN_VS,PT_FS,PT_VS,REAL_FS,REAL_VS,SHAFT_FS,SKY_FS,SKY_VS,STAR_FS,STAR_VS,UP_FS};
