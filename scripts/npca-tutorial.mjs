import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';

const chapters = `Watch the ping reading on this Wi-Fi 8 monitor.
With the primary busy, it shows 49 milliseconds.
Now look again. The red band is still there.
But the ping reading is back to 2 milliseconds.
What changed? The radio has another way in.
We call it non-primary channel access, or NPCA.

Start with the highway on the left of this board.
Several lanes are open, but look at the entrance.
Every car in the queue needs that same ramp.
Now follow the blue cars on the right.
A temporary entrance lets them bypass the queue.
The road stayed the same width. Access changed.

On a wireless network, the entrance is a channel.
Normally, devices contend on the primary channel.
A nearby network can keep that channel busy.
Even if other channels are clear, a packet may wait.
With NPCA, compatible devices have another option.
They can contend on a designated alternate channel.

Now find the bandwidth view on the lab monitor.
This test uses 160 megahertz, unlike the drawing.
Count eight rows of 20 megahertz each.
The lower four form the primary 80 megahertz.
Find row three. That is our primary channel.
The upper four rows are the other half of this link.

Before we change anything, check the switch.
The device supports NPCA, but the switch is off.
Next, look at the ping trace in the middle.
Ping measures the time for a round trip.
Here the display reads 2 milliseconds.
Keep that number in mind as traffic builds.

Watch the lower half of the bandwidth display.
The red area spreads across the primary block.
The legend attributes red to other traffic.
Notice how much of the upper block stays gray.
Now follow the line as the ping values fluctuate.
A packet can spend time waiting before it travels.

Pause here and read the number above the graph.
This sample shows 49 milliseconds with NPCA off.
Look back along the line. The samples vary widely.
One high point even crosses 100 milliseconds.
So 49 is a snapshot, not the average delay.
What could the radio do with that open upper half?

Watch the switch above the bandwidth chart.
The operator turns on non-primary channel access.
Look for the new marker in the upper block.
Row seven is now marked for alternate access.
The primary channel has not permanently moved.
Access still depends on sensing and contention.

Now read both parts of the monitor together.
The lower block is still red in this frame.
Above it, the alternate channel is marked.
The ping display reads 2 milliseconds again.
Check the vertical scale. The graph has rescaled.
Compare the numbers, not the height of the peaks.

Here are the three readings from the recording.
At baseline, we saw 2 milliseconds.
Under load with NPCA off, we saw 49.
With NPCA on, we saw 2 in the selected frame.
To measure a typical gain, repeat under equal load.
Remember the ramp. A second entrance can cut the wait.`.split('\n\n');

const dir = 'public/wifi8-demo/tutorial';
mkdirSync(dir, {recursive:true});
const reference = readFileSync('voice-samples/212ad38f862e2ab0.wav').toString('base64');
const timeline = [];
for (const [index, chapter] of chapters.entries()) {
  const lines = chapter.split('\n');
  const inputs = [];
  const lengths = [];
  for (const text of lines) {
    const input = text.replace('NPCA','N P C A').replace('Wi-Fi 8','Wi Fi eight');
    const file = `out/npca-${createHash('sha256').update(input).digest('hex').slice(0,16)}.wav`;
    const seconds = () => Number(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0',file]));
    const valid = () => existsSync(file) && seconds() >= 2 && seconds() <= 6;
    for (let attempt=0; !valid() && attempt<4; attempt++) {
      const response = await fetch('http://127.0.0.1:8003/v1/audio/speech', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({input,ref_audio:reference}),
      });
      if (!response.ok) throw Error(await response.text());
      const audio = Buffer.from(await response.arrayBuffer());
      if (audio.toString('ascii',0,4)!=='RIFF') throw Error('Invalid MOSS response');
      writeFileSync(file,audio);
    }
    inputs.push('-i',file);
    if (!valid()) throw Error(text);
    lengths.push(seconds());
  }
  const tempo = Math.max(.92,lengths.reduce((sum,value)=>sum+value,0)/27.6);
  const gap = (30-lengths.reduce((sum,value)=>sum+value,0)/tempo)/lines.length;
  let time = gap/2;
  const cues = lines.map((text,part)=>{
    const startMs = Math.round(time*1000);
    time += lengths[part]/tempo;
    const endMs = Math.round((time+Math.min(.4,gap/2))*1000);
    time += gap;
    return {text,startMs,endMs,timestampMs:null,confidence:null};
  });
  const filters = cues.map(({startMs},part)=>`[${part}:a]atempo=${tempo},aresample=48000,afade=in:d=0.01,adelay=${startMs}:all=1[voice${part}]`);
  filters.push(cues.map((_,part)=>`[voice${part}]`).join('')+`amix=inputs=${lines.length}:normalize=0,loudnorm=I=-16:TP=-2:LRA=8,apad,atrim=duration=30`);
  execFileSync('ffmpeg',['-v','error','-y',...inputs,'-filter_complex',filters.join(';'),'-ar','48000','-ac','2',`${dir}/${index}.wav`]);
  timeline.push(cues);
  console.log(index,lengths,tempo.toFixed(2),gap.toFixed(2));
}
writeFileSync('src/remotion/npca-cues.json',JSON.stringify(timeline,null,2));