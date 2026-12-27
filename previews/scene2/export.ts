import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {resolveRemotionBrowserExecutable} from '../../server/remotionBrowser';
import {generateCaptionsFromScript} from '../../src/utils/captions';
import type {TrainingProject} from '../../src/types/training';
import {createEmptyProject} from '../../src/utils/planGenerator';
import {shots} from './Storybook';

async function main() {
  const project: TrainingProject = JSON.parse(fs.readFileSync('projects/proj-1796292923795.json','utf8')).project;
  const data = JSON.parse(fs.readFileSync('output/pilot-audience/preview-data.json','utf8'));
  if (data.scenes.length !== 3 || data.scenes[2].id !== project.scenes[3].id) throw Error('Pilot and saved chapter do not match');
  const rest = project.scenes.slice(4);
  const extended = new Set([...rest].sort((first, second) => second.script.length/second.durationSeconds-first.script.length/first.durationSeconds).slice(0,10).map(scene=>scene.id));
  data.scenes.push(...rest.map((scene, index) => {
    const durationSeconds = scene.durationSeconds + Number(extended.has(scene.id));
    return {...scene, index:index+3, durationSeconds, captions: extended.has(scene.id) ? generateCaptionsFromScript(scene.script,durationSeconds) : scene.captions};
  }));
  const frames = data.scenes.reduce((sum:number, scene:{durationSeconds:number})=>sum+Math.round(scene.durationSeconds*30),0);
  if(frames!==9000 || data.scenes.length!==33) throw Error(`Unexpected timeline: ${frames}`);
  if(process.argv.includes('--save-demo')) {
    const scenes=data.scenes.map((scene:TrainingProject['scenes'][number])=>{
      const wirelessShot=shots[scene.title as keyof typeof shots];
      if(!wirelessShot)throw Error(`Missing shot: ${scene.title}`);
      return {...scene,wirelessShot};
    });
    const demo={...createEmptyProject(project.domain),title:'無線小偵探（33 幕插畫版）',topic:project.topic,videoTheme:data.videoTheme,scene3dMode:data.scene3dMode,language:data.language,ttsDeferred:true,targetDurationSeconds:300,scenes};
    const response=await fetch('http://localhost:3001/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project:demo})});
    if(!response.ok)throw Error(`Save failed: ${response.status}`);
    console.log(demo.id,scenes.length,frames);return;
  }
  const serveUrl = await bundle({entryPoint:path.resolve('previews/scene2/full.tsx'),webpackOverride:config=>({...config, resolve:{...config.resolve,alias:{...config.resolve?.alias,'@':path.resolve('src')}}})});
  const browserExecutable = resolveRemotionBrowserExecutable({override:process.env.REMOTION_BROWSER_EXECUTABLE});
  const inputProps = {data};
  const composition = await selectComposition({serveUrl,browserExecutable,inputProps,id:'WirelessDetective'});
  const proof=process.argv.includes('--proof');
  const outputLocation=path.resolve('output/pilot-audience',proof?'storybook-hook-proof.mp4':'wireless-detective-storybook.mp4');
  await renderMedia({serveUrl,composition,inputProps,browserExecutable,outputLocation,codec:'h264',muted:true,concurrency:4,...(proof?{frameRange:[385,405] as [number,number]}:{}),onProgress:({renderedFrames})=>{if(renderedFrames && renderedFrames%900===0) console.log('Rendered', renderedFrames);}});
  console.log(outputLocation, frames, data.scenes.at(-1).title);
}
main().catch(error=>{console.error(error);process.exitCode=1;});