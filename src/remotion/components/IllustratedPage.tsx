import {useCurrentFrame,useVideoConfig} from 'remotion';
import type {IllustratedBoard} from '../../utils/illustratedBoard';
import {Person} from './EverydayTableau';

export function IllustratedPage({board,title,duration}:{board:IllustratedBoard;title:string;duration:number}) {
  const {fps}=useVideoConfig(),frame=useCurrentFrame();
  return <IllustratedFrame board={board} title={title} progress={frame/(fps*duration)}/>;
}

export function IllustratedFrame({board,title,progress}:{board:IllustratedBoard;title:string;progress:number}) {
  const phase=Math.min(1,Math.max(0,(progress-.12)/.65));
  const movement=phase*phase*(3-2*phase);
  const info=board.graphic;
  return <svg viewBox="0 0 1200 580" width="100%" height="100%" style={{background:board.background,fontFamily:'Microsoft JhengHei, sans-serif'}} aria-label={board.setting}>
    <svg x="0" y={info?95:0} width={info?740:1200} height={info?425:580} viewBox={info?'0 95 1200 428':'0 0 1200 580'} preserveAspectRatio="xMidYMid meet">
    <path d="M0 400h1200v180H0Z" fill="#8e7358" opacity=".17"/><path d="M0 400h1200" stroke="#805e43" opacity=".3" strokeWidth="3"/>
    {board.scenery?.map((shape,index)=><path key={index} d={shape.d} fill={shape.fill}/>)}
    {board.props.map((prop,index)=>{const x=(prop.from[0]+(prop.to[0]-prop.from[0])*movement)*12,y=110+(prop.from[1]+(prop.to[1]-prop.from[1])*movement)*4;return <g key={index} aria-label={prop.label} transform={`translate(${x} ${y})`}>{prop.kind==='object'?[prop.paths,...(prop.endPaths?[prop.endPaths]:[])].map((paths,layer)=><g key={layer} opacity={!prop.endPaths?1:layer?movement:1-movement}>{paths.map((shape,i)=><path key={i} d={shape.d} fill={shape.fill} stroke="#323d3e" strokeWidth="1.6" strokeLinejoin="round"/>)}</g>):<Person x={0} y={prop.kind==='adult'?-57:-40} size={prop.kind==='adult'?.72:.58} long={prop.kind==='adult'} shirt={prop.color}/>}</g>})}
    </svg>
    {info&&<g><rect x="740" y="95" width="460" height="428" fill="#f4f4e9"/>{info.kind==='counter'?<g textAnchor="middle" fill="#254445"><text x="970" y="224" fontSize="29">{info.label}</text><text x="970" y="333" fontSize="80" fontWeight="700">{Math.round(info.from+(info.to-info.from)*movement)}</text><text x="970" y="386" fontSize="30">{info.unit}</text></g>:info.items.map((item,index)=><g key={index} opacity={progress>=index*.65/info.items.length?1:0}><text x="775" y={177+index*84} fill="#45726b" fontSize="28">{index+1}.</text><text x="824" y={177+index*84} fill="#254445" fontWeight="700" fontSize="24">{item}</text></g>)}</g>}
    <rect x="0" width="1200" height="95" fill="#fcf7ed"/><text x="52" y="61" fill="#254445" fontSize="39" fontWeight="700">{title}</text><text x="1150" y="56" textAnchor="end" fontSize="22" fill="#466363">{board.setting}</text>
    <rect x="0" y="523" width="1200" height="57" fill="#f9f4e9"/><text x="600" y="559" textAnchor="middle" fill="#2a5353" fontSize="26">{movement<.5?board.before:board.after}</text>
  </svg>;
}