export type ArtImageResult={url:string;loaded:boolean}

type DecodableImage=Pick<HTMLImageElement,'src'|'currentSrc'|'complete'|'naturalWidth'|'onload'|'onerror'|'decode'|'removeAttribute'>
type ArtProgress=(completed:number,total:number,url:string,loaded:boolean)=>void

/** Resolve only after decode; a failed request never counts as a loaded image. */
export function preloadImageUrls(
  urls:readonly string[],
  createImage:(url:string)=>DecodableImage=()=>new Image() as DecodableImage,
  onProgress:ArtProgress=()=>{},
):Promise<ArtImageResult[]>{
  let completed=0
  return Promise.all(urls.map(url=>new Promise<ArtImageResult>(resolve=>{
    const image=createImage(url)
    let settled=false
    const finish=(loaded:boolean)=>{
      if(settled)return
      settled=true
      completed++
      onProgress(completed,urls.length,url,loaded)
      resolve({url,loaded})
    }
    const decode=()=>{void image.decode().then(()=>finish(true),()=>finish(false))}
    const previousLoad=image.onload,previousError=image.onerror
    image.onload=event=>{previousLoad?.call(image as HTMLImageElement,event);decode()}
    image.onerror=event=>{previousError?.call(image as HTMLImageElement,event);finish(false)}
    if(image.src===url||image.currentSrc===url){if(image.complete===true){if((image.naturalWidth??1)>0)decode();else{image.removeAttribute('src');image.src=url}}}else image.src=url
  })))
}
