import * as THREE from 'three';
import { eventBus } from '../core/EventBus';
import type { BossSpec } from '../data/worlds';
import { createBossMesh, type BossMeshRig } from '../rendering/UnitModels';

interface DangerZone {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  timer: number;
  maxTimer: number;
  damage: number;
}

export class BossSystem {
  active = false;
  alive = false;
  name = '';
  spec: BossSpec | null = null;
  rig: BossMeshRig | null = null;
  hp = 0;
  maxHp = 1000;
  phase = 1;
  x = 0;
  z = -180;
  damage = 14;
  shieldActive = false;

  private root = new THREE.Group();
  private zonesGroup = new THREE.Group();
  private dangerZones: DangerZone[] = [];
  private attackTimer = 1.6;
  private summonTimer = 7.5;
  private animTime = 0;
  private hitFlash = 0;

  constructor(sceneRoot: THREE.Group) {
    this.root.add(this.zonesGroup);
    sceneRoot.add(this.root);
  }

  spawn(
    spec: BossSpec,
    worldId: number,
    z: number,
    hpMultiplier = 1.0,
    damageMultiplier = 1.0
  ): void {
    this.clear();
    this.spec = spec;
    this.name = spec.name;
    this.maxHp = Math.max(250, Math.round(spec.baseHp * hpMultiplier));
    this.hp = this.maxHp;
    this.damage = Math.max(6, Math.round(spec.baseDamage * damageMultiplier));
    this.phase = 1;
    this.x = 0;
    this.z = z;
    this.active = true;
    this.alive = true;
    this.shieldActive = false;
    this.attackTimer = 1.4;
    this.summonTimer = 7.0;

    this.rig = createBossMesh(spec);
    this.rig.root.position.set(0, 0, z);
    this.root.add(this.rig.root);

    eventBus.emit('audio:play', { key: 'boss_roar', volume: 1 });
    eventBus.emit('boss:spawn', {
      name: this.name,
      worldId,
      maxHp: this.maxHp,
      hp: this.hp,
      phase: 1,
      archetype: spec.archetype,
    });
  }

  takeDamage(amount: number): boolean {
    if (!this.active || !this.alive) return false;
    const effective = this.shieldActive ? amount * 0.55 : amount;
    this.hp = Math.max(0, this.hp - effective);
    this.hitFlash = 0.1;

    const pct = this.hp / this.maxHp;
    if (this.phase === 1 && pct <= 0.66) {
      this.phase = 2;
      this.shieldActive = true;
      eventBus.emit('boss:phase', { phase: 2, name: this.name });
      eventBus.emit('audio:play', { key: 'boss_roar', volume: 0.9, pitch: 1.15 });
    } else if (this.phase === 2 && pct <= 0.33) {
      this.phase = 3;
      this.shieldActive = false;
      eventBus.emit('boss:phase', { phase: 3, name: this.name });
      eventBus.emit('audio:play', { key: 'boss_roar', volume: 1.0, pitch: 1.25 });
    }

    eventBus.emit('boss:damaged', { hp: this.hp, maxHp: this.maxHp, phase: this.phase });

    if (this.hp <= 0) {
      this.alive = false;
      this.active = false;
      if (this.rig) this.rig.root.visible = false;
      this.clearZones();
      return true;
    }
    return false;
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    onPlayerHit: (dmg: number, x: number, z: number) => void,
    onSummonMinions: (x: number, z: number, count: number) => void,
    onExplosionFx: (x: number, y: number, z: number, r: number, color: number) => void
  ): void {
    if (!this.active || !this.alive || !this.rig || !this.spec) return;
    this.animTime += dt * (this.phase === 3 ? 3.8 : 2.5);

    // Strafe boss smoothly
    this.x = Math.sin(this.animTime * 0.45) * 3.1;
    this.rig.root.position.set(this.x, Math.abs(Math.sin(this.animTime * 1.4)) * 0.25, this.z);
    this.rig.leftArm.rotation.x = Math.sin(this.animTime) * 0.35;
    this.rig.rightArm.rotation.x = -Math.sin(this.animTime) * 0.35;
    this.rig.core.rotation.y += dt * 3.2;

    const shieldMat = this.rig.shieldDome.material as THREE.MeshBasicMaterial;
    shieldMat.opacity += ((this.shieldActive ? 0.38 : 0.0) - shieldMat.opacity) * Math.min(1, dt * 6);
    this.rig.shieldDome.rotation.y += dt * 1.6;

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      this.rig.core.scale.setScalar(1.25);
    } else {
      this.rig.core.scale.setScalar(1.0);
    }

    // Telegraphed attacks
    this.attackTimer -= dt;
    if (this.attackTimer <= 0 && Math.abs(this.z - playerZ) < 42) {
      this.attackTimer = this.phase === 3 ? 1.55 : this.phase === 2 ? 2.15 : 2.8;
      const zoneCount = this.phase === 3 ? 3 : this.phase === 2 ? 2 : 1;
      for (let i = 0; i < zoneCount; i++) {
        const zx = i === 0 ? playerX : (Math.random() - 0.5) * 7.8;
        const zz = playerZ + (Math.random() - 0.5) * 3.5;
        this.spawnDangerZone(zx, zz, 2.35, 1.35, this.damage * (this.phase === 3 ? 1.25 : 1.0));
      }
    }

    // Summon minions occasionally
    this.summonTimer -= dt;
    if (this.summonTimer <= 0 && Math.abs(this.z - playerZ) < 42) {
      this.summonTimer = this.phase === 3 ? 6.5 : 8.5;
      onSummonMinions(this.x, this.z + 5.5, this.phase === 3 ? 6 : 4);
    }

    // Update danger zones
    for (let i = this.dangerZones.length - 1; i >= 0; i--) {
      const dz = this.dangerZones[i];
      dz.timer -= dt;
      const p = 1 - Math.max(0, dz.timer / dz.maxTimer);
      dz.mesh.scale.setScalar(0.35 + p * 0.65);
      (dz.mesh.material as THREE.MeshBasicMaterial).opacity = 0.25 + p * 0.6;

      if (dz.timer <= 0) {
        onExplosionFx(dz.x, 0.3, dz.z, dz.radius * 1.4, this.spec.secondaryColor);
        eventBus.emit('audio:play', { key: 'explosion', volume: 0.75 });
        const dx = playerX - dz.x;
        const dzz = playerZ - dz.z;
        if (dx * dx + dzz * dzz <= (dz.radius + 1.1) * (dz.radius + 1.1)) {
          onPlayerHit(dz.damage, dz.x, dz.z);
        }
        this.zonesGroup.remove(dz.mesh);
        dz.mesh.geometry.dispose();
        (dz.mesh.material as THREE.Material).dispose();
        this.dangerZones.splice(i, 1);
      }
    }
  }

  private spawnDangerZone(x: number, z: number, radius: number, duration: number, damage: number): void {
    const geo = new THREE.CircleGeometry(radius, 22);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.14, z);
    this.zonesGroup.add(mesh);
    this.dangerZones.push({ mesh, x, z, radius, timer: duration, maxTimer: duration, damage });
  }

  clearZones(): void {
    for (const dz of this.dangerZones) {
      this.zonesGroup.remove(dz.mesh);
      dz.mesh.geometry.dispose();
      (dz.mesh.material as THREE.Material).dispose();
    }
    this.dangerZones = [];
  }

  clear(): void {
    this.active = false;
    this.alive = false;
    this.clearZones();
    if (this.rig) {
      this.root.remove(this.rig.root);
      this.rig = null;
    }
  }
}
