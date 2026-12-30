'use client'
import { useRef, useState } from 'react'

// Full screen is requested on the wrapper, not the video, so the AI label stays visible.
export default function PipelineVideo({ src, poster, label }: { src: string; poster?: string; label?: string }) {
  const box = useRef<HTMLDivElement>(null)
  // iPhone Safari cannot put a <div> in full screen, so there the wrapper is stretched over the page instead.
  const [filled, setFilled] = useState(false)
  const toggle = () => {
    if (filled) return setFilled(false)
    if (document.fullscreenElement) return document.exitFullscreen()
    if (box.current?.requestFullscreen) return box.current.requestFullscreen()
    setFilled(true)
  }
  return (
    <div ref={box} style={{ background: '#000', display: 'flex', alignItems: 'center', ...(filled ? { position: 'fixed', inset: 0, zIndex: 2147483647, margin: 0 } : { position: 'relative', margin: '22px 0' }) }}>
      <video controls playsInline preload="metadata" src={src} poster={poster} controlsList="nofullscreen" style={{ width: '100%', maxHeight: '100vh' }} />
      {label && <span style={{ position: 'absolute', top: 8, left: 8, padding: '4px 8px', background: 'rgba(0,0,0,.75)', color: '#fff', fontSize: 14 }}>{label}</span>}
      <button type="button" onClick={toggle} style={{ position: 'absolute', top: 8, right: 8, padding: '4px 8px', background: 'rgba(0,0,0,.75)', color: '#fff', border: 0, cursor: 'pointer' }}>{filled ? 'Exit full screen' : 'Full screen'}</button>
    </div>
  )
}
