import * as THREE from 'three';
import { eventBus } from '../core/EventBus';
import { createMuzzleFlashTexture } from '../rendering/ProceduralTextures';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  gravity: number;
  color: THREE.Color;
}

interface FloatingText {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class EffectsManager {
  private mesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private maxParticles: number;
  private dummy = new THREE.Object3D();
  private ringGroup = new THREE.Group();
  private rings: Array<{ mesh: THREE.Mesh; life: number; maxLife: number; maxScale: number }> = [];
  private ringGeo = new THREE.RingGeometry(0.45, 0.72, 24);
  private flashGroup = new THREE.Group();
  private flashTex = createMuzzleFlashTexture();
  private flashes: Array<{ sprite: THREE.Sprite; life: number; maxLife: number; baseScale: number }> = [];
  private textLayer: HTMLElement | null;
  private floatingTexts: FloatingText[] = [];
  private unsubText: () => void;
  private tmpVec = new THREE.Vector3();

  constructor(scene: THREE.Scene, maxParticles = 320) {
    this.maxParticles = maxParticles;
    const geo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, maxParticles);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = maxParticles;

    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
        gravity: 12,
        color: new THREE.Color(0xffffff),
      });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    scene.add(this.mesh);
    scene.add(this.ringGroup);
    scene.add(this.flashGroup);

    this.textLayer = document.getElementById('floating-texts');
    this.unsubText = eventBus.on('fx:text', ({ text, x, y, z, color, size }) => {
      this.spawnText(text, x, y, z, color, size);
    });
  }

  spawnBurst(x: number, y: number, z: number, colorHex: number, count = 12, speed = 8, scale = 1, gravity = 16): void {
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      p.vel.set(Math.cos(ang) * spd, (0.35 + Math.random() * 0.9) * speed, Math.sin(ang) * spd);
      p.maxLife = 0.28 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.scale = scale * (0.65 + Math.random() * 0.85);
      p.gravity = gravity;
      p.color.setHex(colorHex);
      this.mesh.setColorAt(i, p.color);
      spawned++;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  spawnExplosion(x: number, y: number, z: number, radius = 3.2, colorHex = 0xf97316): void {
    this.spawnBurst(x, y + 0.5, z, colorHex, 18, 10 + radius * 1.3, 1.35, 14);
    this.spawnBurst(x, y + 0.5, z, 0xfef08a, 8, 7, 1.0, 6);
    this.spawnRing(x, Math.max(0.15, y), z, radius, colorHex, 0.38);
  }

  spawnConfetti(x: number, y: number, z: number, count = 42): void {
    const palette = [0xfbbf24, 0x38bdf8, 0x4ade80, 0xf472b6, 0xc084fc];
    for (let i = 0; i < count; i++) {
      this.spawnBurst(x + (Math.random() - 0.5) * 6, y + 2, z + (Math.random() - 0.5) * 4, palette[i % palette.length], 1, 9, 1.25, 8);
    }
  }

  spawnMuzzleFlash(x: number, y: number, z: number, scale = 2.4): void {
    if (this.flashes.length > 26) return;
    const mat = new THREE.SpriteMaterial({
      map: this.flashTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      opacity: 1,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.setScalar(scale);
    mat.rotation = Math.random() * Math.PI * 2;
    this.flashGroup.add(sp);
    this.flashes.push({ sprite: sp, life: 0.18, maxLife: 0.18, baseScale: scale });
  }

  spawnRing(x: number, y: number, z: number, maxScale: number, colorHex: number, duration = 0.35): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.ringGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.setScalar(0.2);
    this.ringGroup.add(m);
    this.rings.push({ mesh: m, life: duration, maxLife: duration, maxScale });
  }

  spawnText(text: string, x: number, y: number, z: number, color = '#ffffff', size = 18): void {
    if (!this.textLayer || this.floatingTexts.length > 26) return;
    const el = document.createElement('div');
    el.className = 'floating-text';
    el.textContent = text;
    el.style.color = color;
    el.style.fontSize = `${size}px`;
    this.textLayer.appendChild(el);
    this.floatingTexts.push({
      el,
      worldPos: new THREE.Vector3(x, y, z),
      life: 0.85,
      maxLife: 0.85,
    });
  }

  update(dt: number, camera: THREE.Camera): void {
    let anyChanged = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(t * 6, t * 4, 0);
      this.dummy.scale.setScalar(p.scale * t);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyChanged) this.mesh.instanceMatrix.needsUpdate = true;

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.ringGroup.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.3 + p * r.maxScale * 1.45);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.flashGroup.remove(f.sprite);
        (f.sprite.material as THREE.Material).dispose();
        this.flashes.splice(i, 1);
        continue;
      }
      const t = f.life / f.maxLife;
      f.sprite.scale.setScalar(f.baseScale * (0.65 + t * 0.55));
      (f.sprite.material as THREE.SpriteMaterial).opacity = t;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.el.remove();
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.worldPos.y += dt * 2.6;
      this.tmpVec.copy(ft.worldPos).project(camera);
      const sx = (this.tmpVec.x * 0.5 + 0.5) * w;
      const sy = (-this.tmpVec.y * 0.5 + 0.5) * h;
      ft.el.style.transform = `translate(-50%, -50%) translate(${sx}px, ${sy}px) scale(${0.9 + (ft.life / ft.maxLife) * 0.2})`;
      ft.el.style.opacity = `${Math.min(1, (ft.life / ft.maxLife) * 1.6)}`;
    }
  }

  clear(): void {
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles[i].active = false;
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      this.ringGroup.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.rings = [];

    for (const f of this.flashes) {
      this.flashGroup.remove(f.sprite);
      (f.sprite.material as THREE.Material).dispose();
    }
    this.flashes = [];

    for (const ft of this.floatingTexts) ft.el.remove();
    this.floatingTexts = [];
  }

  dispose(): void {
    this.unsubText();
    this.clear();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.ringGeo.dispose();
  }
}
