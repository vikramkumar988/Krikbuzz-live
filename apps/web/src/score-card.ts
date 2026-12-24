import { type Ball, factualLine } from './live'

export type Card={ball:Ball; result?:string}
export function cardText({ball:b,result}:Card){
  return [
    'KrikBuzz Live · Simulated T5 · Match '+b.cycleId,
    b.battingTeam+' '+b.scoreAfter.runs+'/'+b.scoreAfter.wickets+' in '+b.scoreAfter.overs+' overs vs '+b.bowlingTeam,
    'Innings '+b.innings+' · Delivery #'+b.seq+' · '+factualLine(b),
    result
  ].filter(Boolean).join('\n')
}

export function replayNumber(search:string){
  const value=new URLSearchParams(search).get('ball')
  if(!value||!/^\d+$/.test(value))return
  const number=Number(value)
  if(Number.isSafeInteger(number)&&number>0)return number
}

// Render a fixed delivery directly to the export surface. No page capture,
// remote images, profile details or moving live state enter the artwork.
export function paintCard(canvas:HTMLCanvasElement,{ball:b,result}:Card){
  canvas.width=1200
  canvas.height=675
  const ctx=canvas.getContext('2d')
  if(!ctx)throw Error('Canvas unavailable')
  const paper='#0b1e36',lime='#c6f65a',pale='#c6d9ef'
  function write(value:string,x:number,y:number,size:number,color:string,width=1060,weight=700){
    ctx!.font=weight+' '+size+'px "Segoe UI", Arial, sans-serif'
    ctx!.fillStyle=color
    ctx!.fillText(value,x,y,width)
  }
  const sky=ctx.createLinearGradient(0,0,1150,605)
  sky.addColorStop(0,paper);sky.addColorStop(.63,'#103252');sky.addColorStop(1,'#075b60')
  ctx.fillStyle=sky;ctx.fillRect(0,0,1200,675)
  // Cricket field markings, with the ball following the seam across the outfield.
  ctx.save()
  ctx.translate(1038,300);ctx.rotate(-.48)
  for(const radius of [156,219,295]){
    ctx.lineWidth=3;ctx.strokeStyle='#99f3d943'
    ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke()
  }
  for(let n=0;n<9;n++){
    ctx.fillStyle='#93fff04d';ctx.fillRect(-246+n*17,-3,7,6)
  }
  ctx.shadowBlur=42;ctx.shadowColor='#060f2a88';ctx.shadowOffsetY=17
  ctx.beginPath();ctx.arc(0,0,98,0,Math.PI*2)
  const leather=ctx.createRadialGradient(-28,-48,4,-12,0,112)
  leather.addColorStop(0,'#ff8778');leather.addColorStop(.48,'#f0404e');leather.addColorStop(1,'#971535')
  ctx.fillStyle=leather;ctx.fill()
  ctx.shadowColor='transparent';ctx.clip()
  for(const shift of [-11,0,11]){
    ctx.strokeStyle='#ffe7d4';ctx.lineWidth=shift?3:5
    ctx.setLineDash(shift?[6,5]:[])
    ctx.beginPath();ctx.moveTo(-107,-52+shift);ctx.quadraticCurveTo(-15,72+shift,110,21+shift);ctx.stroke()
  }
  ctx.restore()
  ctx.fillStyle=lime;ctx.fillRect(64,54,10,38)
  write('KrikBuzz Live',91,88,39,'white')
  write('SIMULATED T5   /   MATCH '+b.cycleId,750,83,26,pale,382)
  write(b.battingTeam+'  vs  '+b.bowlingTeam,62,200,51,lime,700)
  write(b.scoreAfter.runs+'/'+b.scoreAfter.wickets,51,376,182,'#ffffff',487,800)
  write(b.scoreAfter.overs+' ov',574,368,54,'white',223)
  write(result||factualLine(b),66,475,50,'white',1050)
  ctx.fillStyle=lime;ctx.fillRect(0,543,1200,132)
  write('INN '+b.innings+'   /   #'+b.seq,64,623,35,paper,376)
  write(result?factualLine(b):b.bowler+' to '+b.striker,469,623,36,paper,680)
}
