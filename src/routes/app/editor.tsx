import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch'
import { Crop, Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { toast } from 'sonner'

export const Route = createFileRoute('/app/editor')({ component: Editor })
function Editor() {
  const [ratio, setRatio] = useState('Original')
  return <div className="page-stack"><div className="studio-heading"><div><div className="eyebrow">REFINE / IMAGE EDITOR</div><h1>Polish the <em>frame.</em></h1><p>Review composition and prepare an image for its next destination.</p></div><button className="button button-dark" onClick={() => toast.info('Export pipeline is not connected yet.')}><Download size={15}/> Export image</button></div><div className="editor-shell"><div className="editor-toolbar"><span>AT-2408 / SCULPTED IN MOTION</span><div>{['Original','1:1','4:5','9:16'].map(x=><button className={ratio===x?'editor-tool-active':''} key={x} onClick={()=>setRatio(x)}>{x}</button>)}</div></div><div className="editor-canvas"><TransformWrapper initialScale={1} minScale={0.5} maxScale={4} centerOnInit><div className="editor-controls"><button onClick={()=>toast.info('Use the canvas controls to zoom.')}><Crop size={15}/></button></div><TransformComponent wrapperClass="editor-transform" contentClass="editor-transform-content"><img src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1200&q=90" alt="Fashion editorial preview" style={{aspectRatio:ratio==='1:1'?'1':ratio==='4:5'?'4 / 5':ratio==='9:16'?'9 / 16':'3 / 4'}}/></TransformComponent></TransformWrapper></div><div className="editor-footer"><span>PREVIEW ONLY · ORIGINAL FILE NOT MODIFIED</span><span>{ratio} CROP PREVIEW</span></div></div><div className="planned-banner"><Crop size={18}/><div><strong>Advanced image editing is in development</strong><p>Crop and zoom preview are interactive. Perspective correction, retouching, background editing and non-destructive export require the image-processing service.</p></div><span>ROADMAP</span></div></div>
}
