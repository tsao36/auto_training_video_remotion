
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function Person({x,y,size=1,shirt='#4e897f',hair='#45302b',skin='#c98e69',long=false,reach=false}:{x:number;y:number;size?:number;shirt?:string;hair?:string;skin?:string;long?:boolean;reach?:boolean}) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-36 67Q-47 20-30-13Q-18-51 16-42Q47-37 43 7L48 60Z" fill={hair} opacity={long?1:0}/>
    <path d="M-17 42v22l-30 12q-19 6-24 36l-9 64H75l-10-73q-4-24-30-31L13 63V42Z" fill={shirt}/>
    <path d="M-13 34v29q14 15 31-1l-4-35Z" fill={skin}/><path d="M-16 42q12 14 31 1l-1 9q-20 11-27-1Z" fill="#805341" opacity=".4"/>
    <path d="M-28-12Q-25-37 2-38q35-2 34 39l-2 24q-5 24-23 27-21 2-34-23-9 0-10-12-2-9 6-8Z" fill={skin}/>
    <path d="M-29 12q-14-26 1-47 14-21 41-15 25 0 29 27l-5 18q-12-5-17-23-11 20-40 24l-1 20Z" fill={hair}/>
    <path d="M-10 7q5-3 10-1m14 0q5-3 10 0M6 22l4 2m-11 9q9 6 18-1" fill="none" stroke="#593c34" strokeWidth="2.4" strokeLinecap="round"/><circle cx="-4" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>
    <path d="M-29 74l24 20 24-21M46 109l9 54" fill="none" stroke="#172f38" strokeOpacity=".36" strokeWidth="4"/>
    {reach && <><path d="M-44 91q-15 5-20 30l-7 12-50-3-3 18q50 17 75 4l21-44Z" fill={shirt}/><path d="M-121 132q-15-9-24-7l-6 4-18-1q-7 5 4 11l22 10 21-1Z" fill={skin}/></>}
  </g>;
}

export function everydayTableauKind(objects: ReadonlyArray<{id:string;label?:string}>) {
  const has = (id:string,label:string) => objects.some(obj=>obj.id===id && obj.label===label);
  if(has('note','回家了') && has('family','家人') && has('class','全班')) return 'note';
  if(has('wall','牆') && has('friend','朋友') && has('clap','拍手')) return 'echo';
  if(has('sand','沙坑') && has('footA','腳印') && has('footB','腳印')) return 'sand';
  return null;
}

export function EverydayTableau({kind,progress}:{kind:NonNullable<ReturnType<typeof everydayTableauKind>>;progress:number}) {
  const send=clamp((progress-.22)/.34), ease=send*send*(3-2*send);
  const label={fontSize:31,fill:'#2b3637',fontWeight:700,textAnchor:'middle' as const};
  const desk=<><path d="M45 409h1110l-28 27H65Z" fill="#ab7451"/><path d="M65 436h1062v22H65Z" fill="#805338"/></>;
  return <svg viewBox="0 0 1200 560" role="img" aria-label={{note:'便條交給家人，沒有送到全班',echo:'拍手聲傳到磚牆再反射回來',sand:'沙面上留下鞋底印痕'}[kind]} style={{width:'100%',height:'100%',background:'#f1e7d6',fontFamily:'Microsoft JhengHei, sans-serif'}}>
    <path d="M0 370h1200v190H0Z" fill="#ded0ba"/>
    {kind==='note' && <>
      <path d="M790 55h322v238H790Z" fill="#b9cbc3"/><path d="M802 68h299v210H802Z" fill="#e2ebe4"/>
      <g opacity={1-.58*ease}><Person x={881} y={205} size={.6} shirt="#6b808d"/><Person x={1016} y={202} size={.62} shirt="#a87469" long/><Person x={950} y={222} size={.64} shirt="#82916b"/><path d="M820 310h268v16H820Z" fill="#987657"/><text x="956" y="365" {...label}>全班</text></g>
      <Person x={651} y={190} size={1.28} long reach shirt="#427d78"/><Person x={745} y={280} size={.8} shirt="#af6549"/>{desk}
      <g transform={`translate(${230+ease*240} ${373-ease*17-38*Math.sin(Math.PI*ease)}) rotate(${-9+ease*15})`}><path d="M-78-55h145l13 17v91H-78Z" fill="#836545" opacity=".25" transform="translate(4 7)"/><path d="M-78-55H56l24 24v84H-78Z" fill="#ffda7e"/><path d="M56-55v24h24" fill="#e9af49"/><text y="7" x="-3" textAnchor="middle" fontSize="32" fontWeight="700" fill="#523824">回家了</text><path d="M-48 24h87" stroke="#d5a649" strokeWidth="3"/></g><text x="680" y="511" {...label}>{progress>.58?'只給家人':'家人'}</text>
    </>}
    {kind==='echo' && <><Person x={245} y={241} size={1.05} shirt="#517884"/><g fill="#d5a27c" stroke="#a67459" strokeWidth="3" transform={`translate(${Math.sin(progress*22)*5} 0)`}><path d="M271 369l38-39 9 2-10 21 24-21q12 1 4 12l-27 31-24 9Z"/><path d="M307 376l28-28 9 4-17 28-23 12Z"/></g><Person x={137} y={301} size={.7} shirt="#ac7156" long/>
      <g fill="#ab735a" stroke="#e4cbb6" strokeWidth="5">{Array.from({length:7},(_,row)=>Array.from({length:3},(_,col)=><rect key={`${row}-${col}`} x={873+col*72+(row%2)*18} y={95+row*47} width="72" height="47"/>))}</g>
      {[0,1,2].map(index=>{const travel=(progress*2.1+index*.077)%1;const outgoing=travel<.5;const pos=outgoing?travel*2:(1-travel)*2;return <path key={index} transform={`translate(${350+pos*475} ${outgoing?256:310}) scale(${outgoing?1:-1} 1)`} d="M0-44q38 44 0 88" stroke={outgoing?'#aa582c':'#357b79'} fill="none" strokeWidth="8" strokeLinecap="round"/>})}<text x="245" y="505" {...label}>拍手</text><text x="979" y="505" {...label}>牆面</text></>}
    {kind==='sand' && <><path d="M95 401l166-267h731l125 267-35 45H122Z" fill="#916f4c"/><path d="M119 388l154-239h700l112 239Z" fill="#edc991"/>{Array.from({length:65},(_,index)=><circle key={index} cx={280+(index*97)%685} cy={170+(index*53)%202} r={1.5+index%3} fill="#ceaa73"/>)}{[0,1,2,3].map(index=><g key={index} transform={`translate(${395+index*136} ${309-index*29+index%2*34}) rotate(${42+index%2*17})`} opacity={clamp(progress*7-index*.68)}><path d="M-21-19q-4-39 19-43 31-5 31 30l-4 30q-19 12-46-1Zm4 30q20 8 38 0l-2 18q-17 17-34 2Z" fill="#a77d50" stroke="#c39b69" strokeWidth="4"/><path d="M-13-41l17 8 15-9m-32 19 17 8 14-8" fill="none" stroke="#d7b681" strokeWidth="4"/></g>)}<text x="600" y="513" {...label}>沙地留下了腳印</text></>}
  </svg>;
}