'use client'
import { useRef } from 'react'

// Full screen is requested on the wrapper, not the video, so the AI label stays visible.
export default function PipelineVideo({ src, poster, label }: { src: string; poster?: string; label?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())
  return (
    <div ref={box} style={{ position: 'relative', background: '#000', display: 'flex', alignItems: 'center', margin: '22px 0' }}>
      <video controls playsInline preload="metadata" src={src} poster={poster} controlsList="nofullscreen" style={{ width: '100%', maxHeight: '100vh' }} />
      {label && <span style={{ position: 'absolute', top: 8, left: 8, padding: '4px 8px', background: 'rgba(0,0,0,.75)', color: '#fff', fontSize: 14 }}>{label}</span>}
      <button type="button" onClick={toggle} style={{ position: 'absolute', top: 8, right: 8, padding: '4px 8px', background: 'rgba(0,0,0,.75)', color: '#fff', border: 0, cursor: 'pointer' }}>Full screen</button>
    </div>
  )
}
