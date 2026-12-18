export type ArtImageResult={url:string;loaded:boolean}

type DecodableImage={src:string;onload:(()=>void)|null;onerror:(()=>void)|null;decode:()=>Promise<void>}
type ArtProgress=(completed:number,total:number)=>void

/** Resolve only after decode; a failed request never counts as a loaded image. */
export function preloadImageUrls(
  urls:readonly string[],
  createImage:()=>DecodableImage=()=>new Image() as DecodableImage,
  onProgress:ArtProgress=()=>{},
):Promise<ArtImageResult[]>{
  let completed=0
  return Promise.all(urls.map(url=>new Promise<ArtImageResult>(resolve=>{
    const image=createImage()
    let settled=false
    const finish=(loaded:boolean)=>{
      if(settled)return
      settled=true
      completed++
      onProgress(completed,urls.length)
      resolve({url,loaded})
    }
    image.onload=()=>{void image.decode().then(()=>finish(true),()=>finish(false))}
    image.onerror=()=>finish(false)
    image.src=url
  })))
}
