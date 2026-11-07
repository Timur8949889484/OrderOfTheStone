import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { customFogUniforms } from "../../utils/materials";

interface CloudsProps {
  mapSize: number;
  isPaused: boolean;
}

const BLOCK_SIZE = 14;
const GRID_SIZE = 100;
const CLOUD_RANGE = GRID_SIZE * BLOCK_SIZE;
const HALF_RANGE = CLOUD_RANGE / 2; // 700

const CLOUD_HEIGHT = 160;
const SPEED = 1.0;

const CLOUD_VARIATIONS = [
  // Форма 0: квадрат 3х3
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
    [2, 1],
    [0, 2],
    [1, 2],
    [2, 2],
  ],
  // Форма 1
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [1, 1],
    [2, 1],
  ],
  // Форма 2
  [
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
    [4, 1],
    [2, 0],
    [3, 0],
  ],
  // Форма 3
  [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
    [1, 2],
    [2, 2],
  ],
];

function pureRandom(seed: number): number {
  const x = Math.sin(seed) * 43758.5453123;
  return x - Math.floor(x);
}

// ============================================================================
// ГЕНЕРАТОР МОНОЛИТНОЙ ГЕОМЕТРИИ (БЕЗ ВНУТРЕННИХ СТЕНОК И ШВОВ)
// ============================================================================
function createSeamlessCloudGeometry(
  shape: number[][],
  blockSize: number,
  height: number,
): THREE.BufferGeometry {
  const H = height / 2;
  const B = blockSize;
  const HB = B / 2;

  const shapeSet = new Set(shape.map(([x, z]) => `${x},${z}`));

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  let vertCount = 0;

  const addQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    norm: [number, number, number],
  ) => {
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...norm, ...norm, ...norm, ...norm);
    indices.push(
      vertCount,
      vertCount + 1,
      vertCount + 2,
      vertCount,
      vertCount + 2,
      vertCount + 3,
    );
    vertCount += 4;
  };

  for (const [bx, bz] of shape) {
    const cx = bx * B;
    const cz = bz * B;

    const x0 = cx - HB;
    const x1 = cx + HB;
    const z0 = cz - HB;
    const z1 = cz + HB;
    const y0 = -H;
    const y1 = H;

    // ВЕРХ (+Y)
    addQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);

    // НИЗ (-Y)
    addQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);

    // СЕВЕР (-Z)
    if (!shapeSet.has(`${bx},${bz - 1}`)) {
      addQuad(
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
        [0, 0, -1],
      );
    }

    // ЮГ (+Z)
    if (!shapeSet.has(`${bx},${bz + 1}`)) {
      addQuad(
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
        [0, 0, 1],
      );
    }

    // ЗАПАД (-X)
    if (!shapeSet.has(`${bx - 1},${bz}`)) {
      addQuad(
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
        [-1, 0, 0],
      );
    }

    // ВОСТОК (+X)
    if (!shapeSet.has(`${bx + 1},${bz}`)) {
      addQuad(
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [1, 0, 0],
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

export function Clouds({ isPaused }: CloudsProps) {
  const timeRef = useRef(0);
  const dummyMatrix = useMemo(() => new THREE.Matrix4(), []);

  const geometries = useMemo(() => {
    return CLOUD_VARIATIONS.map((shape) =>
      createSeamlessCloudGeometry(shape, BLOCK_SIZE, 10),
    );
  }, []);

  const cloudMaterial = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      color: "#ffffff",
      transparent: false,
      fog: false,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.customFogColor = customFogUniforms.fogColor;
      shader.uniforms.customSkyTopColor = customFogUniforms.skyTopColor;
      shader.uniforms.customHorizonHeight = customFogUniforms.horizonHeight;

      shader.vertexShader = `
        varying vec3 vWorldPos;
        varying vec3 vLocalNormal;
        ${shader.vertexShader}
      `.replace(
        `#include <project_vertex>`,
        `
        #include <project_vertex>
        #ifdef USE_INSTANCING
          vWorldPos = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif
        
        vLocalNormal = normal;
        `,
      );

      shader.fragmentShader = `
        uniform vec3 customFogColor;
        uniform vec3 customSkyTopColor;
        uniform float customHorizonHeight;

        varying vec3 vWorldPos;
        varying vec3 vLocalNormal;
        ${shader.fragmentShader}
      `.replace(
        `#include <dithering_fragment>`,
        `
        #include <dithering_fragment>
        
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float h = viewDir.y;
        float t = smoothstep(-0.05, customHorizonHeight, h);
        vec3 exactSkyColor = mix(customFogColor, customSkyTopColor, t);

        vec3 cloudColor = vec3(1.0);
        
        if (vLocalNormal.y < -0.5) {
          cloudColor = mix(vec3(0.65), customFogColor, 0.4);
        } else if (abs(vLocalNormal.y) < 0.5) {
          cloudColor = mix(vec3(0.85), customFogColor, 0.1);
        }
        
        gl_FragColor.rgb = cloudColor;

        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float fade = smoothstep(450.0, 650.0, dist);
        
        gl_FragColor.rgb = mix(gl_FragColor.rgb, exactSkyColor, fade);
        `,
      );
    };

    return mat;
  }, []);

  // ============================================================================
  // ГЕНЕРАЦИЯ ОБЛАКОВ С РАЗНОЙ ВЫСОТОЙ
  // ============================================================================
  const cloudsByShape = useMemo(() => {
    // Теперь храним также и персональную высоту каждого облака
    const groups: { initialX: number; initialZ: number; height: number }[][] = [
      [],
      [],
      [],
      [],
    ];
    const TOTAL_CLOUDS = 200;

    for (let c = 0; c < TOTAL_CLOUDS; c++) {
      const startX = Math.floor(pureRandom(c * 12.98) * GRID_SIZE);
      const startZ = Math.floor(pureRandom(c * 43.75) * GRID_SIZE);
      const randForm = pureRandom(c * 93.12);
      const varIdx = Math.floor(randForm * CLOUD_VARIATIONS.length);

      // ИСПРАВЛЕНИЕ: Вычисляем разброс высоты
      const randHeight = pureRandom(c * 55.44);
      let heightOffset = 0;
      if (randHeight < 0.3) {
        heightOffset = -16; // 30% облаков чуть ниже
      } else if (randHeight > 0.7) {
        heightOffset = 16; // 30% облаков чуть выше
      }

      groups[varIdx].push({
        initialX: -HALF_RANGE + startX * BLOCK_SIZE,
        initialZ: -HALF_RANGE + startZ * BLOCK_SIZE,
        height: CLOUD_HEIGHT + heightOffset,
      });
    }

    return groups;
  }, []);

  const meshRefs = [
    useRef<THREE.InstancedMesh>(null),
    useRef<THREE.InstancedMesh>(null),
    useRef<THREE.InstancedMesh>(null),
    useRef<THREE.InstancedMesh>(null),
  ];

  useFrame((state, delta) => {
    if (!isPaused) timeRef.current += delta;

    const globalOffset = timeRef.current * SPEED;
    const camX = state.camera.position.x;
    const camZ = state.camera.position.z;

    cloudsByShape.forEach((clouds, shapeIdx) => {
      const mesh = meshRefs[shapeIdx].current;
      if (!mesh) return;

      clouds.forEach((cloud, i) => {
        const rawX = cloud.initialX + globalOffset;

        let dx = (rawX - camX) % CLOUD_RANGE;
        if (dx > HALF_RANGE) dx -= CLOUD_RANGE;
        if (dx < -HALF_RANGE) dx += CLOUD_RANGE;
        const finalX = camX + dx;

        let dz = (cloud.initialZ - camZ) % CLOUD_RANGE;
        if (dz > HALF_RANGE) dz -= CLOUD_RANGE;
        if (dz < -HALF_RANGE) dz += CLOUD_RANGE;
        const finalZ = camZ + dz;

        // Позиционируем облако с учетом его индивидуальной высоты
        dummyMatrix.setPosition(finalX, cloud.height, finalZ);
        mesh.setMatrixAt(i, dummyMatrix);
      });

      mesh.instanceMatrix.needsUpdate = true;
    });
  });

  return (
    <group>
      {cloudsByShape.map((clouds, shapeIdx) => (
        <instancedMesh
          key={shapeIdx}
          ref={meshRefs[shapeIdx]}
          args={[geometries[shapeIdx], cloudMaterial, clouds.length]}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
