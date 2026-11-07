import * as THREE from "three";
import {
  BLOCK_STONE,
  BLOCK_OAK_LOG,
  BLOCK_OAK_LEAVES,
  FOG_START,
  FOG_END,
} from "./constants";

const textureLoader = new THREE.TextureLoader();
const BASE_URL = import.meta.env.BASE_URL;

// ===============================================
// НОВЫЙ ТУМАН: Глобальные переменные для шейдера
// Теперь туман знает всё о градиенте неба!
// ===============================================
export const customFogUniforms = {
  fogColor: { value: new THREE.Color("#87CEEB") }, // Цвет горизонта
  skyTopColor: { value: new THREE.Color("#6ba8e6") }, // Цвет зенита
  horizonHeight: { value: 0.35 }, // Высота горизонта
  fogNear: { value: FOG_START },
  fogFar: { value: FOG_END },
};

// ===============================================
// 1. АТЛАС ДЛЯ МИРА
// ===============================================
export const atlasTexture = textureLoader.load(
  `${BASE_URL}textures/atlas.webp`,
);
atlasTexture.magFilter = THREE.NearestFilter;
atlasTexture.minFilter = THREE.NearestMipmapLinearFilter;
atlasTexture.generateMipmaps = true;
atlasTexture.wrapS = THREE.ClampToEdgeWrapping;
atlasTexture.wrapT = THREE.ClampToEdgeWrapping;
atlasTexture.colorSpace = THREE.SRGBColorSpace;

// ===============================================
// 2. ИДЕАЛЬНЫЙ МЯГКИЙ ШЕЙДЕР + ТУМАН-ХАМЕЛЕОН
// ===============================================
function applyCustomColors(
  shader: Parameters<NonNullable<THREE.Material["onBeforeCompile"]>>[0],
) {
  // Прокидываем данные о небе в шейдер блоков
  shader.uniforms.customFogColor = customFogUniforms.fogColor;
  shader.uniforms.customSkyTopColor = customFogUniforms.skyTopColor;
  shader.uniforms.customHorizonHeight = customFogUniforms.horizonHeight;
  shader.uniforms.customFogNear = customFogUniforms.fogNear;
  shader.uniforms.customFogFar = customFogUniforms.fogFar;

  // ИСПРАВЛЕНИЕ ЗАТЕМНЕНИЯ ЛИСТВЫ
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `
    #ifdef USE_MAP
      vec4 texelColor = texture2D( map, vMapUv );
      if (texelColor.a > 0.0) {
        texelColor.rgb /= texelColor.a;
      }
      diffuseColor *= texelColor;
    #endif
    `,
  );

  shader.vertexShader = `
    varying float vRadialDistance;
    varying vec3 vWorldPos;
    ${shader.vertexShader}
  `.replace(
    "#include <project_vertex>",
    `
    #include <project_vertex>
    // Радиальная дистанция от камеры до блока
    vRadialDistance = length(mvPosition.xyz);
    // Точная мировая позиция пикселя (нужна для расчета градиента неба)
    vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
    `,
  );

  shader.fragmentShader = `
    uniform vec3 customFogColor;
    uniform vec3 customSkyTopColor;
    uniform float customHorizonHeight;
    uniform float customFogNear;
    uniform float customFogFar;

    varying float vRadialDistance;
    varying vec3 vWorldPos;
    ${shader.fragmentShader}
  `.replace(
    "#include <dithering_fragment>",
    `
    #include <dithering_fragment>

    // 1. Вычисляем точный вектор взгляда от глаз камеры к этому пикселю
    vec3 viewDir = normalize(vWorldPos - cameraPosition);

    // 2. Повторяем математику купола неба из DayNightCycle!
    float h = viewDir.y;
    float t = smoothstep(-0.05, customHorizonHeight, h);
    
    // 3. Вычисляем ИДЕАЛЬНЫЙ цвет неба, который находится прямо за этим пикселем
    vec3 exactSkyColor = mix(customFogColor, customSkyTopColor, t);

    // 4. Считаем классическую силу тумана
    float fogFactor = (vRadialDistance - customFogNear) / (customFogFar - customFogNear);
    fogFactor = clamp(fogFactor, 0.0, 1.0);

    // 5. Растворяем блок в его персональном цвете неба
    gl_FragColor.rgb = mix(gl_FragColor.rgb, exactSkyColor, fogFactor);
    `,
  );
}

