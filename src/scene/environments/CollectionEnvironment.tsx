import { MainEnvironment } from './MainEnvironment'

export function CollectionEnvironment() {
  return (
    <group>
      <MainEnvironment />
      <mesh position={[0, -1.34, -1.45]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.35, 1.37, 64]} />
        <meshBasicMaterial color="#d7c08a" transparent opacity={0.24} />
      </mesh>
      <mesh position={[0, -1.335, -1.45]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.55, 1.56, 64]} />
        <meshBasicMaterial color="#9eacc1" transparent opacity={0.17} />
      </mesh>
    </group>
  )
}
