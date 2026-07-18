// components/Snipes3D.js
import React, { Suspense, useRef, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'

function Model({ url }) {
  const group = useRef()
  
  console.log('🔥 Model component rendering with URL:', url);
  
  const { scene, animations } = useGLTF(url);
  const api = useAnimations(animations, group);
  
  console.log('✅ GLTF data loaded:', { 
    hasScene: !!scene, 
    animationCount: animations?.length || 0,
    sceneChildren: scene?.children?.length || 0 
  });

  useEffect(() => {
    console.log('🎬 Loading 3D model from:', url);
    console.log('🎬 Scene loaded:', !!scene);
    console.log('🎬 Animations found:', animations?.length || 0);
    
    if (!api) return
    // play all animations by name if present
    const wave = api.actions['Wave'] || api.actions['wave'] || api.actions['ArmWave']
    const blink = api.actions['Blink'] || api.actions['blink']
    if (wave) {
      wave.play()
      wave.setLoop(THREE.LoopRepeat, Infinity)
      console.log('🎬 Playing wave animation');
    }
    if (blink) {
      blink.play()
      // make blink loop less frequently: use timeScale and keyframe spacing already set
      blink.setLoop(THREE.LoopRepeat, Infinity)
      console.log('🎬 Playing blink animation');
    }
  }, [api, scene, animations, url])

  // subtle bobbing
  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.3) * 0.08
      group.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.02
    }
  })

  return <primitive ref={group} object={scene} dispose={null} />
}

export default function Snipes3D({ url = '/assets/snipes.glb', height = 500 }) {
  console.log('🎮 Snipes3D component rendered with URL:', url);
  
  return (
    <div style={{ width: '100%', height }}>
      <Canvas 
        camera={{ position: [0, 2.3, 5], fov: 35 }}
        onCreated={(state) => console.log('🎮 Canvas created:', state)}
        onError={(error) => console.error('🚨 Canvas error:', error)}
      >
        <ambientLight intensity={0.9} />
        <directionalLight intensity={1.2} position={[5, 5, 5]} />
        <Suspense fallback={null}>
          <Model url={url} />
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.4} />
      </Canvas>
    </div>
  )
}
