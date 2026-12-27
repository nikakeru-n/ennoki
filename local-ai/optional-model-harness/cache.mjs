import {ASSETS,REVISION,BYTES} from './manifest.mjs';
import {CONTENT_CACHE,contentReady,populateContent,estimateMissing,contentManifestKey} from './content-cache.mjs';
export const CACHE_NAME=CONTENT_CACHE;
export const MARKER=contentManifestKey(REVISION);
export const isVerifiedCache=()=>contentReady(ASSETS,REVISION);
export const missingModelBytes=()=>estimateMissing(ASSETS,REVISION);
export function populateVerifiedCache({consent,signal,onProgress=()=>{}}={}){
 return populateContent(ASSETS,REVISION,{consent,signal,onProgress:({downloadedBytes,reusedBytes})=>onProgress(downloadedBytes+reusedBytes,BYTES)});
}
