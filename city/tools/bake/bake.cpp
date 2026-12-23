// Indirect light baker. Fills a grid of probes with first-order spherical harmonics of the light arriving there:
// sky and lamps directly, sunlight after at least one bounce (the sun itself is drawn live with shadow maps).
// Each pass gathers from the surfaces around a probe, whose own indirect light comes from the previous pass.
// Usage: bake in.bin out.bin
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <functional>
#include <thread>
#include <vector>
using std::vector;
struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return std::sqrt(dot(a, a)); }
static inline V norm(V a) { float l = len(a); return l > 0 ? a * (1 / l) : V{0, 1, 0}; }
static inline float axis(V a, int k) { return (&a.x)[k]; }
struct Box {
  V lo{1e30f, 1e30f, 1e30f}, hi{-1e30f, -1e30f, -1e30f};
  void add(V p) { lo = {std::min(lo.x, p.x), std::min(lo.y, p.y), std::min(lo.z, p.z)}; hi = {std::max(hi.x, p.x), std::max(hi.y, p.y), std::max(hi.z, p.z)}; }
  void add(const Box &b) { add(b.lo); add(b.hi); }
  float area() const { V d = hi - lo; return d.x < 0 ? 0 : d.x * d.y + d.y * d.z + d.z * d.x; }
};
struct Tri { V a, e1, e2, n; V albedo; float glass; }; // glass: share of light let through, 0 = solid
struct Node { V lo; int first; V hi; int count; }; // count 0: inner node, children at first, first + 1
struct Hit { float t; int tri; bool back; };
static vector<Tri> tris;
static vector<Node> nodes;

