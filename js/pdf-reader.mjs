import {getDocument,GlobalWorkerOptions} from '../vendor/pdfjs/pdf.min.mjs';
const base=new URL('../vendor/pdfjs/',import.meta.url);
GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',base).href;
export async function openPDF(file){
 return getDocument({data:await file.arrayBuffer(),isEvalSupported:false,wasmUrl:new URL('wasm/',base).href,cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,iccUrl:new URL('iccs/',base).href}).promise;
}
export async function renderPage(pdf,n){
 const page=await pdf.getPage(n),raw=page.getViewport({scale:1}),viewport=page.getViewport({scale:1782/Math.max(raw.width,raw.height)});
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
 await page.render({canvas,viewport}).promise;page.cleanup();return canvas;
}
