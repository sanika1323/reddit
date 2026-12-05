import * as THREE from 'three';
import {
  brownPlaster,
  bluePlaster,
  darkOrnatePaper,
  floorboards,
  lace,
  marble,
  carvedWood,
  rugTexture,
  runnerCarpet,
  shadeTexture,
  tiled,
  tufted,
  velvet,
  woodTexture,
} from './textures';

// Shared, cached materials so every chair leg doesn't get its own shader program.

const cache = new Map<string, THREE.Material>();
const get = <T extends THREE.Material>(key: string, make: () => T): T => {
  const hit = cache.get(key);
  if (hit) return hit as T;
  const m = make();
  cache.set(key, m);
  return m;
};

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);

export const M = {
  darkWood: () => get('darkWood', () => std({ map: woodTexture('dark'), color: '#8c8278', roughness: 0.7, metalness: 0.05 })),
  warmWood: () => get('warmWood', () => std({ map: woodTexture('warm'), color: '#a8988a', roughness: 0.65, metalness: 0.05 })),
  blackWood: () => get('blackWood', () => std({ map: woodTexture('black'), color: '#c0b0a0', roughness: 0.5, metalness: 0.1 })),
  iron: () => get('iron', () => std({ color: '#121112', roughness: 0.45, metalness: 0.8 })),
  brass: () => get('brass', () => std({ color: '#8a6a2e', roughness: 0.35, metalness: 0.9 })),
  tarnishedGold: () => get('gold', () => std({ color: '#6d5222', roughness: 0.42, metalness: 0.85 })),
  wax: () => get('wax', () => std({ color: '#e8dcc0', roughness: 0.6, emissive: '#5a3a12', emissiveIntensity: 0.25 })),
  plaster: () => get('plaster', () => std({ color: '#4a4f4c', roughness: 0.95 })),
  ceilingDark: () => get('ceilDark', () => std({ map: tiled(woodTexture('black'), 3, 3), color: '#7a6a60', roughness: 0.8 })),
  tealWall: () => get('tealWall', () => std({ map: bluePlaster(), color: '#ffffff', roughness: 0.95 })),
  brownWall: () => get('brownWall', () => std({ map: brownPlaster(), color: '#ffffff', roughness: 0.93 })),
  mazeWall: () => get('mazeWall', () => std({ map: brownPlaster(), color: '#7d7468', roughness: 0.97 })),
  mazeFloor: () => get('mazeFloor', () => std({ map: tiled(floorboards(2), 8, 8), color: '#7a6a5a', roughness: 0.7 })),
  darkPaper: () => get('darkPaper', () => std({ map: darkOrnatePaper(), color: '#ffffff', roughness: 0.9 })),
  hallFloor: () => get('hallFloor', () => std({ map: tiled(floorboards(3), 5, 4.2), color: '#c4b8aa', roughness: 0.8 })),
  chestWood: () => get('chestWood', () => std({ map: carvedWood(2), color: '#8e7a6c', roughness: 0.78 })),
  chestLid: () => get('chestLid', () => std({ map: carvedWood(5), color: '#958272', roughness: 0.88 })),
  steel: () => get('steel', () => std({ color: '#7d7b76', roughness: 0.5, metalness: 0.85 })),
  oldIron: () => get('oldIron', () => std({ color: '#2f2c29', roughness: 0.75, metalness: 0.6 })),
  galleryFloor: () => get('galleryFloor', () => std({ map: tiled(floorboards(2), 4.5, 0.7), color: '#c9c2b8', roughness: 0.8 })),
  passageFloor: () => get('passageFloor', () => std({ map: tiled(floorboards(1), 0.8, 4), color: '#bfb1a3', roughness: 0.6 })),
  parlorFloor: () => get('parlorFloor', () => std({ map: tiled(floorboards(2), 3.2, 2.4), color: '#d4c2ad', roughness: 0.55 })),
  runner: () => get('runner', () => std({ map: runnerCarpet(), color: '#ffffff', roughness: 0.95 })),
  greenTuft: () => get('greenTuft', () => std({ map: tufted('green', [30, 52, 48]), roughness: 0.75, color: '#ffffff' })),
  rustTuft: () => get('rustTuft', () => std({ map: tufted('rust', [96, 50, 28]), roughness: 0.7, color: '#ffffff' })),
  redVelvet: () => get('redVelvet', () => std({ map: tufted('red', [110, 22, 20]), roughness: 0.75, color: '#ffffff' })),
  drape: () => get('drape', () => std({ map: velvet('drape', [96, 48, 28]), roughness: 0.85, color: '#ffffff', side: THREE.DoubleSide })),
  marble: () => get('marble', () => std({ map: marble(), roughness: 0.25, metalness: 0.1, color: '#ffffff' })),
  creamLace: () => get('creamLace', () => std({ map: lace('cream', '#cdbfa3'), roughness: 0.9, color: '#ffffff', side: THREE.DoubleSide })),
  pinkLace: () => get('pinkLace', () => std({ map: lace('pink', '#b89a92'), roughness: 0.9, color: '#ffffff', side: THREE.DoubleSide })),
  porcelain: () => get('porcelain', () => std({ color: '#d7c8b3', roughness: 0.35, metalness: 0.0 })),
  shadeLit: () =>
    get('shadeLit', () =>
      std({ map: shadeTexture(), color: '#ffffff', emissive: '#ffb065', emissiveMap: shadeTexture(), emissiveIntensity: 1.05, side: THREE.DoubleSide, roughness: 1 })
    ),
  glass: () =>
    get('glass', () => std({ color: '#0d1014', roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.35, depthWrite: false })),
  lanternGlass: () =>
    get('lanternGlass', () => std({ color: '#2a1606', emissive: '#ffae5a', emissiveIntensity: 1.25, roughness: 0.2, transparent: true, opacity: 0.9 })),
  crystal: () => get('crystal', () => std({ color: '#ffffff', emissive: '#ffe2b0', emissiveIntensity: 0.45, roughness: 0.05, metalness: 1 })),
  dirt: () => get('dirt', () => std({ color: '#26211b', roughness: 1 })),
  deadPlant: () => get('deadPlant', () => std({ color: '#3a2e1c', roughness: 1 })),
  sheet: () => get('sheet', () => std({ map: velvet('sheet', [168, 162, 150]), color: '#d6d0c4', roughness: 1, side: THREE.DoubleSide })),
  rug: () => get('rug', () => std({ map: rugTexture(), color: '#ffffff', roughness: 1 })),
  doorPanel: () => get('doorPanel', () => std({ map: woodTexture('dark'), color: '#8c7a6a', roughness: 0.6 })),
};