export const atlasMaterial = new THREE.MeshBasicMaterial({
  map: atlasTexture,
  vertexColors: true,
  transparent: false,
  alphaTest: 0.5,
  side: THREE.FrontSide,
  fog: false,
});

atlasMaterial.onBeforeCompile = applyCustomColors;
atlasMaterial.customProgramCacheKey = () => "minecraft_chameleon_fog";

export const globalBlockGeometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);

// ===============================================
// 3. ТЕКСТУРЫ ДЛЯ ЧАСТИЦ
// ===============================================
function loadParticleTexture(path: string) {
  const tex = textureLoader.load(path);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// В src/utils/materials.ts найди блок "ТЕКСТУРЫ ДЛЯ ЧАСТИЦ" и сделай так:

export const dirtTexture = loadParticleTexture(
  `${BASE_URL}textures/dirt_grass/Dirt_(texture).webp`,
);
export const stoneTexture = loadParticleTexture(
  `${BASE_URL}textures/stone/Stone_(texture).webp`,
);
export const oakLogSideTexture = loadParticleTexture(
  `${BASE_URL}textures/oak_tree/Oak_Log_(texture).webp`,
);
export const oakLeavesTexture = loadParticleTexture(
  `${BASE_URL}textures/oak_tree/Oak_Leaves_(texture).webp`,
);

// НОВОЕ: Текстура спила бревна
export const oakLogTopTexture = loadParticleTexture(
  `${BASE_URL}textures/oak_tree/Oak_Log_(top_texture).webp`,
);

export function getBlockTexture(blockType: number): THREE.Texture {
  if (blockType === BLOCK_STONE) return stoneTexture;
  if (blockType === BLOCK_OAK_LOG) return oakLogSideTexture;
  if (blockType === BLOCK_OAK_LEAVES) return oakLeavesTexture;
  return dirtTexture;
}

// НОВОЕ: Кэш и функция для выдачи массива материалов 3D-предмету
const droppedItemMaterialsCache: Record<
  number,
  THREE.Material | THREE.Material[]
> = {};

export function getDroppedItemMaterials(blockType: number) {
  if (droppedItemMaterialsCache[blockType])
    return droppedItemMaterialsCache[blockType];

  if (blockType === BLOCK_OAK_LOG) {
    // Для бревна возвращаем массив из 6 граней (Право, Лево, Верх, Низ, Перед, Зад)
    droppedItemMaterialsCache[blockType] = [
      new THREE.MeshBasicMaterial({ map: oakLogSideTexture }),
      new THREE.MeshBasicMaterial({ map: oakLogSideTexture }),
      new THREE.MeshBasicMaterial({ map: oakLogTopTexture }), // Верх - спил
      new THREE.MeshBasicMaterial({ map: oakLogTopTexture }), // Низ - спил
      new THREE.MeshBasicMaterial({ map: oakLogSideTexture }),
      new THREE.MeshBasicMaterial({ map: oakLogSideTexture }),
    ];
  } else {
    // Для остальных блоков — один материал на все стороны
    const tex = getBlockTexture(blockType);
    droppedItemMaterialsCache[blockType] = new THREE.MeshBasicMaterial({
      map: tex,
    });
  }

  return droppedItemMaterialsCache[blockType];
}

export const crackMaterials = Array.from({ length: 10 }).map((_, stage) => {
  const texture = textureLoader.load(
    `${BASE_URL}textures/destroy/destroy_stage_${stage}.png`,
  );
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    color: "#555555",
  });
});
