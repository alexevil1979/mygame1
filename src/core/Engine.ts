import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { GraphicsQuality } from '../systems/SaveSystem';

export class Engine {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  worldRoot: THREE.Group;
  quality: GraphicsQuality = 'high';

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private pmremGenerator: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget;
  private cameraTargetPos = new THREE.Vector3(0, 12.2, 14.8);
  private cameraLookAt = new THREE.Vector3(0, 1.5, -10);
  private currentLookAt = new THREE.Vector3(0, 1.5, -10);
  private shakeTrauma = 0;
  private resizeHandler: () => void;

  constructor(canvas: HTMLCanvasElement, quality: GraphicsQuality = 'high') {
    this.canvas = canvas;
    this.quality = quality;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = quality === 'high' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0ea5e9);

    // Subtle studio IBL environment for glossy specular rims without washing out saturated colors
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envTarget.texture;
    (this.scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.24;

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 360);
    this.camera.position.copy(this.cameraTargetPos);

    this.worldRoot = new THREE.Group();
    this.scene.add(this.worldRoot);

    this.setupComposer();
    this.applyQuality(quality);
    this.handleResize();

    this.resizeHandler = () => this.handleResize();
    window.addEventListener('resize', this.resizeHandler);
  }

  private setupComposer(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    try {
      this.composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene, this.camera);
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.14, 0.32, 1.05);
      const outputPass = new OutputPass();
      this.composer.addPass(renderPass);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(outputPass);
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const dpr = window.devicePixelRatio || 1;
    const cap = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(dpr, cap));
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = quality === 'high' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
    if (this.bloomPass) {
      this.bloomPass.enabled = quality !== 'low';
      this.bloomPass.strength = quality === 'high' ? 0.14 : 0.08;
    }
    this.handleResize();
  }

  handleResize(): void {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    this.camera.aspect = width / height;
    // Slightly widen FOV on narrow portrait mobile screens so the full bridge remains clearly visible
    this.camera.fov = width < height ? 62 : 52;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
  }

  addShake(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  setCameraTarget(pos: THREE.Vector3, lookAt: THREE.Vector3): void {
    this.cameraTargetPos.copy(pos);
    this.cameraLookAt.copy(lookAt);
  }

  snapCamera(pos: THREE.Vector3, lookAt: THREE.Vector3): void {
    this.cameraTargetPos.copy(pos);
    this.cameraLookAt.copy(lookAt);
    this.camera.position.copy(pos);
    this.currentLookAt.copy(lookAt);
    this.camera.lookAt(this.currentLookAt);
  }

  updateCamera(dt: number): void {
    const smooth = 1 - Math.exp(-7.5 * dt);
    this.camera.position.lerp(this.cameraTargetPos, smooth);
    this.currentLookAt.lerp(this.cameraLookAt, smooth);

    if (this.shakeTrauma > 0.001) {
      const mag = this.shakeTrauma * this.shakeTrauma * 0.72;
      this.camera.position.x += (Math.random() * 2 - 1) * mag;
      this.camera.position.y += (Math.random() * 2 - 1) * mag * 0.6;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.5);
    }

    this.camera.lookAt(this.currentLookAt);
  }

  render(): void {
    if (this.composer && this.quality !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  clearWorldRoot(): void {
    const toDispose: Array<THREE.Object3D> = [];
    this.worldRoot.traverse((obj) => {
      toDispose.push(obj);
    });
    for (const obj of toDispose) {
      if (obj === this.worldRoot) continue;
      if ((obj as THREE.Mesh).geometry && !(obj as THREE.Object3D).userData.sharedGeometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (mat && !(obj as THREE.Object3D).userData.sharedMaterial) {
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else {
          mat.dispose();
        }
      }
    }
    this.worldRoot.clear();
  }

  getMaxVisualUnits(): number {
    return this.quality === 'high' ? 180 : this.quality === 'medium' ? 115 : 65;
  }

  dispose(): void {
    window.removeEventListener('resize', this.resizeHandler);
    this.clearWorldRoot();
    this.envTarget.dispose();
    this.pmremGenerator.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
