// Common reader for scripts/export.mjs. Native utilities only, not used at
// runtime.
#pragma once
#include <algorithm>
#include <cmath>
#include <embree4/rtcore.h>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>

struct V {
  float x, y, z;
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
  V operator*(float s) const { return {x * s, y * s, z * s}; }
  float dot(V b) const { return x * b.x + y * b.y + z * b.z; }
  float sq() const { return dot(*this); }
  V norm() const { return *this * (1.f / std::sqrt(sq() + 1.e-25f)); }
};
static_assert(sizeof(V) == 12 && sizeof(unsigned) == 4);

struct Architecture {
  RTCDevice device = rtcNewDevice(nullptr);
  RTCScene scene = nullptr;
  std::vector<int> panes;
  std::vector<V> lamps;

  Architecture() {
    if (!device || !(scene = rtcNewScene(device)))
      throw std::runtime_error("Failed to initialize Embree");
  }
  Architecture(const Architecture &) = delete;
  Architecture &operator=(const Architecture &) = delete;
  ~Architecture() {
    rtcReleaseScene(scene);
    rtcReleaseDevice(device);
  }
  void load(const std::string &path, RTCFilterFunctionN check = nullptr) {
    std::ifstream input(path, std::ios::binary);
    auto read = [&](void *data, size_t bytes) {
      if (!data || !input.read(static_cast<char *>(data), bytes))
        throw std::runtime_error("Cannot read scene from " + path);
    };
    unsigned lights;
    read(&lights, 4);
    lamps.resize(lights);
    if (lights)
      read(lamps.data(), lights * 12);
    while (input.peek() != std::char_traits<char>::eof()) {
      unsigned header[3];
      read(header, 12);
      auto g = rtcNewGeometry(device, RTC_GEOMETRY_TYPE_TRIANGLE);
      const unsigned nv = header[1], ni = header[2];
      read(rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0,
                                   RTC_FORMAT_FLOAT3, 12, nv),
           12ull * nv);
      read(rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0,
                                   RTC_FORMAT_UINT3, 12, ni),
           12ull * ni);
      rtcSetGeometryMask(g, header[0] == 1 ? 2 : 1);
      if (check)
        rtcSetGeometryIntersectFilterFunction(g, check);
      rtcCommitGeometry(g);
      const unsigned id = rtcAttachGeometry(scene, g);
      rtcReleaseGeometry(g);
      if (id == RTC_INVALID_GEOMETRY_ID)
        throw std::runtime_error("Failed to attach scene geometry");
      if (id >= panes.size())
        panes.resize(id + 1);
      panes[id] = header[0];
    }
    if (panes.empty())
      throw std::runtime_error("No geometry in " + path);
    rtcCommitScene(scene);
  }
};
