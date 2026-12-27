#include "crankwave/c_api.h"
#include <array>
#include <fstream>
#include <iostream>
#include <iterator>
#include <string>
#include <vector>

std::string read(const char* path) {
    std::ifstream in(path,std::ios::binary);
    if(!in) throw std::runtime_error(std::string("Cannot read ")+path);
    return {std::istreambuf_iterator<char>(in),{}};
}
crankwave_utf8_view_t view(const std::string& text){return {text.data(),text.size()};}
crankwave_byte_view_t bytes(const std::string& data){return {reinterpret_cast<const uint8_t*>(data.data()),data.size()};}
void check(crankwave_context_t* context,crankwave_status_t status,const char* step) {
    if(status==CRANKWAVE_STATUS_OK)return;
    crankwave_error_info_t error{};
    crankwave_context_get_last_error(context,&error);
    std::vector<char> msg(error.message_utf8_bytes+1),code(error.detail_code_utf8_bytes+1);
    crankwave_error_text_buffers_t out{{code.data(),code.size()},{msg.data(),msg.size()}};
    crankwave_context_copy_last_error_text(context,&out);
    std::cerr<<step<<": "<<status<<" "<<code.data()<<" "<<msg.data()<<"\n";
    for(size_t i=0;i<error.diagnostic_count;++i){
        crankwave_diagnostic_info_t d{};
        crankwave_context_get_diagnostic(context,i,&d);
        std::vector<char> detail(d.message_utf8_bytes+1),pointer(d.json_pointer_utf8_bytes+1);
        crankwave_diagnostic_text_buffers_t buffers{{pointer.data(),pointer.size()},{nullptr,0},{nullptr,0},{detail.data(),detail.size()}};
        crankwave_context_copy_diagnostic_text(context,i,&buffers);
        std::cerr<<pointer.data()<<": "<<detail.data()<<"\n";
    }
    throw std::runtime_error(step);
}
int main(int argc,char** argv){
    if(argc!=6)return 2;
    try {
        auto engine=read(argv[1]),scenario=read(argv[2]),ir=read(argv[3]),accessory=read(argv[4]);
        crankwave_context_t* context=nullptr;
        if(crankwave_context_create(crankwave_api_version(),&context)!=CRANKWAVE_STATUS_OK)return 2;
        const std::string irId="ek9-exhaust-ir", accessoryId="warm-generic-accessories";
        const std::array assets{crankwave_asset_payload_t{CRANKWAVE_ASSET_AUDIO,view(irId),bytes(ir)},
                                crankwave_asset_payload_t{CRANKWAVE_ASSET_ACCESSORY_CONFIGURATION,view(accessoryId),bytes(accessory)}};
        crankwave_engine_handle_t e=CRANKWAVE_INVALID_HANDLE;
        crankwave_scenario_handle_t s=CRANKWAVE_INVALID_HANDLE;
        crankwave_session_handle_t session=CRANKWAVE_INVALID_HANDLE;
        check(context,crankwave_compile_engine_json(context,view(engine),assets.data(),assets.size(),&e),"compile engine");
        check(context,crankwave_compile_scenario_json(context,e,view(scenario),&s),"compile scenario");
        check(context,crankwave_create_session(context,s,CRANKWAVE_SESSION_EXECUTION_FINITE_SCENARIO,&session),"create session");
        crankwave_session_descriptor_t descriptor{};
        check(context,crankwave_session_get_descriptor(context,session,&descriptor),"descriptor");
        unsigned bus=0;
        for(unsigned i=0;i<descriptor.audio_bus_count;++i){
            crankwave_audio_bus_descriptor_t d{};
            check(context,crankwave_session_get_audio_bus_descriptor(context,session,i,&d),"bus");
            if(d.kind==CRANKWAVE_AUDIO_BUS_ENGINE_RAW_MASTER){bus=i;break;}
        }
        std::vector<float> audio(descriptor.maximum_delivery_frames_per_process_call);
        std::vector<crankwave_session_telemetry_t> telemetry(descriptor.maximum_telemetry_frames_per_process_call);
        std::ofstream out(argv[5],std::ios::binary);
        double meanRpm=0;size_t frames=0;
        for(;;){
            crankwave_audio_copy_buffer_t buffer{bus,audio.data(),audio.size(),0};
            crankwave_process_info_t info{};
            check(context,crankwave_session_process(context,session,&buffer,1,telemetry.data(),telemetry.size(),nullptr,0,&info),"process");
            if(info.kind==CRANKWAVE_PROCESS_COMPLETED) break;
            if(info.block_phase==CRANKWAVE_BLOCK_AUDIBLE){
                out.write(reinterpret_cast<const char*>(audio.data()),buffer.samples_written*sizeof(float));
                for(size_t i=0;i<info.telemetry_written;++i){meanRpm+=telemetry[i].engine.engine_speed_rpm;++frames;}
            }
        }
        std::cout<<descriptor.delivery_rate_numerator_hz/descriptor.delivery_rate_denominator<<" "<<(frames?meanRpm/frames:0)<<"\n";
        crankwave_context_destroy(context);
    }catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;}
}
