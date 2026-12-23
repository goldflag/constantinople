// Drapes a garment over a body: extended position-based dynamics with small steps, collision against the signed distance of the body
// (and of garments worn below), friction, belts and cloth against cloth.
//   clang++ -O3 -std=c++17 -march=native people-cloth.cpp -o people-cloth        people-cloth in.raw out.raw
// Files are those of people_raw.py. Input: body (3n), tri (3t), layer (3m), ltri (3s), lthick; pos, inv, gap (distance kept from the body), tight (largest
// distance from the body, >1 = free), self (radius against other cloth), ci (2c), rest, soft (compliance), only (1 = pulls only, −1 = pushes only), pin (3n goal for inv = 0 at the end)
// and numbers: seconds, substeps, gravity, damp, friction, voxel.
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <string>
#include <vector>
#include <algorithm>
#include <random>
using namespace std;
struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return sqrtf(dot(a, a)); }

struct Raw {
  map<string, vector<float>> f; map<string, vector<int>> i; map<string, double> n;
  bool read(const char* path) {
    FILE* fp = fopen(path, "rb"); if (!fp) return false;
    uint32_t L; if (fread(&L, 4, 1, fp) != 1) return false; string h(L, 0); if (fread(&h[0], 1, L, fp) != L) return false;
    long base = 4 + L; size_t p = 0;
    // A very small reader for { "name": ["f4", count, at], "name": number }
    while ((p = h.find('"', p)) != string::npos) {
      size_t q = h.find('"', p + 1); string k = h.substr(p + 1, q - p - 1); p = h.find(':', q) + 1; while (h[p] == ' ') p++;
      if (h[p] == '[') {
        size_t a = h.find('"', p), b = h.find('"', a + 1); string t = h.substr(a + 1, b - a - 1); size_t c = h.find(',', b) + 1; long cnt = atol(h.c_str() + c); size_t d = h.find(',', c) + 1; long at = atol(h.c_str() + d);
        fseek(fp, base + at, SEEK_SET);
        if (t == "f4") { auto& v = f[k]; v.resize(cnt); if (cnt && fread(v.data(), 4, cnt, fp) != (size_t)cnt) return false; }
        else if (t == "i4") { auto& v = i[k]; v.resize(cnt); if (cnt && fread(v.data(), 4, cnt, fp) != (size_t)cnt) return false; }
        p = h.find(']', d) + 1;
      } else { n[k] = atof(h.c_str() + p); p = h.find_first_of(",}", p); }
    }
    fclose(fp); return true;
  }
  double num(const char* k, double d) { auto a = n.find(k); return a == n.end() ? d : a->second; }
};

