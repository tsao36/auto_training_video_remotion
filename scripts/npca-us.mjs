import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';

const chapters = JSON.parse(readFileSync('src/remotion/npca-cues.json', 'utf8'));
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v','error','-y',...args]);
const profiles = JSON.parse(readFileSync('voice-samples/profiles.json','utf8'));
const profile = profiles.find(item => item.provider === 'moss-tts' && item.name === 'tsao MOSS');
if (!profile) throw Error('Missing tsao MOSS voice profile');
const reference = readFileSync(`voice-samples/${profile.fileName}`).toString('base64');
const duration = file => Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file]));
const stem = 'out/Wifi8_NPCA_Tsao';
const tracks = [];
for (const [chapter,cues] of chapters.entries()) {
  const sources = [];
  const filters = [];
  const tail = Math.min(400,cues[0].startMs);
  for (const [part,cue] of cues.entries()) {
    const input = cue.text.replace('NPCA','N P C A').replace('Wi-Fi 8','Wi Fi eight');
    const key = createHash('sha256').update(reference).update(input).digest('hex').slice(0,16);
    const file = `out/npca-us-${key}.wav`;
    const target = (cue.endMs-cue.startMs-tail)/1150;
    let length = existsSync(file) ? duration(file) : 0;
    for (let attempt=0; attempt<5 && (length<1.7 || length>6 || length>target*1.65); attempt++) {
      const response = await fetch('http://127.0.0.1:8003/v1/audio/speech',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({input,ref_audio:reference}),
      });
      if (!response.ok) throw Error(await response.text());
      const wav = Buffer.from(await response.arrayBuffer());
      if (wav.toString('ascii',0,4)!=='RIFF') throw Error('Invalid speech response');
      writeFileSync(file,wav);
      length = duration(file);
    }
    if (length<1.7 || length>6 || length>target*1.65) throw Error(`Check ${cue.text}: ${length}s`);
    sources.push('-i',file);
    filters.push(`[${part}:a]atempo=${length/target},aresample=48000,afade=in:d=0.01,adelay=${cue.startMs}:all=1[v${part}]`);
  }
  const track = `${stem}-chapter-${chapter}.wav`;
  filters.push(cues.map((_,part)=>`[v${part}]`).join('')+`amix=inputs=${cues.length}:normalize=0,loudnorm=I=-16:TP=-2:LRA=8,aresample=48000,apad=whole_len=1440000,atrim=end_sample=1440000,asetpts=N/SR/TB`);
  ffmpeg(...sources,'-filter_complex',filters.join(';'),'-ar','48000','-ac','2',track);
  tracks.push('-i',track);
  console.log('Chapter',chapter+1,'ready');
}
ffmpeg(...tracks,'-filter_complex',`concat=n=${chapters.length}:v=0:a=1`,'-c:a','aac','-b:a','192k',`${stem}_voice.m4a`);
const mix = [
  '[2:a]aresample=48000,asplit=3[first][second][third]',
  '[first][second]acrossfade=d=3:c1=qsin:c2=qsin[loop]',
  '[loop][third]acrossfade=d=3:c1=qsin:c2=qsin,atrim=duration=300,loudnorm=I=-29:TP=-5:LRA=7,aresample=48000,afade=in:d=2,afade=out:st=295:d=5[bed]',
  '[1:a]asplit[voice][trigger]',
  '[bed][trigger]sidechaincompress=threshold=0.035:ratio=3:attack=20:release=550[bg]',
  '[voice][bg]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.85:level=false:latency=true[mix]',
];
ffmpeg('-i','out/Wifi8_NPCA_Tutorial_MOSS.mp4','-i',`${stem}_voice.m4a`,'-i','bgmusic/danyvin-lofi-chill-638526.mp3','-filter_complex',mix.join(';'),'-map','0:v','-map','[mix]','-c:v','copy','-c:a','aac','-b:a','256k','-t','300','-movflags','+faststart',`${stem}_MOSS.mp4`);
ffmpeg('-i',`${stem}_MOSS.mp4`,'-map','0:a','-c:a','copy','public/wifi8-demo/tutorial/tsao-mix.m4a');