import { MainEnvironment } from './MainEnvironment'

export function BattleEnvironment() {
  return (
    <group>
      <MainEnvironment />
      <mesh position={[0, -1.37, -2.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.35, 1.37, 80]} />
        <meshBasicMaterial color="#bd8055" transparent opacity={0.25} />
      </mesh>
      <mesh position={[0, -1.365, -2.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.75, 1.765, 80]} />
        <meshBasicMaterial color="#d7c08a" transparent opacity={0.19} />
      </mesh>
      {[-2.65, 2.65].map((x) => (
        <mesh key={x} position={[x, -0.15, -3.1]} castShadow>
          <cylinderGeometry args={[0.13, 0.19, 2.3, 8]} />
          <meshStandardMaterial color="#454452" metalness={0.34} roughness={0.62} />
        </mesh>
      ))}
    </group>
  )
}