struct Mesh { vector<V> v; vector<int> t; vector<V> vn; vector<char> edge; };
static void prepare(Mesh& m) {
  m.vn.assign(m.v.size(), {0, 0, 0}); m.edge.assign(m.v.size(), 0);
  map<pair<int, int>, int> e;
  for (size_t k = 0; k < m.t.size(); k += 3) {
    int a = m.t[k], b = m.t[k + 1], c = m.t[k + 2]; V n = cross(m.v[b] - m.v[a], m.v[c] - m.v[a]);
    for (int j : {a, b, c}) m.vn[j] = m.vn[j] + n;
    int q[4] = {a, b, c, a}; for (int j = 0; j < 3; j++) e[{min(q[j], q[j + 1]), max(q[j], q[j + 1])}]++;
  }
  for (auto& n : m.vn) { float l = len(n); if (l > 0) n = n * (1 / l); }
  for (auto& x : e) if (x.second == 1) m.edge[x.first.first] = m.edge[x.first.second] = 1;
}
// Closest point of a triangle: barycentric weights.
static float closest(V p, V a, V b, V c, float w[3]) {
  V ab = b - a, ac = c - a, ap = p - a; float d1 = dot(ab, ap), d2 = dot(ac, ap);
  auto out = [&](float x, float y, float z) { w[0] = x; w[1] = y; w[2] = z; V q = a * x + b * y + c * z; return len(p - q); };
  if (d1 <= 0 && d2 <= 0) return out(1, 0, 0);
  V bp = p - b; float d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return out(0, 1, 0);
  float vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { float t = d1 / (d1 - d3); return out(1 - t, t, 0); }
  V cp = p - c; float d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return out(0, 0, 1);
  float vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { float t = d2 / (d2 - d6); return out(1 - t, 0, t); }
  float va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { float t = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return out(0, 1 - t, t); }
  float s = 1 / (va + vb + vc); return out(1 - vb * s - vc * s, vb * s, vc * s);
}
struct Field {
  V o; float h; int nx, ny, nz; vector<float> d; vector<int> who;
  inline size_t at(int x, int y, int z) const { return (size_t)z * ny * nx + (size_t)y * nx + x; }
  void build(const Mesh& m, V lo, V hi, float vox, bool open) {
    o = lo; h = vox; nx = (hi.x - lo.x) / h + 2; ny = (hi.y - lo.y) / h + 2; nz = (hi.z - lo.z) / h + 2;
    d.assign((size_t)nx * ny * nz, 1e9f); who.assign(d.size(), -1);
    float w[3];
    auto tryTri = [&](int x, int y, int z, int k) { V p = {o.x + x * h, o.y + y * h, o.z + z * h}; float q = closest(p, m.v[m.t[k * 3]], m.v[m.t[k * 3 + 1]], m.v[m.t[k * 3 + 2]], w); size_t a = at(x, y, z); if (q < d[a]) { d[a] = q; who[a] = k; } };
    for (int k = 0; k < (int)m.t.size() / 3; k++) {
      V a = m.v[m.t[k * 3]], b = m.v[m.t[k * 3 + 1]], c = m.v[m.t[k * 3 + 2]];
      auto lo1 = [&](float p, float q, float r, float g) { return (int)floorf((min({p, q, r}) - g) / h) - 1; }; auto hi1 = [&](float p, float q, float r, float g) { return (int)ceilf((max({p, q, r}) - g) / h) + 1; };
      for (int z = max(0, lo1(a.z, b.z, c.z, o.z)); z <= min(nz - 1, hi1(a.z, b.z, c.z, o.z)); z++) for (int y = max(0, lo1(a.y, b.y, c.y, o.y)); y <= min(ny - 1, hi1(a.y, b.y, c.y, o.y)); y++) for (int x = max(0, lo1(a.x, b.x, c.x, o.x)); x <= min(nx - 1, hi1(a.x, b.x, c.x, o.x)); x++) tryTri(x, y, z, k);
    }
    for (int pass = 0; pass < 2; pass++) for (int s = 0; s < 8; s++) {
      int sx = s & 1 ? 1 : -1, sy = s & 2 ? 1 : -1, sz = s & 4 ? 1 : -1;
      for (int z = sz > 0 ? 1 : nz - 2; z >= 0 && z < nz; z += sz) for (int y = sy > 0 ? 1 : ny - 2; y >= 0 && y < ny; y += sy) for (int x = sx > 0 ? 1 : nx - 2; x >= 0 && x < nx; x += sx) {
        int c[7][3] = {{x - sx, y, z}, {x, y - sy, z}, {x, y, z - sz}, {x - sx, y - sy, z}, {x - sx, y, z - sz}, {x, y - sy, z - sz}, {x - sx, y - sy, z - sz}};
        for (auto& q : c) if (q[0] >= 0 && q[0] < nx && q[1] >= 0 && q[1] < ny && q[2] >= 0 && q[2] < nz) { int k = who[at(q[0], q[1], q[2])]; if (k >= 0 && k != who[at(x, y, z)]) tryTri(x, y, z, k); }
      }
    }
    for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) for (int x = 0; x < nx; x++) {
      size_t a = at(x, y, z); int k = who[a]; if (k < 0) continue; V p = {o.x + x * h, o.y + y * h, o.z + z * h}; const int* t = &m.t[k * 3];
      closest(p, m.v[t[0]], m.v[t[1]], m.v[t[2]], w); V q = m.v[t[0]] * w[0] + m.v[t[1]] * w[1] + m.v[t[2]] * w[2], n = m.vn[t[0]] * w[0] + m.vn[t[1]] * w[1] + m.vn[t[2]] * w[2];
      if (open) { float e = 0; for (int j = 0; j < 3; j++) if (m.edge[t[j]]) e += w[j]; if (e > 0.98f) continue; }
      if (dot(p - q, n) < 0) d[a] = -d[a];
    }
    who.clear(); who.shrink_to_fit();
  }
  inline float get(V p, V* g) const {
    float x = (p.x - o.x) / h, y = (p.y - o.y) / h, z = (p.z - o.z) / h; int i = floorf(x), j = floorf(y), k = floorf(z);
    if (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) { if (g) *g = {0, 1, 0}; return 1; }
    float u = x - i, v = y - j, w = z - k; const float* q = &d[at(i, j, k)]; size_t X = 1, Y = nx, Z = (size_t)nx * ny;
    float a = q[0], b = q[X], c = q[Y], e = q[X + Y], f = q[Z], r = q[X + Z], s = q[Y + Z], t = q[X + Y + Z];
    float x00 = a + (b - a) * u, x10 = c + (e - c) * u, x01 = f + (r - f) * u, x11 = s + (t - s) * u, y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
    if (g) {
      float gx = ((b - a) * (1 - v) + (e - c) * v) * (1 - w) + ((r - f) * (1 - v) + (t - s) * v) * w, gy = (x10 - x00) * (1 - w) + (x11 - x01) * w, gz = y1 - y0; V n = {gx, gy, gz}; float l = len(n); *g = l > 1e-6f ? n * (1 / l) : V{0, 1, 0};
    }
    return y0 + (y1 - y0) * w;
  }
};

