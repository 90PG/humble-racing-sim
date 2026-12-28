// Offline physical operating-point capture. Native Revforge cam and turbo
// models drive the same synchronized pressure/flow/mechanical stems.
#include "revforge/preset_reader.hpp"
#include "revforge/engine_sound.hpp"
#include "revforge/sound_drive.hpp"
#include "revforge/twin_turbo.hpp"
#include "revforge/turbo.hpp"
#include "revforge/cam.hpp"
#include "revforge/memo.hpp"
#include <algorithm>
#include <cmath>
#include <fstream>
#include <iostream>
#include <sstream>
#include <vector>

using namespace revforge;

namespace {
double smooth(double x) {
    x=std::clamp(x,0.0,1.0);
    return x*x*(3.0-2.0*x);
}

// Derive the seat duration of a raised-cosine lobe from its duration at 1 mm.
// A measured lift curve may later replace the inferred shape without changing the interface.
void expandLobe(std::array<float,4>& timing,int index,float peak,float measuredSeatDeg=0) {
    if(peak<=1.01f || timing[index+1]<=timing[index]) return;
    const double fraction=1.0-2.0*std::asin(std::sqrt(1.0/peak))/3.141592653589793;
    const float center=(timing[index]+timing[index+1])*.5f;
    const float half=measuredSeatDeg>0?measuredSeatDeg/1440.f:std::min(.235f,(timing[index+1]-timing[index])*.5f/static_cast<float>(fraction));
    timing[index]=std::max(0.001f,center-half);
    timing[index+1]=std::min(.999f,center+half);
}

void applyTurboGeometry(TurboSpec& spec,const std::array<float,6>& geometry,int unit) {
    const int i=unit*3;
    if(geometry[i]>0){
        const double diameter=geometry[i]*.001;
        const double ratio=diameter/spec.wheelDiameterM;
        spec.wheelDiameterM=diameter;
        spec.inertia*=std::pow(ratio,5);
        spec.frictionW*=ratio*ratio;
        spec.referenceOmega/=ratio;
    }
    if(geometry[i+1]>0){
        const double radius=geometry[i+1]*.0005;
        const double ratio=radius/spec.turbineRadiusM;
        spec.turbineRadiusM=radius;
        spec.turbineK*=ratio*ratio;
    }
    if(geometry[i+2]>0){
        const double limit=spec.wheelDiameterM*geometry[i+2]*3.141592653589793/60.;
        spec.tipLimit=std::min(spec.tipLimit,limit);
    }
}

double boostFraction(const EngineConfig& engine,double rpm) {
    const auto& schedule=engine.referenceAcoustics.boostSchedule;
    if(schedule[1]<=schedule[0])return 1.;
    const double spool=.08+.92*smooth((rpm-schedule[0])/(schedule[1]-schedule[0]));
    const double taper=1.-(1.-schedule[3])*smooth((rpm-schedule[2])/std::max(100.,engine.redlineRpm-double(schedule[2])));
    return std::clamp(spool*taper,.05,1.);
}
}

