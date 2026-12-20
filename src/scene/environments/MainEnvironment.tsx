import { useEffect, useMemo } from 'react'
import { BufferGeometry, Float32BufferAttribute } from 'three'

export function MainEnvironment() {
  const stars = useMemo(() => {
    const positions = new Float32Array(90 * 3)
    for (let index = 0; index < 90; index += 1) {
      positions[index * 3] = Math.sin(index * 127.1) * 9
      positions[index * 3 + 1] = Math.cos(index * 311.7) * 4.5 + 2.2
      positions[index * 3 + 2] = -5 - (index % 9) * 0.9
    }

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    return geometry
  }, [])

  useEffect(() => () => stars.dispose(), [stars])

  return (
    <group>
      <points geometry={stars}>
        <pointsMaterial
          color="#c7d4e7"
          size={0.035}
          sizeAttenuation
          transparent
          opacity={0.48}
          depthWrite={false}
        />
      </points>

      <mesh position={[0, -1.55, 0]} receiveShadow>
        <boxGeometry args={[16, 0.28, 10]} />
        <meshStandardMaterial color="#151e2f" roughness={0.72} metalness={0.32} />
      </mesh>
      <mesh position={[0, -1.405, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[15.7, 9.7]} />
        <meshStandardMaterial color="#10192a" roughness={0.68} metalness={0.28} />
      </mesh>

      <mesh position={[0, -1.396, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.65, 2.67, 96]} />
        <meshBasicMaterial color="#d7c08a" transparent opacity={0.32} />
      </mesh>
      <mesh position={[0, -1.394, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.1, 3.115, 96]} />
        <meshBasicMaterial color="#9eacc1" transparent opacity={0.18} />
      </mesh>
      <mesh position={[0, -1.392, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.8, 3.81, 96]} />
        <meshBasicMaterial color="#d7c08a" transparent opacity={0.14} />
      </mesh>

      <mesh position={[0, 0.35, -5.2]}>
        <torusGeometry args={[1.72, 0.024, 8, 96]} />
        <meshStandardMaterial color="#b9a875" metalness={0.8} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.35, -5.18]}>
        <torusGeometry args={[1.48, 0.012, 8, 96]} />
        <meshStandardMaterial color="#9eacc1" metalness={0.72} roughness={0.42} />
      </mesh>

      {[-3.4, 3.4].map((x) => (
        <group key={x} position={[x, -0.2, -4.8]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.17, 0.23, 2.4, 10]} />
            <meshStandardMaterial color="#414556" roughness={0.62} metalness={0.22} />
          </mesh>
          <mesh position={[0, 1.22, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.11, 10]} />
            <meshStandardMaterial color="#b9a875" roughness={0.38} metalness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
