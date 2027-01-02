import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { customFogUniforms } from "../../utils/materials";
import { getWorldConfig } from "../../utils/worldConfig";

interface CloudsProps {
  isPaused: boolean;
}

const VOXEL_XZ = 18;
const CLOUD_RANGE = 1840;
const HALF_RANGE = CLOUD_RANGE / 2;

const SPEED = 1.3;

const cloudAnimUniforms = {
  timeOffset: { value: 0 },
  camXZ: { value: new THREE.Vector2() },
};

function pureRandom(seed: number): number {
  const x = Math.sin(seed) * 43758.5453123;
  return x - Math.floor(x);
}

type Rect2D = [number, number, number, number];

function build2DShape(rects: Rect2D[]): [number, number][] {
  const used = new Set<string>();
  const cells: [number, number][] = [];

  for (const [x0, x1, z0, z1] of rects) {
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const key = `${x},${z}`;
        if (!used.has(key)) {
          used.add(key);
          cells.push([x, z]);
        }
      }
    }
  }
  return cells;
}

const CLOUD_VARIATIONS: { cells: [number, number][]; height: number }[] = [
  {
    height: 28,
    cells: build2DShape([
      [-2, 2, -1, 1],
      [-1, 1, -2, 2],
    ]),
  },
  {
    height: 24,
    cells: build2DShape([
      [-3, 2, -1, 1],
      [-1, 1, 1, 2],
    ]),
  },
  {
    height: 30,
    cells: build2DShape([
      [-2, 1, -2, 1],
      [-1, 2, -1, 2],
    ]),
  },
  {
    height: 22,
    cells: build2DShape([
      [-2, 1, -1, 1],
      [0, 1, 1, 2],
    ]),
  },
  {
    height: 26,
    cells: build2DShape([
      [-2, 2, -1, 1],
      [-1, 1, -2, 0],
    ]),
  },
  {
    height: 20,
    cells: build2DShape([
      [-1, 1, -1, 1],
      [-2, -1, 0, 1],
    ]),
  },
];

const VARIATION_RADII = CLOUD_VARIATIONS.map(({ cells }) => {
  let maxDistSq = 0;
  for (const [x, z] of cells) {
    const wx = Math.abs(x) * VOXEL_XZ + VOXEL_XZ * 0.6;
    const wz = Math.abs(z) * VOXEL_XZ + VOXEL_XZ * 0.6;
    const dSq = wx * wx + wz * wz;
    if (dSq > maxDistSq) maxDistSq = dSq;
  }
  return Math.sqrt(maxDistSq);
});

