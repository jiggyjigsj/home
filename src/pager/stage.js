import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, DepthOfFieldEffect, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, SMAAPreset, NoiseEffect, BlendFunction, VignetteEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

import { sky, setSky } from './palette.js';

const lerp = (a, b, t) => a + (b - a) * t;

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
    if ('transmissionResolutionScale' in r) r.transmissionResolutionScale = .7;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(28, 1, .1, 120);
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: sky[0] }, b: { value: sky[1] }, g: { value: sky[2] }, at: { value: new THREE.Vector3(.6, .55, 1.6) }, k: { value: .8 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: 'varying vec2 u;uniform vec3 a,b,g,at;uniform float k;void main(){vec2 d=(u-at.xy)*vec2(at.z,1.);vec3 c=mix(b,a,smoothstep(.02,1.,u.y+.1*sin(u.x*3.+at.x*4.)));float w=exp(-dot(d,d)*3.4);c=mix(c,g,w*k);gl_FragColor=vec4(c,1.);}' }));
    this.back.frustumCulled = false; this.back.renderOrder = -10; this.scene.add(this.back);
    const pm = new THREE.PMREMGenerator(r); this.envs = [this.studio(pm, false), this.studio(pm, true)]; this.scene.environment = this.envs[0]; pm.dispose();

    this.key = new THREE.DirectionalLight(0xffffff, 3); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.radius = 5; this.key.shadow.bias = -.0004; this.key.shadow.normalBias = .012;
    this.fill = new THREE.HemisphereLight(0xffffff, 0xb08ac8, .4); this.lamp = new THREE.PointLight(0xff6ec7, 0, 14, 1.6); this.lamp.position.set(-3.5, 3, 3.5);
    this.scene.add(this.key, this.key.target, this.fill, this.lamp);

    // seamless sweep: a pool of light on the floor plus a shadow catcher
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() }, a: { value: .5 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float a;void main(){float d=length(u-.5)*2.;gl_FragColor=vec4(c,a*pow(max(0.,1.-d*1.25),2.2));}' }));
    this.pool.rotation.x = -Math.PI / 2; this.pool.position.y = -1.385; this.pool.renderOrder = -2;
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x2a0a3c, opacity: .34 })); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -1.38; this.floor.receiveShadow = true; this.floor.renderOrder = -1;
    this.scene.add(this.pool, this.floor);

    const c = this.c = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    c.addPass(new RenderPass(this.scene, this.cam));
    this.ao = new N8AOPostPass(this.scene, this.cam, 1, 1); Object.assign(this.ao.configuration, { aoRadius: .28, distanceFalloff: .6, intensity: 2.6, halfRes: true, color: new THREE.Color('#12041e'), gammaCorrection: false }); this.ao.setQualityMode?.('Medium'); this.ao.configuration.halfRes = true; c.addPass(this.ao);
    this.dof = new DepthOfFieldEffect(this.cam, { worldFocusDistance: 10, worldFocusRange: 6, bokehScale: 3, resolutionScale: .6 }); this.focus = new THREE.Vector3(); this.dof.target = this.focus;
    this.bloom = new BloomEffect({ intensity: .7, luminanceThreshold: 1.05, luminanceSmoothing: .2, mipmapBlur: true, radius: .62 });
    c.addPass(new EffectPass(this.cam, this.dof));
    const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false }); noise.blendMode.opacity.value = .045; this.vig = new VignetteEffect({ offset: .32, darkness: .28 });
    c.addPass(new EffectPass(this.cam, new SMAAEffect({ preset: SMAAPreset.HIGH }), this.bloom, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), this.vig, noise));
    this.night = 0; this.q = 1; this.setNight(0);
  }
  // A small photo studio: overhead softbox, two strips and a warm kicker, baked to a reflection probe.
  studio(pm, night) {
    const s = new THREE.Scene(), room = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: night ? '#2a1266' : '#e6bcc4' })); s.add(room);
    const panel = (w, h, x, y, z, col, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    if (night) { panel(16, 3, -4, 14, -8, '#8fdcff', 5); panel(14, 1.1, -7, 12, -15, '#b9a4ff', 4.5); panel(2.4, 16, -16, 6, 2, '#8862ff', 6); panel(3, 9, 14, 5, 7, '#ff7ac2', 5); panel(8, 2, 6, 12, 10, '#72e2ff', 1.6); }
    else { panel(16, 9, -3, 15, -5, '#ffffff', 6.5); panel(15, 1.5, -7, 11.5, -15, '#ffffff', 9); panel(3, 16, -16, 6, 3, '#ffffff', 7); panel(4, 12, 16, 7, 4, '#fff1d8', 4.5); panel(18, 4, 0, 5, 18, '#e6eeff', 1.8); }
    const t = pm.fromScene(s, .012).texture; return t;
  }
  setNight(n) {
    this.night = n; this.scene.environment = this.envs[n > .5 ? 1 : 0]; this.scene.environmentIntensity = n > .5 ? lerp(.6, 1.25, (n - .5) * 2) : lerp(.62, .4, n * 2);
    this.key.color.set('#fff4ec').lerp(new THREE.Color('#a9b8ff'), n); this.key.intensity = lerp(2.1, 1.1, n); this.fill.intensity = lerp(.35, .12, n); this.lamp.intensity = lerp(0, 46, n);
    this.pool.material.uniforms.c.value = sky[2]; this.pool.material.uniforms.a.value = lerp(.5, .3, n); this.back.material.uniforms.k.value = lerp(.85, .7, n); this.floor.material.opacity = lerp(.36, .55, n); this.bloom.intensity = lerp(.4, 1.1, n); this.bloom.luminanceMaterial.threshold = lerp(1.35, 1.0, n); this.vig.darkness = lerp(.22, .5, n);
  }
  sky(T, x, y) { const c = setSky(T, this.night); this.back.material.uniforms.at.value.set(x, y, this.w / this.h); return c; }
  size(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.r.setPixelRatio(dpr * this.q); this.c.setSize(w, h); this.cam.aspect = w / h; }
  aim({ pos, tgt, fov, sx, sy, near, blur, range, sh }) {
    const c = this.cam; c.position.copy(pos); c.fov = fov; c.setViewOffset(this.w, this.h, -sx * this.w, -sy * this.h, this.w, this.h); c.lookAt(tgt); c.updateProjectionMatrix();
    this.focus.copy(tgt); this.dof.bokehScale = blur; (this.dof.circleOfConfusionMaterial || this.dof.cocMaterial).worldFocusRange = range;
    // shadow frustum follows the shot so macro shadows stay crisp
    const k = this.key; k.target.position.copy(tgt); k.position.set(tgt.x - 5.5, tgt.y + 12, tgt.z - 3.2); const o = k.shadow.camera; o.left = o.bottom = -sh; o.right = o.top = sh; o.near = 1; o.far = 40; o.updateProjectionMatrix();
    this.ao.configuration.aoRadius = Math.min(.5, sh * .06);
  }
  render(dt) { this.c.render(dt); }
  drop() { this.q = Math.max(.55, this.q - .15); if (this.q < .8) { this.ao.enabled = false; } this.size(this.w, this.h, this.dpr); }
}
