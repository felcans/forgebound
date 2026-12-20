import { MainEnvironment } from './MainEnvironment'

export function ForgeEnvironment() {
  return (
    <group>
      <MainEnvironment />
      <group position={[-3.2, -0.8, 0.2]}>
        <mesh position={[0, -0.42, 0]} receiveShadow>
          <cylinderGeometry args={[1.05, 1.22, 0.42, 8]} />
          <meshStandardMaterial color="#292a35" metalness={0.52} roughness={0.48} />
        </mesh>
        <mesh position={[0, -0.17, 0]}>
          <torusGeometry args={[0.92, 0.035, 8, 64]} />
          <meshStandardMaterial color="#d7c08a" metalness={0.78} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.46, 0]}>
          <octahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial
            color="#8f91a9"
            emissive="#82749d"
            emissiveIntensity={0.14}
            metalness={0.55}
            roughness={0.26}
          />
        </mesh>
        <mesh position={[0, 0.46, 0]}>
          <torusGeometry args={[0.75, 0.012, 8, 64]} />
          <meshStandardMaterial color="#c8b783" metalness={0.75} roughness={0.35} />
        </mesh>
      </group>
    </group>
  )
}
