import * as THREE from 'three';
// The sky for each stop: top, bottom, glow. It blends continuously along the journey.
const D = [['#ec8799', '#f9bfa6', '#ffe9cf'], ['#ee8f8a', '#fac7a0', '#fff0cf'], ['#e58fae', '#f6b9b0', '#ffe3d6'], ['#c99be0', '#f0b4cf', '#ffe2ee'], ['#a9a0ee', '#dcb6ea', '#f6e4ff'], ['#8fb0f2', '#bcc4f6', '#e9efff'], ['#7cc4ea', '#a9dcf0', '#e2f8ff'], ['#74cfcf', '#a6e6d4', '#e6fff2'], ['#86d3c0', '#f3dcb0', '#fff6da'], ['#f0bf6c', '#f8d99a', '#fff3cf'], ['#ec8799', '#f9bfa6', '#ffe9cf']];
const N = [['#12072e', '#3d1560', '#a23a8e'], ['#170a3a', '#4a1b6e', '#b0489a'], ['#1a0a3c', '#451a72', '#8a3fb4'], ['#120c40', '#30237e', '#6a4fd8'], ['#0b0f3e', '#262f8a', '#4a62e0'], ['#060d34', '#14357e', '#2f7ad0'], ['#041430', '#0c4470', '#2a9cc4'], ['#03182c', '#075060', '#2ab4ac'], ['#07162e', '#1d3a66', '#5a7fd0'], ['#160a34', '#4a2068', '#c65a8c'], ['#12072e', '#3d1560', '#a23a8e']];
const sets = [D, N].map(s => s.map(r => r.map(c => new THREE.Color(c)))), a = new THREE.Color(), b = new THREE.Color();
export const sky = [new THREE.Color(), new THREE.Color(), new THREE.Color()], page = new THREE.Color();
export function setSky(T, n) {
  const i = Math.min(D.length - 2, Math.floor(T)), k = T - i;
  sky.forEach((c, j) => c.copy(a.copy(sets[0][i][j]).lerp(sets[0][i + 1][j], k)).lerp(b.copy(sets[1][i][j]).lerp(sets[1][i + 1][j], k), n));
  return page.copy(sky[0]).lerp(sky[1], .42);
}
