// Optional offline bake. Reads the indexed geometry exported by export.mjs.
// Build with a C++17 compiler and Embree 4. The browser needs only the baked
// atlas.
#include "scene.h"
#include <atomic>
#include <iostream>
#include <thread>
using namespace std;
const int W = 208, H = 80, D = 304;
const V sun = V{83, 115, 44}.norm();
Architecture model;
auto &scene = model.scene;
auto &panes = model.panes;
auto &lamps = model.lamps;
vector<V> grid(W * H * D);
vector<V> rays;
atomic<int> row(0);
struct alignas(16) Hit {
  RTCRayHit ray;
  char padding[64];
};
bool visible(V p, V dir, float far = 160) {
  RTCRay r = {p.x, p.y, p.z, .024f, dir.x, dir.y, dir.z, 0, far, 1, 0, 0};
  rtcOccluded1(scene, &r);
  return r.tfar >= 0;
}
V sample(V p, int count) {
  V sum{};
  if (p.y > 25 && p.z > 48)
    return {.93, .17, 0};
  if (p.y > 38 && (abs(p.x) > 23 || abs(p.z) > 26))
    return {.96, .17, 0};
  for (int j = 0; j < count; j++) {
    V d = rays[j];
    Hit a;
    a.ray.ray = {p.x, p.y, p.z, .012f, d.x, d.y, d.z, 0, 150, ~0u, 0, 0};
    a.ray.hit.geomID = RTC_INVALID_GEOMETRY_ID;
    rtcIntersect1(scene, &a.ray);
    auto &h = a.ray.hit;
    if (h.geomID == RTC_INVALID_GEOMETRY_ID) {
      sum.x += d.y > 0 ? 1.55f : .44f;
      continue;
    }
    const float t = a.ray.ray.tfar;
    if (panes[h.geomID]) {
      // Woven canvas transmits diffuse skylight and scatters direct sun.
      const bool cloth = panes[h.geomID] == 2;
      sum.x += cloth ? .81f : 1.42f;
      if (cloth)
        sum.y += .22f;
      continue;
    }
    V point = p + d * t;
    V n = V{h.Ng_x, h.Ng_y, h.Ng_z}.norm();
    if (n.dot(d) > 0)
      n = n * (-1);
    sum.x += (1 - expf(-.28f * t)) * .16f;
    const float l = n.dot(sun);
    if (l > 0 && visible(point + n * .011f, sun))
      sum.y += l;
  }
  sum = sum * (1.f / count);
  if (p.y < 19 && p.x < 36 && p.z < 54) {
    for (auto l : lamps) {
      V r = l - p;
      float d = r.sq();
      if (d > 67)
        continue;
      const float dist = sqrtf(d);
      if (visible(p, r.norm(), dist - .075f))
        sum.z += .22f * (1.f / (.66f + d) - 1 / 67.f);
    }
  }
  return sum;
}
void trace(int count) {
  int k;
  while ((k = row++) < D) {
    for (int j = 0; j < H; j++)
      for (int i = 0; i < W; i++) {
        V p = {i * .5f - 42.75f, -1.f + .25f * j + .006f * j * j,
               k * .5f - 41.75f};
        grid[(k * H + j) * W + i] = sample(p, count);
      }
  }
}
int main(int argc, char **argv) {
  if (argc < 3)
    return 1;
  try {
    model.load(argv[1]);
  } catch (const exception &error) {
    cerr << error.what() << endl;
    return 2;
  }
  cerr << "Baking " << lamps.size() << " lamps and " << panes.size()
       << " meshes." << endl;
  int N = argc > 3 ? atoi(argv[3]) : 128;
  if (N < 1) {
    cerr << "Please specify a positive sample count." << endl;
    return 3;
  }
  for (int j = 0; j < N; j++) {
    float y = 2.f * (j + .5f) / N - 1, r = sqrtf(1 - y * y),
          a = j * 2.39996323f;
    rays.push_back({r * sinf(a), y, r * cosf(a)});
  }
  vector<thread> threads;
  const unsigned workers = max(3u, thread::hardware_concurrency()) - 2;
  for (unsigned j = 0; j < workers; j++)
    threads.emplace_back(trace, N);
  for (auto &t : threads)
    t.join();
  // Smooth the spherical samples and arrange Z slices row-major in a 16 x 19
  // atlas.
  vector<unsigned char> out(W * H * D * 3);
  for (int k = 0; k < D; k++)
    for (int j = 0; j < H; j++)
      for (int i = 0; i < W; i++) {
        auto get = [&](int x, int y, int z) {
          return grid[(clamp(z, 0, D - 1) * H + clamp(y, 0, H - 1)) * W +
                      clamp(x, 0, W - 1)];
        };
        V l = get(i, j, k) * .52f;
        for (int s : {1, -1})
          l = l +
              (get(i + s, j, k) + get(i, j + s, k) + get(i, j, k + s)) * .08f;
        const int offset = 3 * ((k / 16 * H + j) * 16 * W + k % 16 * W + i);
        out[offset] = clamp(sqrtf(l.x) * 238.f, 0.f, 255.f);
        out[offset + 1] = clamp(sqrtf(l.y) * 334.f, 0.f, 255.f);
        out[offset + 2] = clamp(sqrtf(l.z) * 223.f, 0.f, 255.f);
      }
  if (!ofstream(argv[2], ios::binary).write((char *)out.data(), out.size()))
    return 4;
}
