import fs from 'node:fs/promises';
import path from 'node:path';
import {MsEdgeTTS, OUTPUT_FORMAT} from 'msedge-tts';

const outputDir = path.resolve('public/wifi8-demo');
await fs.mkdir(outputDir, {recursive: true});

const beats = [
['wifi8-01','Welcome. In this demo, we explain Wi-Fi 8 Non-Primary Channel Access, a mechanism that lets a Wi-Fi 8 device use an additional idle channel instead of waiting only for the primary channel.'],
['wifi8-02','Wi-Fi networks traditionally coordinate medium access through a primary channel. If that channel is busy, even a perfectly idle secondary channel may remain unused, creating avoidable waiting time.'],
['wifi8-07','With Non-Primary Channel Access, an eligible station can transmit on a designated non-primary channel when it has sensed that channel as idle. The primary channel remains the coordination anchor.'],
['wifi8-08','The access point identifies an available non-primary channel, grants permission to the station, and the station performs the required clear-channel assessment before its transmission begins.'],
['wifi8-09','This is not uncontrolled bandwidth. Each eligible channel is sensed locally, and transmission is allowed only when the station validates that the channel is idle under the applicable rules.'],
['wifi8-10','In this live setup, we compare normal primary-channel waiting with NPCA operation. The goal is to observe whether an idle secondary channel can carry useful traffic without disrupting existing clients.'],
['wifi8-11','We track throughput, latency, channel utilization, and retry activity. The important result is not only a higher peak rate. It is lower waiting time and more efficient use of the available spectrum.'],
['wifi8-12','NPCA introduces new coordination requirements. Devices must respect legacy traffic, the transmit-power and bandwidth rules, and the access point’s grant timing. Protection and fairness remain essential.'],
['wifi8-13','The strongest use cases are environments with mixed traffic and uneven channel occupancy, such as dense offices, event venues, or high-density client areas. Capacity gains depend on local spectrum conditions.'],
['wifi8-14','Wi-Fi 8 Non-Primary Channel Access converts idle spectral resources into additional transmission opportunities. The result is smarter medium access: listen, verify, get granted, and transmit only when the channel is ready.'],
];

for (const [id, text] of beats) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata('en-US-AriaNeural', OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, {sentenceBoundaryEnabled:true});
  const {audioStream} = tts.toStream(text, {rate:'+8%'});
  const chunks=[];
  for await (const chunk of audioStream) chunks.push(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk));
  await fs.writeFile(path.join(outputDir, `${id}.mp3`), Buffer.concat(chunks));
  console.log(`Synthesized ${id}`);
}
