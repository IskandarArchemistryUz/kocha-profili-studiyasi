/**
 * Zich shamol oqimi (16.12) uchun GLSL funksiyalar: PCG xesh, gradiyent shovqin va curl, Oklab aralashtirish, TPDF titrash.
 * Manba — shader-skills (github.com/gokayfem/shader-skills): faqat kerakli funksiyalar, izohlari olib tashlangan, tanasi oʻzgarmagan.
 * Algoritmlar: PCG xesh — Jarzynski va Olano (JCGT 9(3), 2020); Oklab — Björn Ottosson.
 *
 * MIT License
 *
 * Copyright (c) 2026 gokayfem
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
export const GLSL_LIB = `const float TAU = 6.28318530717959;
uint pcgHash(uint v) { uint state = v * 747796405u + 2891336453u; uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u; return (word >> 22u) ^ word; }
uvec3 pcg3d(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
float uintToUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }
vec2 uintToUnit(uvec2 h) { return vec2(h >> 8u) * (1.0 / 16777216.0); }
vec3 uintToUnit(uvec3 h) { return vec3(h >> 8u) * (1.0 / 16777216.0); }
vec4 uintToUnit(uvec4 h) { return vec4(h >> 8u) * (1.0 / 16777216.0); }
float hash12(vec2 p) { uvec2 q = uvec2(ivec2(floor(p))); return uintToUnit(pcgHash(q.x + pcgHash(q.y))); }
vec2 hash22(vec2 p) { ivec2 q = ivec2(floor(p)); return uintToUnit(pcg3d(uvec3(q.x, q.y, 0x2545u))).xy; }
vec2 quinticFade(vec2 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
vec3 quinticFade(vec3 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
vec2 quinticFadeDeriv(vec2 f) { return 30.0 * f * f * (f * (f - 2.0) + 1.0); }
vec3 quinticFadeDeriv(vec3 f) { return 30.0 * f * f * (f * (f - 2.0) + 1.0); }
vec2 latticeGradient(vec2 cell) { float a = TAU * hash12(cell); return vec2(cos(a), sin(a)); }
vec3 gradientNoiseD(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = quinticFade(f), du = quinticFadeDeriv(f); vec2 ga = latticeGradient(i); vec2 gb = latticeGradient(i + vec2(1.0, 0.0)); vec2 gc = latticeGradient(i + vec2(0.0, 1.0)); vec2 gd = latticeGradient(i + vec2(1.0, 1.0)); float va = dot(ga, f); float vb = dot(gb, f - vec2(1.0, 0.0)); float vc = dot(gc, f - vec2(0.0, 1.0)); float vd = dot(gd, f - vec2(1.0, 1.0)); float k = va - vb - vc + vd; float value = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k; vec2 deriv = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (vec2(vb - va, vc - va) + u.yx * k); return vec3(value, deriv); }
vec2 curlNoise(vec2 p) { vec3 n = gradientNoiseD(p); return vec2(n.z, -n.y); }
vec3 srgbToLinear(vec3 c) { c = max(c, 0.0); return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 linearToSrgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 linearSrgbToOklab(vec3 c) { vec3 lms = c * mat3(0.4122214708, 0.5363325363, 0.0514459929, 0.2119034982, 0.6806995451, 0.1073969566, 0.0883024619, 0.2817188376, 0.6299787005); lms = sign(lms) * pow(abs(lms), vec3(1.0 / 3.0)); return lms * mat3(0.2104542553, 0.7936177850, -0.0040720468, 1.9779984951, -2.4285922050, 0.4505937099, 0.0259040371, 0.7827717662, -0.8086757660); }
vec3 oklabToLinearSrgb(vec3 lab) { vec3 lms = lab * mat3(1.0, 0.3963377774, 0.2158037573, 1.0, -0.1055613458, -0.0638541728, 1.0, -0.0894841775, -1.2914855480); lms = lms * lms * lms; return lms * mat3(4.0767416621, -3.3077115913, 0.2309699292, -1.2684380046, 2.6097574011, -0.3413193965, -0.0041960863, -0.7034186147, 1.7076147010); }
vec3 mixOklab(vec3 a, vec3 b, float t) { return oklabToLinearSrgb(mix(linearSrgbToOklab(a), linearSrgbToOklab(b), t)); }
vec3 ditherTPDF(vec2 fragCoord, int frame) { vec2 r = hash22(vec2(floor(fragCoord) + 7919.0 * float(frame % 1024))); return vec3((r.x + r.y - 1.0) / 255.0); }`;
