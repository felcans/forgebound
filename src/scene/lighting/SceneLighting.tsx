export function SceneLighting() {
  return (
    <>
      <ambientLight intensity={0.62} />
      <hemisphereLight args={['#bac9df', '#131725', 0.44]} />
      <directionalLight
        position={[3.5, 7, 4]}
        color="#e8ddc0"
        intensity={1.85}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[-4, 1.2, 0.5]} color="#81779d" intensity={5} distance={11} />
      <pointLight position={[4, 0.4, -2]} color="#bd8055" intensity={4} distance={9} />
    </>
  )
}
