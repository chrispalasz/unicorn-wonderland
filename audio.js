const effects={
  'attack-unicorn':[[523,0,.11,1.27],[660,.035,.14,1.30],[988,.09,.21,1.07]],
  'attack-giraffe':[[312,0,.15,1.51,'triangle'],[535,.09,.14,.76,'triangle'],[307,.16,.15,.72]],
  'attack-shark':[[572,0,.11,.46,'triangle'],[771,.055,.08,.78],[368,.09,.18,.59]],
  'special-unicorn':[[660,0,.09,1.24],[880,.055,.17,1.18]],
  'special-giraffe':[[310,0,.13,1.92,'triangle'],[545,.095,.10,1.11]],
  'special-shark':[[560,0,.089,.60,'triangle'],[740,.058,.13,.54]],
  munch:[[530,0,.06],[650,.075,.055],[830,.13,.12]],
  bump:[[470,0,.09],[315,.07,.15]],
  giggle:[[780,0,.06],[975,.09,.06],[852,.17,.1]],
  poof:[[620,0,.11],[920,.085,.12],[1260,.15,.15]],
  stomp:[[190,0,.13,.38,'triangle'],[340,.09,.07,.72]],
  tap:[[550,0,.085,1.16]],
  farewell:[[523,0,.15,1.03],[660,.095,.17,1.04],[784,.19,.26,1.04],[1047,.31,.27,.99]]
};
const voiceCounts={snack:3,rex:3,bump:3,farewell:1};
const voiceRate={snack:1.40,rex:1.43,bump:1.37,farewell:1.34};

export class AudioCues{
  constructor(button){
    this.enabled=true;
    this.nextEffect=0;
    this.voices={snack:[],rex:[],bump:[],farewell:[]};
    this.speaking=null;
    this.activeEffects=new Set();
    this.musicWanted=false;
    this.musicOffset=0;
    this.music=null;
    button.addEventListener('click',()=>{
      this.enabled=!this.enabled;
      button.setAttribute('aria-pressed',String(this.enabled));
      button.setAttribute('aria-label',this.enabled?'Sound on':'Sound off');
      if(this.enabled){
        this.unlock();
        this.play('tap',true);
      }else{
        this.stopVoice();
        this.stopEffects();
        this.stopMusic();
      }
    });
    document.addEventListener('visibilitychange',()=>{
      if(!this.context) return;
      if(document.hidden){
        this.stopVoice();
        this.stopEffects();
        this.stopMusic();
        this.context.suspend().catch(()=>{});
      }else if(this.enabled) this.unlock();
    });
  }

  unlock(){
    if(!this.enabled) return;
    const Context=window.AudioContext ?? window.webkitAudioContext;
    if(!Context) return;
    try{
      if(!this.context){
        this.context=new Context();
        this.gain=this.channel(.16);
        this.voiceGain=this.channel(.31);
        this.musicGain=this.channel(.17);
        this.loadAudio();
      }
      if(this.context.state!=='running') this.context.resume().then(()=>this.syncMusic()).catch(()=>{});
      else this.syncMusic();
    }catch { /* The game is playable when a browser blocks audio. */ }
  }

  channel(volume){
    const channel=this.context.createGain();
    channel.gain.value=volume;
    channel.connect(this.context.destination);
    return channel;
  }

  async buffer(path){
    try{
      const response=await fetch(path);
      if(response.ok) return await this.context.decodeAudioData(await response.arrayBuffer());
    }catch { /* Other sounds remain available when an individual asset cannot load. */ }
  }

  loadAudio(){
    for(const [group,count] of Object.entries(voiceCounts)){
      for(let i=0;i<count;i++){
        this.buffer('./assets/voice-'+group+'-'+i+'.wav?v=cartoon').then(clip=>{
          if(clip) this.voices[group][i]=clip;
        });
      }
    }
    this.buffer('./assets/meadow-music.wav').then(clip=>{
      this.musicBuffer=clip;
      this.syncMusic();
    });
  }

  setMusic(wanted,reset=false){
    this.musicWanted=wanted;
    if(wanted) this.syncMusic();
    else this.stopMusic(reset);
  }

  syncMusic(){
    if(!this.musicWanted || !this.musicBuffer || this.music ||
      !this.enabled || document.hidden || this.context?.state!=='running') return;
    const source=this.context.createBufferSource();
    source.buffer=this.musicBuffer;
    source.loop=true;
    source.connect(this.musicGain);
    this.musicStarted=this.context.currentTime;
    this.music=source;
    source.start(0,this.musicOffset);
  }

  stopMusic(reset=false){
    if(this.music){
      const source=this.music;
      this.music=null;
      this.musicOffset=(this.musicOffset+this.context.currentTime-this.musicStarted)%source.buffer.duration;
      source.stop();
      source.disconnect();
    }
    if(reset) this.musicOffset=0;
  }

  stopVoice(){
    if(!this.speaking) return;
    const source=this.speaking;
    this.speaking=null;
    try{source.stop();}catch {}
  }

  voice(group,priority=false){
    if(!this.enabled || this.context?.state!=='running' || (this.speaking && !priority)) return false;
    const choices=this.voices[group].filter(Boolean);
    if(!choices.length) return false;
    this.stopVoice();
    const source=this.context.createBufferSource();
    source.buffer=choices[Math.floor(Math.random()*choices.length)];
    source.playbackRate.value=voiceRate[group];
    source.connect(this.voiceGain);
    source.onended=()=>{
      if(this.speaking===source) this.speaking=null;
      source.disconnect();
    };
    this.speaking=source;
    source.start();
    return true;
  }

  stopEffects(){
    for(const node of this.activeEffects){
      try{node.stop();}catch {}
    }
    this.nextEffect=0;
  }

  play(name,priority=false,transformed=false){
    if(!this.enabled || this.context?.state!=='running') return;
    const audio=this.context, now=audio.currentTime;
    if(now<this.nextEffect && !priority) return;
    this.nextEffect=now+.24;
    this.notes(effects[name],now,1);
    if(transformed) this.notes(effects.poof,now+.075,.55);
  }

  notes(notes,now,volume){
    for(const [frequency,offset,duration,target=.79,type='sine'] of notes){
      if(this.activeEffects.size>=10) return;
      const oscillator=this.context.createOscillator(), envelope=this.context.createGain(), start=now+offset;
      oscillator.type=type;
      oscillator.frequency.setValueAtTime(frequency,start);
      oscillator.frequency.exponentialRampToValueAtTime(frequency*target,start+duration);
      envelope.gain.setValueAtTime(.0001,start);
      envelope.gain.exponentialRampToValueAtTime(.32*volume,start+.013);
      envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
      oscillator.connect(envelope).connect(this.gain);
      this.activeEffects.add(oscillator);
      oscillator.onended=()=>{
        this.activeEffects.delete(oscillator);
        oscillator.disconnect();
        envelope.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start+duration);
    }
  }
}