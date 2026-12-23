import React, { Component, Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { ThreeCanvas } from '@remotion/three';
import { Box3, Vector3 } from 'three';
import {useCurrentFrame,useVideoConfig, staticFile} from 'remotion';
import {getCharacterStudioObjectPaths,getIllustratedObjectCatalogEntry,type IllustratedBoard} from '../../utils/illustratedBoard';
import {Person} from './EverydayTableau';

class ModelErrorBoundary extends Component<{children: React.ReactNode; fallback: React.ReactNode}, {failed: boolean}> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const SketchfabModel = ({url,targetSize,position,rotation=[0,0,0]}:{url:string;targetSize:number;position:[number,number,number];rotation?:[number,number,number]}) => {
  const gltf = useGLTF(url);
  const normalized = useMemo(() => {
    const model = gltf.scene.clone(true);
    const bounds = new Box3().setFromObject(model);
    const dimensions = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const scale = targetSize / Math.max(dimensions.x, dimensions.y, dimensions.z, 0.0001);
    return { model, scale, position: center.multiplyScalar(-scale).toArray() as [number,number,number] };
  }, [gltf.scene, targetSize]);
  return <group position={position} rotation={rotation}><primitive object={normalized.model} scale={normalized.scale} position={normalized.position}/></group>;
};

const SketchfabUpgradeStage = ({board,progress,assetBaseUrl}:{board:IllustratedBoard;progress:number;assetBaseUrl:string}) => {
  const movement=Math.min(1,Math.max(0,(progress-.12)/.65));
  const models=board.props.filter((prop)=>Boolean(prop.studioAsset?.modelUrl));
  if (!models.length) return null;
  return <ThreeCanvas
    width={board.graphic?740:1200}
    height={board.graphic?425:580}
    camera={{position:[0,2.2,7.2],fov:38}}
    style={{position:'absolute',left:0,top:board.graphic?95:0,width:board.graphic?740:1200,height:board.graphic?425:580}}
  >
    <ambientLight intensity={0.75}/>
    <directionalLight position={[-4,7,6]} intensity={2.2} color="#DDEEFF"/>
    <pointLight position={[4,2,3]} intensity={2.4} color="#22D3EE" distance={12}/>
    <mesh position={[0,-1.05,0]} rotation-x={-Math.PI/2}>
      <circleGeometry args={[7,64]}/>
      <meshStandardMaterial color="#9A8468" roughness={0.78} metalness={0.08} transparent opacity={0.18}/>
    </mesh>
    {models.map((prop,index)=>{
      const modelUrl=prop.studioAsset?.modelUrl;
      if(!modelUrl)return null;
      const value=prop.from[0]+(prop.to[0]-prop.from[0])*movement;
      const x=(value-5)*0.62;
      const y=-0.2+(1-Math.min(1,Math.max(0,(prop.from[1]+(prop.to[1]-prop.from[1])*movement)/10))*0.55);
      const resolved=modelUrl.startsWith('http')
        ? modelUrl
        : assetBaseUrl.startsWith('http')
          ? `${assetBaseUrl}${modelUrl}`
          : staticFile(modelUrl.replace(/^\//, ''));
      return <ModelErrorBoundary key={`${prop.label}-${index}`} fallback={null}><Suspense fallback={null}><SketchfabModel url={resolved} targetSize={prop.kind==='adult'?2.1:1.35} position={[x,y,0]} rotation={[0,0.18-Math.min(index*.12,.28),0]} /></Suspense></ModelErrorBoundary>;
    })}
  </ThreeCanvas>;
};

export function IllustratedPage({board,title,duration,assetBaseUrl='',modelUpgrade=false}:{board:IllustratedBoard;title:string;duration:number;assetBaseUrl?:string;modelUpgrade?:boolean}) {
  const {fps}=useVideoConfig(),frame=useCurrentFrame();
  return <IllustratedFrame board={board} title={title} progress={frame/(fps*duration)} assetBaseUrl={assetBaseUrl} modelUpgrade={modelUpgrade}/>;
}

export function IllustratedFrame({board,title,progress,assetBaseUrl='',modelUpgrade=false}:{board:IllustratedBoard;title:string;progress:number;assetBaseUrl?:string;modelUpgrade?:boolean}) {
  const phase=Math.min(1,Math.max(0,(progress-.12)/.65));
  const movement=phase*phase*(3-2*phase);
  const info=board.graphic;
  return <div style={{position:'relative',width:'100%',height:'100%',overflow:'hidden'}}>
  <svg viewBox="0 0 1200 580" width="100%" height="100%" style={{background:board.background,fontFamily:'Microsoft JhengHei, sans-serif'}} aria-label={board.setting}>
    <svg x="0" y={info?95:0} width={info?740:1200} height={info?425:580} viewBox={info?'0 95 1200 428':'0 0 1200 580'} preserveAspectRatio="xMidYMid meet">
    <path d="M0 400h1200v180H0Z" fill="#8e7358" opacity=".17"/><path d="M0 400h1200" stroke="#805e43" opacity=".3" strokeWidth="3"/>
    {board.scenery?.map((shape,index)=><path key={index} d={shape.d} fill={shape.fill}/>)}
    {board.props.map((prop,index)=>{
      const x=(prop.from[0]+(prop.to[0]-prop.from[0])*movement)*12;
      const y=110+(prop.from[1]+(prop.to[1]-prop.from[1])*movement)*4;
      const paths=prop.studioAsset?getCharacterStudioObjectPaths(prop.studioAsset):prop.paths;
      const catalogEntry=getIllustratedObjectCatalogEntry(prop.objectId);
      const segmentTotal=catalogEntry?.segments?.reduce((sum,segment)=>sum+segment.weight,0)||1;
      const sourceImageUrl=prop.studioAsset?.imageUrl;
      const hasFinalModel=modelUpgrade&&Boolean(prop.studioAsset?.modelUrl);
      const imageUrl=!hasFinalModel&&sourceImageUrl?(sourceImageUrl.startsWith('http')?sourceImageUrl:`${assetBaseUrl}${sourceImageUrl}`):undefined;
      return hasFinalModel?<g key={index}/>:<g key={index} aria-label={prop.label} transform={`translate(${x} ${y})`}>
        {imageUrl?<image href={imageUrl} x={prop.kind==='object'?-68:-62} y={prop.kind==='object'?-48:-118} width={prop.kind==='object'?136:124} height={prop.kind==='object'?96:236} preserveAspectRatio="xMidYMid meet"/>:prop.kind!=='object'?<Person x={0} y={prop.kind==='adult'?-57:-40} size={prop.kind==='adult'?.72:.58} long={prop.studioAsset?.pose==='presenting'||prop.kind==='adult'} shirt={prop.studioAsset?.shirt||prop.color} hair={prop.studioAsset?.hair} skin={prop.studioAsset?.skin}/>:catalogEntry?.renderAs==='ble-advertising-frame'?<g>
          <rect x="-86" y="-31" width="172" height="62" rx="8" fill="#F8FAFC" stroke="#273B4A" strokeWidth="3"/>
          {catalogEntry.segments?.map((segment,segmentIndex)=>{
            const width=164*segment.weight/segmentTotal;
            const left=-82+catalogEntry.segments!.slice(0,segmentIndex).reduce((sum,item)=>sum+164*item.weight/segmentTotal,0);
            return <g key={segment.label}>
              <rect x={left} y="-23" width={width} height="46" fill={segment.fill}/>
              <text x={left+width/2} y="3" textAnchor="middle" fontSize="6" fontWeight="700" fill="#172B3A">{segment.label}</text>
            </g>;
          })}
          <text x="0" y="42" textAnchor="middle" fontSize="7" fontWeight="700" fill="#304858">BLE ADVERTISING PDU</text>
        </g>:paths.map((shape,i)=><path key={i} d={shape.d} fill={shape.fill} stroke="#323d3e" strokeWidth="1.6" strokeLinejoin="round"/>)}
      </g>;
    })}
    </svg>
    {info&&<g><rect x="740" y="95" width="460" height="428" fill="#f4f4e9"/>{info.kind==='counter'?<g textAnchor="middle" fill="#254445"><text x="970" y="224" fontSize="29">{info.label}</text><text x="970" y="333" fontSize="80" fontWeight="700">{Math.round(info.from+(info.to-info.from)*movement)}</text><text x="970" y="386" fontSize="30">{info.unit}</text></g>:info.items.map((item,index)=><g key={index} opacity={progress>=index*.65/info.items.length?1:0}><text x="775" y={177+index*84} fill="#45726b" fontSize="28">{index+1}.</text><text x="824" y={177+index*84} fill="#254445" fontWeight="700" fontSize="24">{item}</text></g>)}</g>}
    <rect x="0" width="1200" height="95" fill="#fcf7ed"/><text x="52" y="61" fill="#254445" fontSize="39" fontWeight="700">{title}</text><text x="1150" y="56" textAnchor="end" fontSize="22" fill="#466363">{board.setting}</text>
    <rect x="0" y="523" width="1200" height="57" fill="#f9f4e9"/><text x="600" y="559" textAnchor="middle" fill="#2a5353" fontSize="26">{movement<.5?board.before:board.after}</text>
  </svg>
  {modelUpgrade&&<SketchfabUpgradeStage board={board} progress={progress} assetBaseUrl={assetBaseUrl}/>}</div>;
}