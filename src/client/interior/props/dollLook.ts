import * as THREE from 'three';

/**
 * Her look: 'normal' (as built), 'ghost' (translucent, cold glow),
 * 'silhouette' (a dark shape in a memory), 'peaceful' (soft, warm light).
 * `alpha` fades her in and out.
 */
const silhouetteMat = new THREE.MeshBasicMaterial({ color: '#050403', transparent: true, depthWrite: false });
export const setDollLook = (root: THREE.Object3D, look: 'normal' | 'ghost' | 'silhouette' | 'peaceful', alpha = 1, faceMap?: THREE.Texture | null) => {
  root.visible = alpha > 0.01;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const ud = m.userData as { orig?: THREE.MeshStandardMaterial; slot?: string };
    if (!ud.orig) ud.orig = m.material as THREE.MeshStandardMaterial;
    if (look === 'silhouette') {
      m.material = silhouetteMat;
      silhouetteMat.opacity = 0.88 * alpha;
      return;
    }
    const mat = ud.orig;
    m.material = mat;
    mat.transparent = look !== 'normal' || alpha < 1;
    mat.opacity = (look === 'ghost' ? 0.72 : look === 'peaceful' ? 0.9 : 1) * alpha;
    mat.depthWrite = look === 'normal' && alpha >= 1;
    if (look === 'ghost') {
      mat.emissive.set('#5d7c99');
      mat.emissiveIntensity = 0.35;
    } else if (look === 'peaceful') {
      mat.emissive.set('#ffd9a8');
      mat.emissiveIntensity = 0.45;
    } else {
      mat.emissiveIntensity = 0;
    }
    if (ud.slot === 'face' && faceMap !== undefined) {
      if (mat.map !== faceMap) {
        mat.map = faceMap;
        mat.needsUpdate = true;
      }
    }
  });
};

