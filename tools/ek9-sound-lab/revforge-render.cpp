#include "revforge.h"
#include <algorithm>
#include <cmath>
#include <fstream>
#include <iostream>
#include <sstream>
#include <vector>

// Rendering the upstream engine-sound library directly from external RPM and throttle.
int main(int argc, char** argv) {
    if (argc != 5 && argc != 6) return 2;
    std::ifstream config(argv[1]);
    std::stringstream text; text << config.rdbuf();
    std::string json = text.str();
    revforge_error error{};
    auto* sound = revforge_sound_create_json(json.data(), json.size(), 48000, &error);
    if (!sound) { std::cerr << "invalid Revforge preset\n"; return 1; }
    revforge_sound_set_listener(sound, REVFORGE_LISTENER_OUTSIDE);
    revforge_sound_set_volume(sound, .7f);
    const float rpm = std::stof(argv[2]), load = std::stof(argv[3]);
    revforge_sound_input input{};
    input.size = sizeof(input); input.rpm = rpm;
    input.load = load; input.throttle = load; input.gear = 0;
    input.boost = argc==6 ? std::stof(argv[5]) : 0;
    std::ofstream out(argv[4], std::ios::binary);
    std::vector<float> l(256), r(256);
    for(int block = 0; block < 375; ++block) {
        input.time_s = block * 256.0 / 48000;
        if (revforge_sound_set_input(sound, &input) != REVFORGE_OK) return 3;
        revforge_sound_render(sound, l.data(), r.data(), 256);
        if(block >= 125) {
            for(int i=0;i<256;++i) {
                float v=(l[i]+r[i])*.5f; out.write(reinterpret_cast<const char*>(&v),sizeof(v));
            }
        }
    }
    revforge_sound_destroy(sound);
}
