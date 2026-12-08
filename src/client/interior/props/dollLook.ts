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
    if (ud.slot === 'photo') {
      // the photographed face always blends softly at its edges
      mat.transparent = true;
      mat.depthWrite = alpha >= 1;
    }
    if (look === 'ghost') {
      mat.emissive.set('#5d7c99');
      mat.emissiveIntensity = 0.35;
    } else if (look === 'peaceful') {
      mat.emissive.set('#ffd9a8');
      // her face keeps its features: only a faint warmth on it
      mat.emissiveIntensity = ud.slot === 'face' || ud.slot === 'lid' || ud.slot === 'smile' ? 0.02 : 0.16;
    } else {
      // her photographed face keeps a faint pallor of its own in the dark
      mat.emissiveIntensity = ud.slot === 'photo' ? 0.12 : 0;
    }
    // her sculpted face: grey, black-eyed and bloodied — or calm, eyes closed, a faint smile
    const peace = look === 'peaceful';
    if (ud.slot === 'eye' || ud.slot === 'iris' || ud.slot === 'mouth') m.visible = !peace;
    if (ud.slot === 'lid' || ud.slot === 'smile') m.visible = peace;
    const cols = m.geometry.userData as { scary?: THREE.BufferAttribute; calm?: THREE.BufferAttribute };
    if (ud.slot === 'face' && cols.scary && cols.calm) {
      const want = peace ? cols.calm : cols.scary;
      if (m.geometry.getAttribute('color') !== want) m.geometry.setAttribute('color', want);
    }
    if (ud.slot === 'face' && faceMap !== undefined && !cols.scary) {
      if (mat.map !== faceMap) {
        mat.map = faceMap;
        mat.needsUpdate = true;
      }
    }
  });
};