int main(int argc,char** argv) {
    if (argc != 5 && argc != 6) return 2;
    std::ifstream file(argv[1]);std::stringstream json;json<<file.rdbuf();
    CarFile config;
    const auto result=readCar(json.str(),config);
    if(!result.ok()){std::cerr<<result.message<<"\n";return 1;}
    auto& powertrain=config.powertrain;
    auto& engine=powertrain.engine;
    Memo memo;engine.memo.memo=&memo;
    const float rpm=std::stof(argv[2]),load=std::stof(argv[3]);
    const bool valved=argc==6 && std::string(argv[5])=="valved";
    const bool turbo=engine.aspiration==Aspiration::Turbo;
    const bool regulatedDiesel=config.id=="M57D30TU2-TOP" || config.id=="OM651";
    const bool twin=usesTwinTurbo(engine);
    EngineSound sound(48000);
    EngineProfile profile=powertrain.profile();
    // The original variable intake mechanisms switch effective runner length.
    // Thresholds and shortened acoustic lengths are initial modeled values.
    if((config.id=="M54B30"||config.id=="M54B25")&&rpm>=4050)
        profile.referenceIntakeM*=.73f;
    // N53B30O0 has two DISA valves. Use the reference path in the middle
    // stage. The fixed N53B30U0 manifold retains its own length at all speeds.
    if(config.id=="N53B30O0")
        profile.referenceIntakeM*=rpm<3900 ? 1.15f : rpm<5200 ? 1.f : .82f;
    if(config.id=="CP4-R1"&&rpm>=10000)profile.referenceIntakeM*=.65f;
    if(config.id=="13B-MSP"){
        const auto& port=engine.referenceAcoustics.rotaryPorts;
        if(port[1]>0){
            auto normalized=[](float angle){return (angle-180.f)/720.f;};
            profile.portEvo=normalized(port[0]);profile.portEvc=normalized(port[1]);
            profile.portIo=normalized(port[2]);profile.portIc=normalized(port[3]);
            const float total=port[4]+port[7]+port[10];
            for(int i=0;i<3;++i){
                const int a=2+i*3,b=i*3;
                const float share=i==0?1.f:i==1?static_cast<float>(smooth((rpm-3500.f)/200.f)):static_cast<float>(smooth((rpm-6500.f)/200.f));
                profile.referenceRotaryIntake[b]=normalized(port[a]);
                profile.referenceRotaryIntake[b+1]=normalized(port[a+1]);
                profile.referenceRotaryIntake[b+2]=port[a+2]/total*share;
            }
        }
        if(rpm>=7500)profile.referenceIntakeM*=.70f;
    }
    if(config.id=="K20A-DC5-base"&&rpm>=4800)profile.referenceIntakeM*=.75f;
    if(profile.referenceCamGeometry[0]>0){
        const auto& g=profile.referenceCamGeometry;
        expandLobe(profile.camTiming,0,g[0],engine.referenceAcoustics.camTraceSeatDeg[0]);
        expandLobe(profile.camTiming,2,g[1],engine.referenceAcoustics.camTraceSeatDeg[1]);
        expandLobe(profile.camHighTiming,0,g[2],engine.referenceAcoustics.camTraceSeatDeg[2]);
        expandLobe(profile.camHighTiming,2,g[3],engine.referenceAcoustics.camTraceSeatDeg[3]);
        const float minimum=engine.referenceAcoustics.variableLiftMinMm;
        if(minimum>0){
            const float requested=static_cast<float>(std::pow(load,.55));
            profile.referenceCamGeometry[1]=minimum+(g[1]-minimum)*requested;
            profile.referenceCamGeometry[3]=minimum+(g[3]-minimum)*requested;
        }
    }
    if(engine.referenceAcoustics.exhaustPhaseDeg>0){
        const float phase=engine.referenceAcoustics.exhaustPhaseDeg*std::clamp((rpm-1000.f)/4500.f,0.f,1.f)*load/720.f;
        for(auto* timing:{&profile.camTiming,&profile.camHighTiming}){(*timing)[0]-=phase;(*timing)[1]-=phase;}
    }
    sound.setProfile(profile);sound.setListener(Listener::Outside);sound.setVolume(.7f);
    const bool high=profile.camTwoStep && rpm>=profile.camSwitchRpm && load>=.45f;
    SoundDrive drive;
    drive.hasDrive=true;drive.rpm=rpm;drive.load=drive.throttle=load;
    drive.cam.high=high;drive.cam.phaserDeg=static_cast<float>(camPhaserTargetDeg(engine,rpm,high)*(.35+.65*load));
    if(engine.referenceAcoustics.intakePhaseDeg>=0)drive.cam.phaserDeg=std::clamp(drive.cam.phaserDeg,-20.f,20.f)*engine.referenceAcoustics.intakePhaseDeg/40.f;
    TurboCharger single,highPressure,lowPressure;
    TwinTurbo doubleTurbo;
    TurboSpec hpSpec,lpSpec;
    const double breathing=turbo?breathingOf(powertrain,rpm):1.;
    int compoundStage=0;
    const double schedule=boostFraction(engine,rpm);
    const double spool=std::clamp((rpm-850.0)/850.0,0.0,1.0);
    const double scheduledBar=std::max(.025,engine.boostBar*schedule);
    const double demandedRatio=1.0+scheduledBar*(.30+.70*load);
    const bool om651=config.id=="OM651";
    const double crossoverEnd=om651?2800.:3200.;
    const double lpShare=smooth((rpm-1400.0)/(crossoverEnd-1400.0));
    const double hpBypass=smooth((rpm-(crossoverEnd-600.0))/600.0);
    if(regulatedDiesel){
        // R2S compressors in series, with the HP bypass opening at high flow.
        // Each shaft uses Revforge's native compressor/turbine balance. Split
        // the total requested pressure ratio between HP and LP. The operating
        // models exchange inlet pressure, temperature, flow and turbine outlet
        // pressure at every integration step. OEM maps remain unavailable.
        auto hp=powertrain,lp=powertrain;
        hp.engine.turboLayout=lp.engine.turboLayout=TurboLayout::Single;
        hp.engine.variableGeometry=lp.engine.variableGeometry=false;
        hp.engine.turboSize=TurboSize::Small;lp.engine.turboSize=TurboSize::Large;
        hp.engine.boostBar=1.1f;lp.engine.boostBar=1.7f;
        hpSpec=turboSpecOf(hp);lpSpec=turboSpecOf(lp);
        applyTurboGeometry(hpSpec,engine.referenceAcoustics.turboGeometry,0);
        applyTurboGeometry(lpSpec,engine.referenceAcoustics.turboGeometry,1);
        hpSpec.targetBar=std::max(.03,(std::pow(demandedRatio,1.0-lpShare)-1.0)*std::pow(demandedRatio,lpShare));
        lpSpec.targetBar=std::max(.03,std::pow(demandedRatio,lpShare)-1.0);
        highPressure.setSpec(hpSpec);lowPressure.setSpec(lpSpec);
        compoundStage=rpm<1500||load<.45?0:rpm<crossoverEnd||load<.55?1:2;
    }else if(turbo){
        // Keep rated dimensions at the nominal full-load rating. Only the pressure
        // controller target follows the torque/spool-derived operating schedule.
        if(twin){
            auto spec=twinTurboSpecOf(powertrain);
            spec.targetBar=scheduledBar;
            spec.reference.targetBar=scheduledBar;
            for(int i=0;i<spec.units;++i){
                applyTurboGeometry(spec.unit[i],engine.referenceAcoustics.turboGeometry,
                                   i==1 && engine.turboLayout==TurboLayout::TwinParallel ? 0 : i);
                spec.unit[i].targetBar=scheduledBar;
            }
            doubleTurbo.setSpec(spec);
        }else{
            auto spec=turboSpecOf(powertrain);
            applyTurboGeometry(spec,engine.referenceAcoustics.turboGeometry,0);
            spec.targetBar=scheduledBar;
            single.setSpec(spec);
        }
    }
    auto step=[&](){
        if(regulatedDiesel){
            TurboInput high,low;high.rpm=low.rpm=rpm;high.breathing=low.breathing=breathing;
            high.burning=low.burning=true;
            const double fuel=load*(.30+.70*spool);
            high.fill=low.fill=fuel;
            const auto& hpState=highPressure.state();
            const auto& lpState=lowPressure.state();
            const double engineAir=std::max(.003,hpState.engineFlow*(1.0-hpBypass)+lpState.engineFlow*hpBypass);
            const double exhaustMass=engineAir*(1.0+.055*fuel);
            const double hpGas=exhaustMass*(1.0-.90*hpBypass);
            high.compressorInletPa=std::clamp(lpState.chargePa,lpSpec.ambientPa,lpSpec.ambientPa*3.0);
            high.compressorInletK=std::clamp(lpState.compressorOutK,293.,550.);
            high.turbineOutletPa=std::clamp(lpState.turbineInPa,lpSpec.ambientPa,lpSpec.ambientPa*5.);
            high.exhaustFlow=hpGas;
            high.downstreamFlow=std::max(.002,engineAir*(1.0-hpBypass));
            low.downstreamFlow=std::clamp(std::max(0.,hpState.compressorFlow)*(1.0-hpBypass)+engineAir*hpBypass,.002,2.5*lpSpec.ratedFlow);
            low.exhaustFlow=exhaustMass;
            const double cooling=hpState.turbinePowerW/std::max(1.,exhaustMass*1100.);
            low.exhaustInletK=std::clamp(hpState.turbineInK-cooling,300.,1150.);
            highPressure.step(.001,high);
            lowPressure.step(.001,low);
            const double manifoldPa=hpState.chargePa*(1.0-hpBypass)+lpState.chargePa*hpBypass;
            const double manifoldRatio=std::clamp(manifoldPa/lpSpec.ambientPa,1.,demandedRatio);
            drive.boost=static_cast<float>(std::clamp((manifoldRatio-1.0)/engine.boostBar,0.0,1.0));
            drive.hasTurbo=drive.twinTurbo=true;drive.turbo=highPressure.drive();drive.turboB=lowPressure.drive();
            drive.turbo.levelShare=static_cast<float>(.85*(1.0-.75*hpBypass));
            drive.turboB.levelShare=static_cast<float>(.20+.75*lpShare);
        }else if(twin){
            TwinTurboInput input;input.rpm=rpm;input.fill=load;input.breathing=breathing;input.burning=true;
            input.targetBar=scheduledBar;doubleTurbo.step(.001,input);
            drive.boost=static_cast<float>(std::clamp(doubleTurbo.boost()*scheduledBar/engine.boostBar,0.,1.));
            drive.hasTurbo=true;drive.turbo=doubleTurbo.drive(0);
            drive.twinTurbo=doubleTurbo.spec().units==2;drive.turboB=doubleTurbo.drive(1);
        }else if(turbo){
            TurboInput input;input.rpm=rpm;input.fill=load;input.breathing=breathing;input.burning=true;
            single.step(.001,input);
            drive.boost=static_cast<float>(std::clamp(single.boost()*scheduledBar/engine.boostBar,0.,1.));
            drive.hasTurbo=true;drive.turbo=single.drive();
        }
    };
    for(int i=0;i<5000&&turbo;++i)step();
    std::ofstream out(argv[4],std::ios::binary);
    std::vector<float> samples(240*(valved?10:6));
    for(int block=0;block<400;++block){
        for(int ms=0;ms<5&&turbo;++ms)step();
        sound.apply(drive,nullptr);
        if(valved)sound.renderValvedStems(samples.data(),240);
        else sound.renderMixedStems(samples.data(),240);
        if(block>=130)out.write(reinterpret_cast<const char*>(samples.data()),samples.size()*sizeof(float));
    }
    if(turbo)std::cerr<<"turbo stage="<<(regulatedDiesel?compoundStage:twin?doubleTurbo.state().stage:0)<<" primary_rpm="<<drive.turbo.shaftHz*60
                      <<" secondary_rpm="<<(drive.twinTurbo?drive.turboB.shaftHz*60:0)<<" boost="<<drive.boost<<"\n";
    return out.good()?0:3;
}