static void build() {
  int n = (int)tris.size();
  vector<Box> boxes(n);
  vector<V> mid(n);
  vector<int> order(n);
  for (int i = 0; i < n; i++) {
    order[i] = i;
    boxes[i].add(tris[i].a); boxes[i].add(tris[i].a + tris[i].e1); boxes[i].add(tris[i].a + tris[i].e2);
    mid[i] = (boxes[i].lo + boxes[i].hi) * 0.5f;
  }
  nodes.reserve(2 * n + 2);
  nodes.push_back({});
  struct Job { int node, from, to; };
  vector<Job> jobs{{0, 0, n}};
  while (!jobs.empty()) {
    Job j = jobs.back(); jobs.pop_back();
    Box b, c;
    for (int i = j.from; i < j.to; i++) { b.add(boxes[order[i]]); c.add(mid[order[i]]); }
    nodes[j.node].lo = b.lo; nodes[j.node].hi = b.hi;
    int count = j.to - j.from;
    V e = c.hi - c.lo;
    int best = -1, cut = 0; float cost = count * b.area();
    if (count > 3) for (int k = 0; k < 3; k++) {
      if (axis(e, k) < 1e-6f) continue;
      const int B = 16; Box bin[B]; int num[B] = {};
      float s = B * 0.9999f / axis(e, k);
      for (int i = j.from; i < j.to; i++) { int q = (int)((axis(mid[order[i]], k) - axis(c.lo, k)) * s); num[q]++; bin[q].add(boxes[order[i]]); }
      float right[B]; Box r; int m = 0;
      for (int q = B - 1; q > 0; q--) { if (num[q]) r.add(bin[q]); m += num[q]; right[q] = r.area() * m; }
      Box l; m = 0;
      for (int q = 0; q < B - 1; q++) { if (num[q]) l.add(bin[q]); m += num[q]; float w = l.area() * m + right[q + 1] + b.area() * 0.8f; if (m && m < count && w < cost) { cost = w; best = k; cut = q; } }
    }
    if (best < 0) {
      if (count > 12) { // identical centres or no gain: split in the middle
        int k = e.x > e.y ? (e.x > e.z ? 0 : 2) : (e.y > e.z ? 1 : 2), m = (j.from + j.to) / 2;
        std::nth_element(order.begin() + j.from, order.begin() + m, order.begin() + j.to, [&](int p, int q) { return axis(mid[p], k) < axis(mid[q], k); });
        int l = (int)nodes.size(); nodes.push_back({}); nodes.push_back({});
        nodes[j.node].first = l; nodes[j.node].count = 0;
        jobs.push_back({l, j.from, m}); jobs.push_back({l + 1, m, j.to});
      } else { nodes[j.node].first = j.from; nodes[j.node].count = count; }
      continue;
    }
    float s = 16 * 0.9999f / axis(e, best), o = axis(c.lo, best);
    int m = (int)(std::partition(order.begin() + j.from, order.begin() + j.to, [&](int i) { return (int)((axis(mid[i], best) - o) * s) <= cut; }) - order.begin());
    int l = (int)nodes.size(); nodes.push_back({}); nodes.push_back({});
    nodes[j.node].first = l; nodes[j.node].count = 0;
    jobs.push_back({l, j.from, m}); jobs.push_back({l + 1, m, j.to});
  }
  vector<Tri> t(n);
  for (int i = 0; i < n; i++) t[i] = tris[order[i]];
  tris.swap(t);
}
// Nearest hit, or for any = true the light that gets through (panes dim it, walls stop it) as a return value.
static float trace(V o, V d, float far, Hit *hit) {
  V inv{1 / (std::fabs(d.x) > 1e-9f ? d.x : 1e-9f), 1 / (std::fabs(d.y) > 1e-9f ? d.y : 1e-9f), 1 / (std::fabs(d.z) > 1e-9f ? d.z : 1e-9f)};
  int stack[64], top = 0, at = 0;
  float through = 1, best = far;
  auto slab = [&](const Node &n) {
    float a = (n.lo.x - o.x) * inv.x, b = (n.hi.x - o.x) * inv.x, c = (n.lo.y - o.y) * inv.y, e = (n.hi.y - o.y) * inv.y, f = (n.lo.z - o.z) * inv.z, g = (n.hi.z - o.z) * inv.z;
    float t0 = std::max(std::max(std::min(a, b), std::min(c, e)), std::max(std::min(f, g), 0.f)), t1 = std::min(std::min(std::max(a, b), std::max(c, e)), std::min(std::max(f, g), best));
    return t0 <= t1 ? t0 : 1e30f;
  };
  if (slab(nodes[0]) > 1e29f) return 1;
  for (;;) {
    const Node &n = nodes[at];
    if (n.count) {
      for (int i = n.first; i < n.first + n.count; i++) {
        const Tri &t = tris[i];
        V p = cross(d, t.e2); float det = dot(t.e1, p);
        if (std::fabs(det) < 1e-12f) continue;
        float k = 1 / det; V s = o - t.a; float u = dot(s, p) * k;
        if (u < 0 || u > 1) continue;
        V q = cross(s, t.e1); float v = dot(d, q) * k;
        if (v < 0 || u + v > 1) continue;
        float z = dot(t.e2, q) * k;
        if (z < 1e-4f || z >= best) continue;
        if (!hit) { if (t.glass <= 0) return 0; through *= std::sqrt(t.glass); continue; } // panes are modelled with two faces
        best = z; hit->t = z; hit->tri = i; hit->back = dot(d, t.n) > 0;
      }
    } else {
      float a = slab(nodes[n.first]), b = slab(nodes[n.first + 1]);
      int l = n.first, r = n.first + 1;
      if (b < a) { std::swap(a, b); std::swap(l, r); }
      if (a < 1e29f) { if (b < 1e29f) stack[top++] = r; at = l; continue; }
    }
    if (!top) break;
    at = stack[--top];
  }
  return through;
}
// Real flames are lost next to daylight. This is far brighter than true, yet leaves daylight in charge wherever there are windows.
static const float LAMP = 0.075f;
struct Grid { int nx, ny, nz; V lo; float cell; vector<float> c; vector<uint8_t> ok; }; // 12 floats: r(a,bx,by,bz) g b
// Probes are 0 buried in a wall, 1 indoors, 2 under the open sky. Thin shells have both kinds within one cell, so a surface
// first finds out which side it is on and then listens to that kind only.
static V irradiance(const Grid &g, V p, V n) {
  float e[2][3] = {}, W[2] = {}, side[2] = {};
  for (int round = 0; round < 2; round++) {
    V q = (p + n * (g.cell * (round ? 0.55f : 1.f)) - g.lo) * (1 / g.cell);
    float x = std::min(std::max(q.x, 0.f), g.nx - 1.001f), y = std::min(std::max(q.y, 0.f), g.ny - 1.001f), z = std::min(std::max(q.z, 0.f), g.nz - 1.001f);
    int i = (int)x, j = (int)y, k = (int)z; float fx = x - i, fy = y - j, fz = z - k;
    for (int m = 0; m < 8; m++) {
      size_t id = ((size_t)(k + (m >> 2)) * g.ny + j + (m >> 1 & 1)) * g.nx + i + (m & 1);
      if (!g.ok[id]) continue;
      int kind = g.ok[id] - 1;
      float w = (m & 1 ? fx : 1 - fx) * (m & 2 ? fy : 1 - fy) * (m & 4 ? fz : 1 - fz) + 1e-5f;
      if (!round) { side[kind] += w; continue; }
      const float *s = &g.c[id * 12];
      for (int h = 0; h < 3; h++) e[kind][h] += w * std::max(s[h * 4] + s[h * 4 + 1] * n.x + s[h * 4 + 2] * n.y + s[h * 4 + 3] * n.z, s[h * 4] * 0.05f);
      W[kind] += w;
    }
  }
  int kind = side[1] > side[0]; if (W[kind] <= 0) kind = !kind;
  return W[kind] > 0 ? V{e[kind][0] / W[kind], e[kind][1] / W[kind], e[kind][2] / W[kind]} : V{0, 0, 0};
}
static uint16_t half(float f) {
  f = std::min(std::max(f, -65000.f), 65000.f);
  uint32_t x; memcpy(&x, &f, 4);
  uint32_t s = (x >> 16) & 0x8000; int e = (int)((x >> 23) & 255) - 112; uint32_t m = x & 0x7fffff;
  if (e <= 0) { if (e < -10) return (uint16_t)s; m |= 0x800000; return (uint16_t)(s | (m >> (14 - e))); }
  return (uint16_t)(s | (e << 10) | (m >> 13));
}
static void parallel(int n, const std::function<void(int)> &fn) {
  std::atomic<int> next{0}; vector<std::thread> pool;
  int threads = std::max(1, (int)std::thread::hardware_concurrency() - 4); // leave room for whatever else is running
  for (int t = 0; t < threads; t++) pool.emplace_back([&] { for (int i; (i = next++) < n;) fn(i); });
  for (auto &t : pool) t.join();
}
int main(int argc, char **argv) {
  if (argc < 3) return 1;
  auto t0 = std::chrono::steady_clock::now();
  auto seconds = [&] { return std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count(); };
  FILE *f = fopen(argv[1], "rb");
  auto rd = [&](void *p, size_t n) { if (fread(p, 1, n, f) != n) { fprintf(stderr, "short input\n"); exit(1); } };
  uint32_t head[6]; rd(head, sizeof head); // triangles, lamps, sky width, sky height, passes, rays
  int nt = head[0], nl = head[1], sw = head[2], sh = head[3], passes = head[4], rays = head[5];
  struct { V sun, color, ground; } env; rd(&env, sizeof env);
  vector<float> sky(sw * sh * 3); rd(sky.data(), sky.size() * 4);
  struct Lamp { V p; float power; V color; }; vector<Lamp> lamps(nl); if (nl) rd(lamps.data(), nl * sizeof(Lamp));
  struct In { V a, b, c, albedo; float glass; };
  { vector<In> in(nt); rd(in.data(), nt * sizeof(In)); tris.reserve(nt);
    for (auto &t : in) { V e1 = t.b - t.a, e2 = t.c - t.a, n = cross(e1, e2); if (len(n) < 1e-9f) continue; tris.push_back({t.a, e1, e2, norm(n), t.albedo, t.glass}); } }
  uint32_t nv; rd(&nv, 4);
  struct Vol { V lo; float cell; int nx, ny, nz; }; vector<Vol> vols(nv); rd(vols.data(), nv * sizeof(Vol));
  fclose(f);
  build();
  printf("  %zu triangles, tree in %.1f s\n", tris.size(), seconds());
  auto skyAt = [&](V d) {
    if (d.y <= 0) return env.ground;
    int i = std::min(sw - 1, (int)((std::atan2(d.z, d.x) / 6.2831853f + 0.5f) * sw)), j = std::min(sh - 1, (int)((std::asin(std::min(d.y, 1.f)) / 3.14159265f + 0.5f) * sh));
    const float *s = &sky[(j * sw + i) * 3]; return V{s[0], s[1], s[2]};
  };
  FILE *o = fopen(argv[2], "wb");
  const int MW = 64, MH = 32, MOST = std::max(16, (int)vols.size() + 6); // reflection panoramas: every room gets at least one
  vector<float> mirrorAt; vector<uint16_t> mirrors;
  std::atomic<long long> total{0};
  for (auto &v : vols) {
    Grid g{v.nx, v.ny, v.nz, v.lo, v.cell, {}, {}};
    size_t n = (size_t)v.nx * v.ny * v.nz; g.c.assign(n * 12, 0); g.ok.assign(n, 1);
    vector<float> lamp(n * 12, 0);
    for (int pass = 0; pass < passes; pass++) {
      int few = std::max(64, rays / 12);
      vector<float> next(n * 12, 0);
      parallel(v.nz * v.ny, [&](int row) {
        long long cast = 0;
        for (int i = 0; i < v.nx; i++) {
          size_t id = (size_t)row * v.nx + i;
          if (!g.ok[id]) continue;
          int R = pass == passes - 1 && g.ok[id] == 1 ? rays : few;
          V p = v.lo + V{(float)i, (float)(row % v.ny), (float)(row / v.ny)} * v.cell;
          if (!pass && p.y < -0.02f) { Hit h{0, -1, false}; trace(p, V{0, -1, 0}, 1e6f, &h); if (h.tri < 0) { g.ok[id] = 0; continue; } }
          float *out = &next[id * 12];
          if (!pass) for (auto &l : lamps) { // direct lamplight never changes
            V d = l.p - p; float q = len(d), e = l.power * LAMP / (q * q + 0.12f);
            if (e < 0.0002f) continue;
            d = d * (1 / q);
            float s = 0, ring = std::min(0.9f, 0.07f * l.power); const int J = 5; // a hanging lamp is a ring of flames, not a point
            for (int j = 0; j < J; j++) {
              float w = j * 6.2831853f / J + (float)(id % 7); V e2 = l.p + V{ring * std::cos(w), 0, ring * std::sin(w)} - p; float m = len(e2);
              cast++; s += trace(p, e2 * (1 / m), m - 0.12f, nullptr) / J;
            }
            if (s <= 0) continue;
            float *t = &lamp[id * 12]; const float c[3] = {l.color.x, l.color.y * 0.75f + 0.25f, l.color.z * 0.75f + 0.25f}; // as an eye used to lamplight sees it
            for (int h = 0; h < 3; h++) { float E = e * s * c[h]; t[h * 4] += E * 0.25f; t[h * 4 + 1] += E * 0.5f * d.x; t[h * 4 + 2] += E * 0.5f * d.y; t[h * 4 + 3] += E * 0.5f * d.z; }
          }
          // Spherical Fibonacci directions, turned differently for every probe and pass.
          uint32_t r = (uint32_t)(id * 2654435761u) ^ (uint32_t)(pass * 40503u + 77u); r ^= r >> 15; r *= 2246822519u; r ^= r >> 13;
          float turn = (r & 0xffff) / 65536.f * 6.2831853f, shift = (r >> 16) / 65536.f;
          int back = 0, open = 0;
          for (int k = 0; k < R; k++) {
            float y = 1 - 2 * (k + shift) / R, a = k * 2.39996323f + turn, q = std::sqrt(std::max(0.f, 1 - y * y));
            V d{q * std::cos(a), y, q * std::sin(a)}, at = p, L{0, 0, 0}; float keep = 1;
            for (int step = 0; step < 12; step++) {
              Hit h{0, -1, false}; cast++;
              trace(at, d, 1e6f, &h);
              if (h.tri < 0) { L = skyAt(d) * keep; if (step == 0 && d.y > 0) open++; break; }
              const Tri &t = tris[h.tri]; V x = at + d * h.t;
              if (t.glass > 0) { keep *= std::sqrt(t.glass); at = x + d * 1e-3f; continue; }
              if (h.back) { if (step == 0) back++; break; }
              V E{0, 0, 0}; float c = dot(t.n, env.sun);
              if (c > 0) { cast++; float s = trace(x + t.n * 2e-3f, env.sun, 1e6f, nullptr); if (s > 0) E = env.color * (c * s); }
              if (pass) E = E + irradiance(g, x, t.n);
              L = t.albedo * E * (keep / 3.14159265f);
              break;
            }
            const float c[3] = {L.x, L.y, L.z};
            for (int h = 0; h < 3; h++) { out[h * 4] += c[h]; out[h * 4 + 1] += c[h] * d.x; out[h * 4 + 2] += c[h] * d.y; out[h * 4 + 3] += c[h] * d.z; }
          }
          // Radiance moments → irradiance a + b·n.
          float wa = 3.14159265f / R, wb = 2 * 3.14159265f / R;
          for (int h = 0; h < 3; h++) { out[h * 4] = out[h * 4] * wa + lamp[id * 12 + h * 4]; for (int m = 1; m < 4; m++) out[h * 4 + m] = out[h * 4 + m] * wb + lamp[id * 12 + h * 4 + m]; }
          if (!pass) {
            // Outdoors is where much of the sky is in view, or, close to a wall, where at least nothing is overhead.
            int above = 0; const int C = 16;
            if (open <= R / 4 && open > R / 24) for (int k = 0; k < C; k++) {
              float y = 1 - 0.14f * (k + 0.5f) / C, a = k * 2.39996323f, q = std::sqrt(1 - y * y); Hit h{0, -1, false}; cast++;
              trace(p, V{q * std::cos(a), y, q * std::sin(a)}, 1e6f, &h); above += h.tri < 0;
            }
            g.ok[id] = back > R / 4 ? 0 : open > R / 4 || above >= C / 4 ? 2 : 1;
          }
        }
        total += cast;
      });
      g.c.swap(next);
    }
    // The strip of air under a cornice or beside a pier belongs to the open air: a room or a porch is deeper than a single probe.
    const int step[3][3] = {{1, 0, 0}, {0, 1, 0}, {0, 0, 1}}; const size_t jump[3] = {1, (size_t)v.nx, (size_t)v.nx * v.ny};
    {
      vector<uint8_t> rim(n, 0), inner(n, 0);
      auto next = [&](size_t id, auto fn) { // the free neighbours in plain sight
        int at[3] = {(int)(id % v.nx), (int)(id / v.nx % v.ny), (int)(id / jump[2])}, dim[3] = {v.nx, v.ny, v.nz}; V p = v.lo + V{(float)at[0], (float)at[1], (float)at[2]} * v.cell;
        for (int a = 0; a < 3; a++) for (int s = -1; s <= 1; s += 2) {
          if (at[a] + s < 0 || at[a] + s >= dim[a]) continue;
          size_t q = s > 0 ? id + jump[a] : id - jump[a];
          if (g.ok[q] && trace(p, V{(float)step[a][0], (float)step[a][1], (float)step[a][2]} * (float)s, v.cell, nullptr) > 0.99f) fn(q);
        }
      };
      parallel(v.nz * v.ny, [&](int row) { for (int i = 0; i < v.nx; i++) { size_t id = (size_t)row * v.nx + i; if (g.ok[id] == 1) next(id, [&](size_t q) { if (g.ok[q] == 2) rim[id] = 1; }); } });
      parallel(v.nz * v.ny, [&](int row) { for (int i = 0; i < v.nx; i++) { size_t id = (size_t)row * v.nx + i; if (rim[id]) next(id, [&](size_t q) { if (g.ok[q] == 1 && !rim[q]) inner[id] = 1; }); } });
      for (size_t id = 0; id < n; id++) if (rim[id] && !inner[id]) g.ok[id] = 2;
    }
    // Which neighbouring probes see each other, with no wall in between.
    vector<uint8_t> sees(n, 0);
    parallel(v.nz * v.ny, [&](int row) {
      for (int i = 0; i < v.nx; i++) {
        int at[3] = {i, row % v.ny, row / v.ny}, dim[3] = {v.nx, v.ny, v.nz}; size_t id = (size_t)row * v.nx + i;
        if (g.ok[id] != 1) continue;
        V p = v.lo + V{(float)at[0], (float)at[1], (float)at[2]} * v.cell;
        for (int a = 0; a < 3; a++) if (at[a] + 1 < dim[a] && g.ok[id + jump[a]] == 1 && trace(p, V{(float)step[a][0], (float)step[a][1], (float)step[a][2]}, v.cell, nullptr) > 0.99f) sees[id] |= 1 << a;
      }
    });
    // Hollows inside domes and roofs are not rooms: drop groups of probes too small to stand in, unless they may go on beyond the box.
    vector<uint8_t> seen(n, 0); vector<size_t> group;
    for (size_t first = 0; first < n; first++) {
      if (g.ok[first] != 1 || seen[first]) continue;
      group.assign(1, first); seen[first] = 1;
      for (size_t q = 0; q < group.size(); q++) {
        size_t id = group[q];
        auto visit = [&](size_t t) { if (!seen[t]) { seen[t] = 1; group.push_back(t); } };
        for (int a = 0; a < 3; a++) { if (sees[id] >> a & 1) visit(id + jump[a]); if (id >= jump[a] && (sees[id - jump[a]] >> a & 1)) visit(id - jump[a]); }
      }
      auto rim = [&](size_t id) { int x = id % v.nx, y = id / v.nx % v.ny, z = id / jump[2]; return !x || !y || !z || x == v.nx - 1 || y == v.ny - 1 || z == v.nz - 1; };
      if (group.size() < 24 && std::none_of(group.begin(), group.end(), rim)) for (size_t id : group) g.ok[id] = sees[id] = 0;
    }
    size_t bad = 0, outside = 0; for (auto k : g.ok) bad += !k, outside += k == 2;
    auto around = [&](int i, int j, int k, auto fn) {
      for (int c = -1; c <= 1; c++) for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) {
        int x = i + a, y = j + b, z = k + c; if (x < 0 || y < 0 || z < 0 || x >= v.nx || y >= v.ny || z >= v.nz || !(a || b || c)) continue;
        fn(((size_t)z * v.ny + y) * v.nx + x, 1.f / (a * a + b * b + c * c));
      }
    };
    // How far out of doors: the distance to the middle of whatever parts the rooms from the open air, negative on the room side.
    // Filtered between probes it turns within the wall itself, however thin that is, where a plain yes or no would smear daylight
    // over a cell of the room. Stored as 0.5 + distance / 3 cells; the renderer uses its outdoor light above the middle.
    const float reach = 2.5f, none = 1e9f;
    vector<float> out(n, none);
    parallel(v.nz * v.ny, [&](int row) {
      long long cast = 0;
      for (int i = 0; i < v.nx; i++) {
        int j = row % v.ny, k = row / v.ny; size_t id = (size_t)row * v.nx + i; int kind = g.ok[id];
        V p = v.lo + V{(float)i, (float)j, (float)k} * v.cell;
        float to[3] = {none, reach, reach}; // cells to the nearest air of either kind
        for (int c = -2; c <= 2; c++) for (int b = -2; b <= 2; b++) for (int a = -2; a <= 2; a++) {
          int x = i + a, y = j + b, z = k + c; if (x < 0 || y < 0 || z < 0 || x >= v.nx || y >= v.ny || z >= v.nz) continue;
          int other = g.ok[((size_t)z * v.ny + y) * v.nx + x]; if (!other || other == kind) continue;
          V e = V{(float)a, (float)b, (float)c}; float L = len(e), far = L * v.cell; e = e * (1 / L);
          Hit there{0, -1, false}, here{0, -1, false}; cast += 2;
          trace(p + e * far, e * -1.f, far, &there);
          float t = there.tri < 0 ? 0 : L - there.t / v.cell;
          if (kind) { // free: up to the middle of the wall in between, or gently where there is none
            trace(p, e, far, &here);
            t = there.tri < 0 || here.tri < 0 ? L * 0.25f : (t + here.t / v.cell) / 2;
          }
          to[other] = std::min(to[other], t);
        }
        if (kind) out[id] = kind == 2 ? to[1] : -to[2];
        else if (to[1] < reach || to[2] < reach) out[id] = (to[1] - to[2]) / 2;
      }
      total += cast;
    });
    for (int grow = 0; grow < 3; grow++) { // deep inside thick masonry
      vector<float> old = out;
      for (int k = 0; k < v.nz; k++) for (int j = 0; j < v.ny; j++) for (int i = 0; i < v.nx; i++) {
        size_t id = ((size_t)k * v.ny + j) * v.nx + i; if (old[id] < none) continue;
        float s = none; around(i, j, k, [&](size_t q, float) { s = std::min(s, old[q]); });
        out[id] = s;
      }
    }
    for (auto &d : out) d = d < none ? std::min(std::max(0.5f + d / 3, 0.f), 1.f) : 0;
    // What noise is left is spread over neighbours in plain sight of each other, never through a wall.
    for (int round = 0; round < 3; round++) {
      vector<float> c = g.c;
      parallel(v.nz * v.ny, [&](int row) {
        for (int i = 0; i < v.nx; i++) {
          size_t id = (size_t)row * v.nx + i; if (g.ok[id] != 1) continue;
          float s[12], w = 1; for (int m = 0; m < 12; m++) s[m] = c[id * 12 + m];
          auto take = [&](size_t q) { w += 0.4f; for (int m = 0; m < 12; m++) s[m] += c[q * 12 + m] * 0.4f; };
          for (int a = 0; a < 3; a++) { if (sees[id] >> a & 1) take(id + jump[a]); if (id >= jump[a] && (sees[id - jump[a]] >> a & 1)) take(id - jump[a]); }
          for (int m = 0; m < 12; m++) g.c[id * 12 + m] = s[m] / w;
        }
      });
    }
    // Buried and outdoor probes take over the light of the rooms next to them, so filtering pulls in neither darkness nor daylight.
    // Between a dim room and a bright one the dim one counts: a glow along the edge of a vault shows far more than a little shade.
    vector<uint8_t> ok(n); for (size_t i = 0; i < n; i++) ok[i] = g.ok[i] == 1;
    for (int grow = 0; grow < 4; grow++) {
      vector<uint8_t> was = ok; vector<float> c = g.c;
      for (int k = 0; k < v.nz; k++) for (int j = 0; j < v.ny; j++) for (int i = 0; i < v.nx; i++) {
        size_t id = ((size_t)k * v.ny + j) * v.nx + i; if (was[id]) continue;
        float s[12] = {}, w = 0;
        around(i, j, k, [&](size_t q, float e) { if (was[q]) { float dim = c[q * 12] + c[q * 12 + 4] + c[q * 12 + 8] + 0.02f; e /= dim * dim; w += e; for (int m = 0; m < 12; m++) s[m] += c[q * 12 + m] * e; } });
        if (w > 0) { for (int m = 0; m < 12; m++) g.c[id * 12 + m] = s[m] / w; ok[id] = 1; }
      }
    }
    // Panoramas for reflections: what a mirror would show from a few well-spread places. The first stands where there is most room,
    // each further one as far as possible from the others, behind a wall counting double, so that every hall gets its own.
    {
      vector<float> room(n, 0);
      parallel(v.nz * v.ny, [&](int row) {
        for (int i = 0; i < v.nx; i++) {
          size_t id = (size_t)row * v.nx + i; if (g.ok[id] != 1) continue;
          V p = v.lo + V{(float)i, (float)(row % v.ny), (float)(row / v.ny)} * v.cell; float near = 9;
          for (int c = -1; c <= 1; c++) for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) if (a || b || c) { Hit h{0, -1, false}; trace(p, norm(V{(float)a, (float)b, (float)c}), near, &h); if (h.tri >= 0) near = std::min(near, h.t); }
          room[id] = near;
        }
      });
      vector<float> gap(n, 1e9f); vector<V> chosen;
      int after = (int)(vols.data() + vols.size() - &v) - 1, left = std::min(10, MOST - (int)mirrorAt.size() / 4 - after);
      for (int k = 0; k < left; k++) {
        size_t best = 0; float score = 0;
        for (size_t id = 0; id < n; id++) if (room[id] > 0.5f) { float s = std::min(gap[id], 40.f) * std::min(room[id], 5.f); if (s > score) { score = s; best = id; } }
        if (score <= 0 || (k && gap[best] < 9)) break;
        V p = v.lo + V{(float)(best % v.nx), (float)(best / v.nx % v.ny), (float)(best / jump[2])} * v.cell;
        chosen.push_back(p); mirrorAt.insert(mirrorAt.end(), {p.x, p.y, p.z, (float)(&v - &vols[0])});
        parallel(v.nz * v.ny, [&](int row) {
          for (int i = 0; i < v.nx; i++) {
            size_t id = (size_t)row * v.nx + i; if (room[id] <= 0.5f) continue;
            V q = v.lo + V{(float)i, (float)(row % v.ny), (float)(row / v.ny)} * v.cell, d = p - q; float l = len(d);
            if (l < 1e-3f) { gap[id] = 0; continue; }
            gap[id] = std::min(gap[id], trace(q, d * (1 / l), l, nullptr) > 0 ? l : l * 2);
          }
        });
      }
      for (V p : chosen) {
        vector<float> px(MW * MH * 4, 0);
        parallel(MH, [&](int j) {
          const int S = 8;
          for (int i = 0; i < MW; i++) for (int s = 0; s < S * S; s++) {
            float az = ((i + (s % S + 0.5f) / S) / MW - 0.5f) * 6.2831853f, el = ((j + (s / S + 0.5f) / S) / MH - 0.5f) * 3.14159265f, q = std::cos(el);
            V d{q * std::cos(az), std::sin(el), q * std::sin(az)}, at = p, L{0, 0, 0}; float keep = 1, way = 0;
            for (int step = 0; step < 12; step++) {
              Hit h{0, -1, false}; trace(at, d, 1e6f, &h);
              if (h.tri < 0) { L = skyAt(d) * keep; if (!way) way = 60; break; }
              const Tri &t = tris[h.tri]; V x = at + d * h.t;
              if (t.glass > 0) { if (!way) way = h.t; keep *= std::sqrt(t.glass); at = x + d * 1e-3f; continue; }
              if (!way) way = h.t;
              if (h.back) break;
              V E{0, 0, 0}; float c = dot(t.n, env.sun);
              if (c > 0) { float s = trace(x + t.n * 2e-3f, env.sun, 1e6f, nullptr); if (s > 0) E = env.color * (c * s); }
              L = t.albedo * (E + irradiance(g, x, t.n)) * (keep / 3.14159265f);
              break;
            }
            float *o = &px[(j * MW + i) * 4]; const float w = 1.f / (S * S);
            o[0] += L.x * w; o[1] += L.y * w; o[2] += L.z * w; o[3] += std::min(way, 60.f) * w;
          }
        });
        // Lamps: too small to be hit by a ray, so their light is put into the texel they stand in.
        for (auto &l : lamps) {
          V d = l.p - p; float q = len(d); if (q < 0.5f || trace(p, d * (1 / q), q - 0.2f, nullptr) <= 0) continue;
          d = d * (1 / q); float el = std::asin(std::min(std::max(d.y, -1.f), 1.f)), omega = (6.2831853f / MW) * (3.14159265f / MH) * std::max(std::cos(el), 0.1f);
          int i = std::min(MW - 1, std::max(0, (int)((std::atan2(d.z, d.x) / 6.2831853f + 0.5f) * MW))), j = std::min(MH - 1, std::max(0, (int)((el / 3.14159265f + 0.5f) * MH)));
          float e = l.power * LAMP / (q * q + 0.12f) / omega; float *o = &px[(j * MW + i) * 4];
          o[0] += e * l.color.x; o[1] += e * (l.color.y * 0.75f + 0.25f); o[2] += e * (l.color.z * 0.75f + 0.25f);
        }
        for (float x : px) mirrors.push_back(half(x));
      }
    }
    vector<uint16_t> h(n * 4);
    for (int c = 0; c < 3; c++) { for (size_t i = 0; i < n; i++) for (int m = 0; m < 4; m++) h[i * 4 + m] = half(g.c[i * 12 + c * 4 + m]); fwrite(h.data(), 2, h.size(), o); }
    vector<uint8_t> flag((n + 3) / 4 * 4, 0); for (size_t i = 0; i < n; i++) flag[i] = (uint8_t)std::lround(std::max(out[i], 0.f) * 255);
    fwrite(flag.data(), 1, flag.size(), o);
    double mean = 0; size_t in = 0; for (size_t i = 0; i < n; i++) if (g.ok[i] == 1) mean += g.c[i * 12 + 4], in++;
    printf("  volume %d×%d×%d, %.0f%% in walls, %.0f%% outdoors, mean light indoors %.3f, %.1f s\n", v.nx, v.ny, v.nz, 100.0 * bad / n, 100.0 * outside / n, mean / std::max<size_t>(in, 1), seconds());
  }
  uint32_t many = (uint32_t)mirrorAt.size() / 4; fwrite(&many, 4, 1, o); fwrite(mirrorAt.data(), 4, mirrorAt.size(), o); fwrite(mirrors.data(), 2, mirrors.size(), o);
  printf("  %u panoramas for reflections\n", many);
  fclose(o);
  printf("  %.0f M rays, %.1f M/s\n", total / 1e6, total / 1e6 / seconds());
}