function createMonolithicCloudGeometry(
  cells: [number, number][],
  voxelXZ: number,
  height: number,
): THREE.BufferGeometry {
  const HX = voxelXZ / 2;
  const HY = height / 2;

  const cellSet = new Set(cells.map(([x, z]) => `${x},${z}`));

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

  for (const [bx, bz] of cells) {
    const cx = bx * voxelXZ;
    const cz = bz * voxelXZ;

    const x0 = cx - HX;
    const x1 = cx + HX;
    const y0 = -HY;
    const y1 = HY;
    const z0 = cz - HX;
    const z1 = cz + HX;

    addQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
    addQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);

    if (!cellSet.has(`${bx},${bz - 1}`)) {
      addQuad(
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
        [0, 0, -1],
      );
    }
    if (!cellSet.has(`${bx},${bz + 1}`)) {
      addQuad(
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
        [0, 0, 1],
      );
    }
    if (!cellSet.has(`${bx - 1},${bz}`)) {
      addQuad(
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
        [-1, 0, 0],
      );
    }
    if (!cellSet.has(`${bx + 1},${bz}`)) {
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
    return CLOUD_VARIATIONS.map(({ cells, height }) =>
      createMonolithicCloudGeometry(cells, VOXEL_XZ, height),
    );
  }, []);

  const cloudMaterial = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0.85,
      depthWrite: true,
      side: THREE.FrontSide,
      fog: false,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCloudOffset = cloudAnimUniforms.timeOffset;
      shader.uniforms.uCamXZ = cloudAnimUniforms.camXZ;
      shader.uniforms.customFogColor = customFogUniforms.fogColor;
      shader.uniforms.customSkyTopColor = customFogUniforms.skyTopColor;
      shader.uniforms.customSkyLightColor = customFogUniforms.skyLightColor;
      shader.uniforms.customHorizonHeight = customFogUniforms.horizonHeight;

      shader.vertexShader = `
        uniform float uCloudOffset;
        uniform vec2 uCamXZ;
        uniform vec3 customFogColor;
        uniform vec3 customSkyTopColor;
        uniform vec3 customSkyLightColor;
        uniform float customHorizonHeight;
        varying vec4 vCloudColor;
        ${shader.vertexShader}
      `.replace(
        `#include <project_vertex>`,
        `
        vec3 cloudPos = transformed;
        #ifdef USE_INSTANCING
          vec4 worldVert = modelMatrix * instanceMatrix * vec4(cloudPos, 1.0);
          vec2 baseXZ = vec2(instanceMatrix[3].x + uCloudOffset, instanceMatrix[3].z);
          vec2 wrapped = mod(baseXZ - uCamXZ + 920.0, 1840.0) - 920.0;
          worldVert.xz += (uCamXZ + wrapped) - vec2(instanceMatrix[3].x, instanceMatrix[3].z);
        #else
          vec4 worldVert = modelMatrix * vec4(cloudPos, 1.0);
        #endif
        vec4 mvPosition = viewMatrix * worldVert;
        gl_Position = projectionMatrix * mvPosition;

        vec3 viewDir = normalize(worldVert.xyz - cameraPosition);
        float skyT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
        vec3 exactSkyColor = mix(customFogColor, customSkyTopColor, skyT);

        float heightFactor = clamp((position.y + 15.0) / 30.0, 0.0, 1.0);
        vec3 topColor = vec3(1.0, 0.99, 1.0);
        vec3 sideColor = mix(vec3(0.76, 0.78, 0.92), vec3(0.99, 0.98, 1.0), heightFactor);
        vec3 bottomColor = mix(vec3(0.58, 0.61, 0.79), customFogColor * 0.85, 0.28);

        vec3 cloudColor = sideColor;
        if (normal.y > 0.5) {
          cloudColor = topColor;
        } else if (normal.y < -0.5) {
          cloudColor = bottomColor;
        }
        cloudColor *= customSkyLightColor;

        float dist = length(worldVert.xz - cameraPosition.xz);
        float fade = smoothstep(560.0, 880.0, dist);
        vCloudColor = vec4(mix(cloudColor, exactSkyColor, fade * 0.55), 0.85 * (1.0 - fade));
        `,
      );

      shader.fragmentShader = `
        varying vec4 vCloudColor;
        ${shader.fragmentShader}
      `.replace(
        `#include <dithering_fragment>`,
        `
        #include <dithering_fragment>
        gl_FragColor = vCloudColor;
        `,
      );
    };

    mat.customProgramCacheKey = () => "volumetric_monolith_clouds_v4";

    return mat;
  }, []);

  const cloudsByShape = useMemo(() => {
    const groups: {
      initialX: number;
      initialZ: number;
      heightFactor: number;
    }[][] = Array.from({ length: CLOUD_VARIATIONS.length }, () => []);

    const placed: { x: number; z: number; radius: number }[] = [];
    const MIN_GAP = 10;

    for (let attempt = 0; attempt < 2500 && placed.length < 80; attempt++) {
      const x = (pureRandom(attempt * 17.31 + 3.1) - 0.5) * CLOUD_RANGE;
      const z = (pureRandom(attempt * 41.73 + 9.7) - 0.5) * CLOUD_RANGE;
      const varIdx = Math.floor(
        pureRandom(attempt * 83.17 + 1.9) * CLOUD_VARIATIONS.length,
      );
      const radius = VARIATION_RADII[varIdx];

      let overlaps = false;
      for (let j = 0; j < placed.length; j++) {
        const other = placed[j];
        let dx = Math.abs(x - other.x);
        let dz = Math.abs(z - other.z);
        if (dx > HALF_RANGE) dx = CLOUD_RANGE - dx;
        if (dz > HALF_RANGE) dz = CLOUD_RANGE - dz;

        const minDist = radius + other.radius + MIN_GAP;
        if (dx * dx + dz * dz < minDist * minDist) {
          overlaps = true;
          break;
        }
      }

      if (!overlaps) {
        const heightFactor = pureRandom(attempt * 67.43 + 5.2);
        placed.push({ x, z, radius });
        groups[varIdx].push({
          initialX: x,
          initialZ: z,
          heightFactor,
        });
      }
    }

    return groups;
  }, []);

  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const matricesInitializedRef = useRef(false);

  useFrame((state, delta) => {
    if (!isPaused) timeRef.current += delta;

    cloudAnimUniforms.timeOffset.value = timeRef.current * SPEED;
    cloudAnimUniforms.camXZ.value.set(
      state.camera.position.x,
      state.camera.position.z,
    );

    if (!matricesInitializedRef.current) {
      const cfg = getWorldConfig();
      let allReady = true;

      cloudsByShape.forEach((clouds, shapeIdx) => {
        const colorMesh = meshRefs.current[shapeIdx];
        if (!colorMesh) {
          allReady = false;
          return;
        }

        clouds.forEach((cloud, i) => {
          const finalY =
            cfg.cloudMinHeight + cloud.heightFactor * cfg.cloudHeightSpan;
          dummyMatrix.setPosition(cloud.initialX, finalY, cloud.initialZ);
          colorMesh.setMatrixAt(i, dummyMatrix);
        });

        colorMesh.instanceMatrix.needsUpdate = true;
      });

      if (allReady) {
        matricesInitializedRef.current = true;
      }
    }
  });

  return (
    <group>
      {cloudsByShape.map((clouds, shapeIdx) => (
        <instancedMesh
          key={`c-${shapeIdx}`}
          ref={(el) => {
            meshRefs.current[shapeIdx] = el;
          }}
          args={[geometries[shapeIdx], cloudMaterial, clouds.length]}
          renderOrder={0}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
