// Look for visible, nearly coincident faces in the static architecture.
// Reject each hit so that Embree also visits the surface just behind it.
// A pair of hits along a shared edge is not a pair of overlapping faces.
#include "scene.h"
#include <iostream>
#include <map>
using namespace std;

struct Hit {
  float t = 1000;
  unsigned mesh = RTC_INVALID_GEOMETRY_ID;
  unsigned face = 0;
  V normal{};
  float edge = 0;
};
struct Query {
  RTCRayQueryContext context;
  Hit first, second;
};
void record(const RTCFilterFunctionNArguments *args) {
  // rtcIntersect1 always uses a one-ray packet.
  auto &q = *reinterpret_cast<Query *>(args->context);
  const auto &r = *reinterpret_cast<RTCRay *>(args->ray);
  const auto &h = *reinterpret_cast<RTCHit *>(args->hit);
  args->valid[0] = 0;
  if (h.geomID == q.first.mesh && h.primID == q.first.face)
    return;
  Hit candidate{r.tfar,
                h.geomID,
                h.primID,
                {h.Ng_x, h.Ng_y, h.Ng_z},
                min({h.u, h.v, 1.f - h.u - h.v})};
  if (candidate.t < q.first.t) {
    q.second = q.first;
    q.first = candidate;
  } else if (candidate.t < q.second.t) {
    q.second = candidate;
  }
}

bool sharedEdge(RTCScene scene, const Hit &a, const Hit &b) {
  if (a.edge > 0.0001f || b.edge > 0.0001f)
    return false;
  auto vertex = [&](const Hit &hit, unsigned i) {
    auto geometry = rtcGetGeometry(scene, hit.mesh);
    const auto *indices = static_cast<unsigned *>(
        rtcGetGeometryBufferData(geometry, RTC_BUFFER_TYPE_INDEX, 0));
    const auto *points = static_cast<V *>(
        rtcGetGeometryBufferData(geometry, RTC_BUFFER_TYPE_VERTEX, 0));
    return points[indices[hit.face * 3 + i]];
  };
  int shared = 0;
  for (unsigned i = 0; i < 3; ++i)
    for (unsigned j = 0; j < 3; ++j)
      if ((vertex(a, i) - vertex(b, j)).sq() < 1.e-10f) {
        ++shared;
        break;
      }
  return shared == 2;
}

int main(int argc, char **argv) try {
  if (argc < 2)
    throw runtime_error("Usage: check-surfaces scene.bin [rays per viewpoint]");
  const string path(argv[1]);
  const int n = argc > 2 ? stoi(argv[2]) : 40000;
  if (n <= 0)
    throw runtime_error("Expected a positive ray count");
  Architecture model;
  model.load(path, record);
  ifstream meshes(path + ".meshes"), views(path + ".views");
  vector<string> names(model.panes.size());
  for (auto &name : names)
    if (!(meshes >> name))
      throw runtime_error("Missing mesh names. Re-run export.mjs.");
  // Start with the actual visitor shortcuts, then sample along the walk.
  vector<V> eyes;
  V eye;
  while (views >> eye.x >> eye.y >> eye.z)
    eyes.push_back(eye);
  if (eyes.empty())
    throw runtime_error("Missing visitor viewpoints. Re-run export.mjs.");
  eyes.insert(eyes.end(),
              {{22, 12.72, 20},      {19.8, 12.72, -26}, {17.52, 12.72, 27.33},
               {20, 12.72, 2.33},    {-20, 12.72, -8},   {-29, 12.72, 35},
               {-28.6, 1.72, 41.4},  {-33, 2.35, 41},    {-33, 6.1, 41},
               {-39.67, 7.31, 35.0}, {7.5, 1.72, 42.08}, {.1, 1.72, 45.7},
               {0, 1.72, 50},        {18, .87, 53},      {4, .87, 71},
               {3, .87, 95},         {29, .87, 74.25},   {33, .87, 77},
               {50, .87, 71},        {44, .87, 90},      {56, .87, 91},
               {0, 3.44, 1},         {0, 1.72, -13},     {0, 2.13, -20},
               {-4.2, 2.13, -23},    {0, 2.13, -29},     {10, 1.72, 5},
               {16, 1.72, 25},       {19, 1.72, -24},    {26, 1.72, 26},
               {23, 1.72, 6},        {8.2, 1.72, -8.27}});
  map<string, size_t> counts;
  size_t total = 0;
  for (const auto &p : eyes) {
    RTCIntersectArguments args;
    rtcInitIntersectArguments(&args);
    for (int i = 0; i < n; ++i) {
      const float y = 1.f - 2.f * (i + .32f) / n, radius = sqrtf(1.f - y * y),
                  angle = 2.39996323f * i;
      V d{radius * cosf(angle), y, radius * sinf(angle)};
      RTCRayHit ray{};
      ray.ray = {p.x, p.y, p.z, 0.16f, d.x, d.y, d.z, 0, 170, ~0u, 0, 0};
      ray.hit.geomID = RTC_INVALID_GEOMETRY_ID;
      Query q;
      rtcInitRayQueryContext(&q.context);
      args.context = &q.context;
      rtcIntersect1(model.scene, &ray, &args);
      const auto &a = q.first, &b = q.second;
      if (b.t > 170 || b.t - a.t >= max(0.000015f, a.t * 0.0000014f) ||
          abs(a.normal.norm().dot(b.normal.norm())) < 0.999983f ||
          sharedEdge(model.scene, a, b))
        continue;
      V at = p + d * a.t;
      string pair =
          names[min(a.mesh, b.mesh)] + " / " + names[max(a.mesh, b.mesh)];
      if (++counts[pair] <= 3)
        cout << names[a.mesh] << " #" << a.face << " and " << names[b.mesh]
             << " #" << b.face << " near (" << at.x << ", " << at.y << ", "
             << at.z << ")\n";
      ++total;
    }
  }
  for (const auto &entry : counts)
    cout << entry.first << " " << entry.second << " samples\n";
  cout << total << " possible surface conflicts in " << eyes.size() * n
       << " rays from " << eyes.size() << " viewpoints.\n";
  return total ? 1 : 0;
} catch (const exception &error) {
  cerr << error.what() << '\n';
  return 2;
}