int main(int argc, char** argv) {
  Raw r; if (argc < 3 || !r.read(argv[1])) { fprintf(stderr, "cannot read input\n"); return 1; }
  auto vec = [&](const char* k) { vector<V> o; auto& f = r.f[k]; o.resize(f.size() / 3); memcpy(o.data(), f.data(), o.size() * 12); return o; };
  Mesh body, layer; body.v = vec("body"); body.t = r.i["tri"]; layer.v = vec("layer"); layer.t = r.i["ltri"]; prepare(body); prepare(layer);
  vector<V> x = vec("pos"), v(x.size(), {0, 0, 0}), p(x.size()), goal = vec("pin"); size_t N = x.size();
  auto &inv = r.f["inv"], &gap = r.f["gap"], &tight = r.f["tight"], &self = r.f["self"], &rest = r.f["rest"], &soft = r.f["soft"]; auto &ci = r.i["ci"], &only = r.i["only"]; size_t C = rest.size();
  float secs = r.num("seconds", 2.5), G = r.num("gravity", 9.81), damp = r.num("damp", 1.5), mu = r.num("friction", 0.35), vox = r.num("voxel", 0.007), lthick = r.num("lthick", 0.004), grow = r.num("grow", 0); int sub = r.num("substeps", 20);
  V lo = {1e9, 1e9, 1e9}, hi = {-1e9, -1e9, -1e9};
  auto grow3 = [&](const vector<V>& q) { for (V a : q) { lo = {min(lo.x, a.x), min(lo.y, a.y), min(lo.z, a.z)}; hi = {max(hi.x, a.x), max(hi.y, a.y), max(hi.z, a.z)}; } };
  grow3(body.v); V pad = {0.12f, 0.12f, 0.12f}; lo = lo - pad; hi = hi + pad;
  Field fb, fl; fb.build(body, lo, hi, vox, false); bool two = layer.t.size() > 0; if (two) { fl.build(layer, lo, hi, vox, true); for (size_t i = 0; i < fb.d.size(); i++) fb.d[i] = min(fb.d[i], fl.d[i] - lthick); fl.d.clear(); }
  vector<int> order(C); for (size_t i = 0; i < C; i++) order[i] = i; mt19937 rnd(7); shuffle(order.begin(), order.end(), rnd);
  vector<pair<int, int>> pairs; float top = 0; for (float s : self) top = max(top, s);
  vector<V> x0 = x;
  int frames = secs * 60; float dt = 1.0f / 60 / sub;
  for (int f = 0; f < frames; f++) {
    // Cloth near other cloth
    if (top > 0 && f % 2 == 0) {
      pairs.clear(); float cell = top * 2.2f; size_t H = 1; while (H < N * 2) H <<= 1; vector<int> head(H, -1), next(N, -1); vector<int> cx(N), cy(N), cz(N);
      auto hash = [&](int a, int b, int c) { return ((uint32_t)(a * 73856093) ^ (uint32_t)(b * 19349663) ^ (uint32_t)(c * 83492791)) & (H - 1); };
      for (size_t i = 0; i < N; i++) if (self[i] > 0) { cx[i] = floorf(x[i].x / cell); cy[i] = floorf(x[i].y / cell); cz[i] = floorf(x[i].z / cell); auto h = hash(cx[i], cy[i], cz[i]); next[i] = head[h]; head[h] = i; }
      for (size_t i = 0; i < N; i++) if (self[i] > 0) for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) for (int j = head[hash(cx[i] + a, cy[i] + b, cz[i] + c)]; j >= 0; j = next[j]) if ((size_t)j > i && cx[j] == cx[i] + a && cy[j] == cy[i] + b && cz[j] == cz[i] + c) {
        float s = self[i] + self[j]; V q = x0[i] - x0[j]; if (dot(q, q) < s * s * 2.2f) continue; V e = x[i] - x[j]; if (dot(e, e) < s * s * 3.5f) pairs.push_back({(int)i, j}); }
    }
    float calm = f > frames * 0.72 ? damp * 6 : damp;
    for (int s = 0; s < sub; s++) {
      float k = exp(-calm * dt), when = min(1.0f, (f + (float)s / sub) / (frames * 0.5f));
      for (size_t i = 0; i < N; i++) { p[i] = x[i]; if (inv[i] > 0) { v[i].y -= G * dt; v[i] = v[i] * k; x[i] = x[i] + v[i] * dt; } else if (goal.size()) x[i] = x0[i] + (goal[i] - x0[i]) * when; }
      for (int c : order) {
        int a = ci[c * 2], b = ci[c * 2 + 1]; float wa = inv[a], wb = inv[b], w = wa + wb; if (w == 0) continue; V d = x[b] - x[a]; float l = len(d), e = l - rest[c]; if (l < 1e-9f || (only[c] > 0 && e < 0) || (only[c] < 0 && e > 0)) continue;
        float q = e / (w + soft[c] / (dt * dt)) / l; x[a] = x[a] + d * (q * wa); x[b] = x[b] - d * (q * wb);
      }
      if (s % 2 == 0) for (auto& q : pairs) { int a = q.first, b = q.second; V d = x[b] - x[a]; float l2 = dot(d, d), m = self[a] + self[b]; if (l2 >= m * m || l2 < 1e-12f) continue; float wa = inv[a], wb = inv[b], w = wa + wb; if (!w) continue; float l = sqrtf(l2), e = (m - l) / l / w * 0.7f; x[a] = x[a] - d * (e * wa); x[b] = x[b] + d * (e * wb);
        V va = x[a] - p[a], vb = x[b] - p[b], av = (va + vb) * 0.5f; if (wa) x[a] = x[a] + (av - va) * 0.15f; if (wb) x[b] = x[b] + (av - vb) * 0.15f; }
      for (size_t i = 0; i < N; i++) if (inv[i] > 0) {
        V g; float d = fb.get(x[i], &g), want = gap[i];
        if (d < want) { x[i] = x[i] + g * min(want - d, 0.02f); V m = x[i] - p[i]; float n = dot(m, g); V t = m - g * n; float lt = len(t), stop = mu * (want - d) * 3 + 2e-6f; x[i] = x[i] - t * min(1.0f, stop / (lt + 1e-9f)); }
        else if (tight[i] < 1 && d > tight[i]) { x[i] = x[i] - g * ((d - tight[i]) * 0.25f * when); }
        if (x[i].y < 0.004f) x[i].y = 0.004f;
        V m = x[i] - p[i]; float l = len(m), most = 3.0f * dt; if (l > most) x[i] = p[i] + m * (most / l);
      }
      for (size_t i = 0; i < N; i++) v[i] = (x[i] - p[i]) * (1 / dt);
    }
  }
  double worst = 0, mean = 0; for (size_t c = 0; c < C; c++) { double e = len(x[ci[c * 2]] - x[ci[c * 2 + 1]]) / rest[c] - 1; if (only[c] >= 0 && soft[c] < 1e-6f) { worst = max(worst, e); mean += fabs(e); } }
  float speed = 0; for (auto& q : v) speed = max(speed, len(q)); double depth = 0; for (V q : x) depth = min(depth, (double)fb.get(q, nullptr));
  printf("%zu points, %zu links, %zu near pairs, longest stretch %.1f %%, fastest point %.3f m/s, deepest %.1f mm\n", N, C, pairs.size(), worst * 100, speed, depth * 1000);
  FILE* o = fopen(argv[2], "wb"); string h = "{\"pos\": [\"f4\", " + to_string(N * 3) + ", 0]}"; while ((h.size() + 4) % 4) h += ' '; uint32_t L = h.size(); fwrite(&L, 4, 1, o); fwrite(h.data(), 1, L, o); fwrite(x.data(), 12, N, o); fclose(o);
}
