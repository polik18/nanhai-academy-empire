export function minimapRectForViewport(width:number,height:number){
  if(width>600&&height>520)return{x:22,y:height-405,w:224,h:146}
  const landscape=height<=520,w=Math.min(156,width*(width>height?.28:.36)),h=w*146/224
  const bottom=landscape?168:259,x=Math.max(10,Math.min(22,width*.04))
  return{x,y:Math.max(78,height-bottom-h),w,h}
}
