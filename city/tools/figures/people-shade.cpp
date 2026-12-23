// Ambient occlusion of the points of a figure by short rays: how far folds, armpits and hems lie in shade.
//   people-shade in.raw out.raw     in: pos (3n), nor (3n), tri (3t), reach (metres), rays; out: ao (n)
// With `cone` it tells instead which share of a cone round the normal is covered by the triangles (what lies under another garment).
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include <algorithm>
#include <map>
#include <thread>
using namespace std;
struct V { float x, y, z; float& operator[](int i) { return (&x)[i]; } float operator[](int i) const { return (&x)[i]; } };
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
struct Node { V lo, hi; int a, b; };
vector<V> P; vector<int> T, idx; vector<Node> tree;
static int make(int a, int b) {
  Node n; n.lo = {1e9, 1e9, 1e9}; n.hi = {-1e9, -1e9, -1e9};
  for (int i = a; i < b; i++) for (int j = 0; j < 3; j++) { V p = P[T[idx[i] * 3 + j]]; for (int c = 0; c < 3; c++) { n.lo[c] = min(n.lo[c], p[c]); n.hi[c] = max(n.hi[c], p[c]); } }
  int me = tree.size(); tree.push_back(n);
  if (b - a <= 4) { tree[me].a = a; tree[me].b = -b; return me; }
  V e = n.hi - n.lo; int ax = e.x > e.y ? (e.x > e.z ? 0 : 2) : (e.y > e.z ? 1 : 2), m = (a + b) / 2;
  nth_element(idx.begin() + a, idx.begin() + m, idx.begin() + b, [&](int i, int j) { return P[T[i * 3]][ax] + P[T[i * 3 + 1]][ax] + P[T[i * 3 + 2]][ax] < P[T[j * 3]][ax] + P[T[j * 3 + 1]][ax] + P[T[j * 3 + 2]][ax]; });
  int l = make(a, m), r = make(m, b); tree[me].a = l; tree[me].b = r; return me;
}
static float hit(V o, V d, float far) {
  int st[64], s = 0; st[s++] = 0; V inv = {1 / d.x, 1 / d.y, 1 / d.z}; float best = far;
  while (s) {
    const Node& n = tree[st[--s]]; float t0 = 0, t1 = best;
    for (int c = 0; c < 3; c++) { float a = (n.lo[c] - o[c]) * inv[c], b = (n.hi[c] - o[c]) * inv[c]; if (a > b) swap(a, b); t0 = max(t0, a); t1 = min(t1, b); }
    if (t0 > t1) continue;
    if (n.b < 0) { for (int i = n.a; i < -n.b; i++) { V a = P[T[idx[i] * 3]], e1 = P[T[idx[i] * 3 + 1]] - a, e2 = P[T[idx[i] * 3 + 2]] - a, h = cross(d, e2); float q = dot(e1, h); if (fabsf(q) < 1e-12f) continue; float f = 1 / q; V v = o - a; float u = f * dot(v, h); if (u < 0 || u > 1) continue; V w = cross(v, e1); float x = f * dot(d, w); if (x < 0 || u + x > 1) continue; float t = f * dot(e2, w); if (t > 1e-4f && t < best) best = t; } }
    else { st[s++] = n.a; st[s++] = n.b; }
  }
  return best;
}
int main(int argc, char** argv) {
  FILE* fp = fopen(argv[1], "rb"); uint32_t L; fread(&L, 4, 1, fp); string h(L, 0); fread(&h[0], 1, L, fp); long base = 4 + L;
  auto arr = [&](const char* k, void* out, size_t sz) { size_t p = h.find(string("\"") + k + "\""); size_t b = h.find('[', p), c = h.find(',', b) + 1, d = h.find(',', c) + 1; long n = atol(h.c_str() + c), at = atol(h.c_str() + d); if (out) { fseek(fp, base + at, SEEK_SET); fread(out, sz, n, fp); } return n; };
  auto num = [&](const char* k, double dv) { size_t p = h.find(string("\"") + k + "\""); return p == string::npos ? dv : atof(h.c_str() + h.find(':', p) + 1); };
  size_t n = arr("pos", nullptr, 4) / 3; P.resize(n); vector<V> N(n); arr("pos", P.data(), 4); arr("nor", N.data(), 4); T.resize(arr("tri", nullptr, 4)); arr("tri", T.data(), 4); fclose(fp);
  float reach = num("reach", 0.12); int rays = num("rays", 64); double cone = num("cone", 0); // cone > 0: the share of rays within this cosine of the normal that meet something
  idx.resize(T.size() / 3); for (size_t i = 0; i < idx.size(); i++) idx[i] = i; make(0, idx.size());
  vector<float> ao(n); int K = max(1u, min(6u, thread::hardware_concurrency())); vector<thread> th;
  for (int k = 0; k < K; k++) th.emplace_back([&, k] {
    for (size_t i = k; i < n; i += K) {
      V z = N[i]; float l = sqrtf(dot(z, z)); if (l < 1e-9f) { ao[i] = 1; continue; } z = z * (1 / l); V x = fabsf(z.x) < 0.8f ? V{1, 0, 0} : V{0, 1, 0}; x = x - z * dot(x, z); x = x * (1 / sqrtf(dot(x, x))); V y = cross(z, x); float s = 0;
      if (cone > 0) { for (int r = 0; r < rays; r++) { float c = 1 - (1 - (float)cone) * (r + 0.5f) / rays, q = sqrtf(1 - c * c), a = r * 2.39996323f; V d = x * (q * cosf(a)) + y * (q * sinf(a)) + z * c; s += hit(P[i] + z * 0.0004f, d, reach) < reach; } ao[i] = s / rays; continue; }
      for (int r = 0; r < rays; r++) { float u = (r + 0.5f) / rays, a = r * 2.39996323f + i * 1.7f, c = sqrtf(1 - u), q = sqrtf(u); V d = x * (q * cosf(a)) + y * (q * sinf(a)) + z * c; float t = hit(P[i] + z * 0.0015f, d, reach); s += min(1.0f, t / reach); }
      ao[i] = s / rays;
    }
  });
  for (auto& t : th) t.join();
  FILE* o = fopen(argv[2], "wb"); string j = "{\"ao\": [\"f4\", " + to_string(n) + ", 0]}"; while ((j.size() + 4) % 4) j += ' '; L = j.size(); fwrite(&L, 4, 1, o); fwrite(j.data(), 1, L, o); fwrite(ao.data(), 4, n, o); fclose(o);
}
