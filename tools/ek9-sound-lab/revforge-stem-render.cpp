#include "revforge.h"
#include <fstream>
#include <iostream>
#include <sstream>
#include <vector>

// Same stationary exterior listener and control blocks as revforge-render.cpp.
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
    revforge_sound_input input{};
    input.size = sizeof(input);
    input.rpm = std::stof(argv[2]);
    input.load = input.throttle = std::stof(argv[3]);
    input.gear = 0;
    input.boost = argc == 6 ? std::stof(argv[5]) : 0;
    std::ofstream out(argv[4], std::ios::binary);
    #ifdef REVFORGE_VALVED_CAPTURE
    std::vector<float> samples(256 * 10);
#else
    std::vector<float> samples(256 * 6);
#endif
    for (int block = 0; block < 375; ++block) {
        input.time_s = block * 256.0 / 48000;
        if (revforge_sound_set_input(sound, &input) != REVFORGE_OK) return 3;
        #ifdef REVFORGE_VALVED_CAPTURE
        revforge_sound_render_valved_stems(sound, samples.data(), 256);
#else
        revforge_sound_render_mixed_stems(sound, samples.data(), 256);
#endif
        if (block >= 125)
            out.write(reinterpret_cast<const char*>(samples.data()), samples.size() * sizeof(float));
    }
    revforge_sound_destroy(sound);
}
