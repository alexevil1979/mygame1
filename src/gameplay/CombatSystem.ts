import * as THREE from 'three';
import { eventBus } from '../core/EventBus';
import { UNIT_MAP, type UnitId } from '../data/units';
import { economySystem } from '../systems/EconomySystem';
import type { ArmySystem } from './ArmySystem';
import type { BossSystem } from './BossSystem';
import type { ActiveEnemySquad, ActiveGate, ActiveStructure, TrackWorld } from './TrackBuilder';
import type { EffectsManager } from '../effects/EffectsManager';

interface Projectile {
  active: boolean;
  isPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  splashRadius: number;
  life: number;
  gravity: number;
  homing: boolean;
  piercing: boolean;
  color: number;
  scale: number;
}

export class CombatSystem {
  private mesh: THREE.InstancedMesh;
  private maxProjectiles = 240;
  private projectiles: Projectile[] = [];
  private unitFireTimers: Record<UnitId, number> = {
    infantry: 0,
    marksman: 0,
    vanguard: 0,
    tank: 0,
    artillery: 0,
    rocketeer: 0,
    mech: 0,
    airsupport: 0,
  };
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  damageDealt = 0;
  enemiesKilled = 0;
  abilityCharge = 100; // 0..100
  abilityCooldown = 0;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.SphereGeometry(0.22, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxProjectiles);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < this.maxProjectiles; i++) {
      this.projectiles.push({
        active: false,
        isPlayer: true,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        damage: 0,
        splashRadius: 0,
        life: 0,
        gravity: 0,
        homing: false,
        piercing: false,
        color: 0xffffff,
        scale: 1,
      });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    scene.add(this.mesh);
  }

  reset(): void {
    this.damageDealt = 0;
    this.enemiesKilled = 0;
    this.abilityCharge = 100;
    this.abilityCooldown = 0;
    for (const p of this.projectiles) p.active = false;
    this.mesh.count = 0;
  }

  triggerSpecialAbility(army: ArmySystem, track: TrackWorld, boss: BossSystem, fx: EffectsManager): boolean {
    if (this.abilityCharge < 100 || army.getTotalCount() <= 0) return false;
    this.abilityCharge = 0;
    this.abilityCooldown = 12;

    const abilityPower = economySystem.getComputedStats().abilityPowerMultiplier;
    const strikeDamage = (240 + army.getArmyPower() * 2.2) * abilityPower;

    army.addBuff('shield', 'ЩИТ ОРБИТЫ', '🛡️', '#38bdf8', 5.5);
    eventBus.emit('audio:play', { key: 'ability', volume: 1 });

    // Strike ahead of army
    const strikeZ = army.anchorZ - 16;
    for (let i = 0; i < 4; i++) {
      const sx = (i - 1.5) * 2.2;
      fx.spawnExplosion(sx, 0.5, strikeZ + (Math.random() - 0.5) * 8, 4.4, 0x38bdf8);
    }

    for (const sq of track.enemies) {
      if (!sq.alive) continue;
      if (Math.abs(sq.z - army.anchorZ) < 42) {
        this.damageEnemySquad(sq, strikeDamage, fx, army);
      }
    }
    for (const st of track.structures) {
      if (!st.alive || (st.kind !== 'wall' && st.kind !== 'tower' && st.kind !== 'cage')) continue;
      if (Math.abs(st.z - army.anchorZ) < 42) {
        this.damageStructure(st, strikeDamage * 0.75, army, fx);
      }
    }
    if (boss.active && boss.alive && Math.abs(boss.z - army.anchorZ) < 48) {
      const killed = boss.takeDamage(strikeDamage * 0.9);
      this.damageDealt += strikeDamage * 0.9;
      eventBus.emit('fx:text', { text: `-${Math.round(strikeDamage * 0.9)}☄️`, x: boss.x, y: 4.5, z: boss.z, color: '#38bdf8', size: 22 });
      if (killed) {
        fx.spawnExplosion(boss.x, 2, boss.z, 7.5, 0xfbbf24);
      }
    }
    return true;
  }

  private spawnProjectile(spec: Omit<Projectile, 'active'>): void {
    for (let i = 0; i < this.maxProjectiles; i++) {
      const p = this.projectiles[i];
      if (!p.active) {
        Object.assign(p, spec, { active: true });
        this.tmpColor.setHex(spec.color);
        this.mesh.setColorAt(i, this.tmpColor);
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
        return;
      }
    }
  }

  private findNearestTarget(
    x: number,
    z: number,
    maxRange: number,
    track: TrackWorld,
    boss: BossSystem
  ): { x: number; y: number; z: number } | null {
    let bestDist = maxRange * maxRange;
    let best: { x: number; y: number; z: number } | null = null;

    if (boss.active && boss.alive) {
      const dz = z - boss.z;
      if (dz > -4 && dz < maxRange) {
        const d2 = (boss.x - x) ** 2 + dz * dz;
        if (d2 < bestDist) {
          bestDist = d2;
          best = { x: boss.x, y: 2.2, z: boss.z };
        }
      }
    }

    for (const sq of track.enemies) {
      if (!sq.alive || sq.count <= 0) continue;
      const dz = z - sq.z;
      if (dz < -5 || dz > maxRange) continue;
      const d2 = (sq.x - x) ** 2 + dz * dz;
      if (d2 < bestDist) {
        bestDist = d2;
        best = { x: sq.x, y: 1.0, z: sq.z };
      }
    }

    for (const st of track.structures) {
      if (!st.alive || (st.kind !== 'cage' && st.kind !== 'wall' && st.kind !== 'tower')) continue;
      const dz = z - st.z;
      if (dz < -2 || dz > maxRange) continue;
      const d2 = (st.x - x) ** 2 + dz * dz;
      if (d2 < bestDist) {
        bestDist = d2;
        best = { x: st.x, y: 1.5, z: st.z };
      }
    }

    // Shootable evolving gates
    for (const g of track.gates) {
      if (g.triggered || !g.spec.shootable) continue;
      const dz = z - g.z;
      if (dz < 1 || dz > maxRange * 0.85) continue;
      const d2 = (g.x - x) ** 2 + dz * dz;
      if (d2 < bestDist) {
        bestDist = d2;
        best = { x: g.x, y: 1.6, z: g.z };
      }
    }

    return best;
  }

  update(
    dt: number,
    army: ArmySystem,
    track: TrackWorld,
    boss: BossSystem,
    fx: EffectsManager,
    onBossKilled: () => void,
    onRunGold: (amount: number) => void
  ): void {
    // Recharge special ability
    if (this.abilityCharge < 100) {
      this.abilityCharge = Math.min(100, this.abilityCharge + dt * 8.5);
      this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    }
    eventBus.emit('ability:state', {
      charge: this.abilityCharge,
      ready: this.abilityCharge >= 100,
      cooldown: this.abilityCooldown,
    });

    const fireBuff = army.getFireRateBuffMult();
    const unitIds: UnitId[] = ['infantry', 'marksman', 'vanguard', 'tank', 'artillery', 'rocketeer', 'mech', 'airsupport'];

    // Player auto-fire
    for (const uid of unitIds) {
      const count = army.counts[uid];
      if (count <= 0) continue;
      const eff = economySystem.getUnitEffectiveStats(uid);
      this.unitFireTimers[uid] -= dt * fireBuff;

      if (this.unitFireTimers[uid] <= 0) {
        const volleys = Math.min(uid === 'infantry' ? 4 : 3, Math.max(1, Math.ceil(Math.sqrt(count) * 0.55)));
        const dmgPerShot = (eff.damage * count) / volleys;
        this.unitFireTimers[uid] = 1 / eff.fireRate;

        const target = this.findNearestTarget(army.anchorX, army.anchorZ, eff.range, track, boss);
        if (!target && uid !== 'infantry') continue;

        const tPos = target ?? { x: army.anchorX, y: 1.0, z: army.anchorZ - eff.range * 0.75 };
        for (let v = 0; v < volleys; v++) {
          const sx = army.anchorX + (Math.random() - 0.5) * Math.min(3.8, army.getFormationRadius() * 1.1);
          const sz = army.anchorZ - 0.6;
          const sy = uid === 'airsupport' ? 3.5 : 1.05;

          const dx = tPos.x - sx + (Math.random() - 0.5) * 0.9;
          const dy = tPos.y - sy;
          const dz = tPos.z - sz;
          const dist = Math.max(0.1, Math.hypot(dx, dy, dz));
          const spd = eff.projectileSpeed;

          this.spawnProjectile({
            isPlayer: true,
            x: sx,
            y: sy,
            z: sz,
            vx: (dx / dist) * spd,
            vy: uid === 'artillery' ? 14 : (dy / dist) * spd,
            vz: (dz / dist) * spd,
            damage: dmgPerShot,
            splashRadius: eff.splashRadius,
            life: uid === 'artillery' ? 2.1 : 1.35,
            gravity: uid === 'artillery' ? 18 : 0,
            homing: uid === 'rocketeer',
            piercing: uid === 'marksman',
            color:
              uid === 'marksman'
                ? 0x38bdf8
                : uid === 'tank'
                  ? 0xfacc15
                  : uid === 'artillery'
                    ? 0xf97316
                    : uid === 'rocketeer'
                      ? 0xf43f5e
                      : uid === 'mech'
                        ? 0x2dd4bf
                        : uid === 'airsupport'
                          ? 0xfef08a
                          : 0x60a5fa,
            scale: uid === 'tank' || uid === 'artillery' ? 1.65 : uid === 'mech' || uid === 'rocketeer' ? 1.35 : 0.9,
          });
        }

        if (target) {
          fx.spawnMuzzleFlash(army.anchorX + (Math.random() - 0.5) * Math.min(3.2, army.getFormationRadius() * 0.95), 1.05, army.anchorZ - 1.25, uid === 'tank' || uid === 'artillery' ? 3.4 : 2.35);
          eventBus.emit('audio:play', {
            key: uid === 'tank' || uid === 'artillery' ? 'cannon' : uid === 'marksman' ? 'sniper' : 'shoot',
            volume: 0.35,
            pitch: 0.92 + Math.random() * 0.16,
          });
        }
      }
    }

    // Enemy towers & shooter squads fire back
    for (const st of track.structures) {
      if (!st.alive || st.kind !== 'tower') continue;
      if (Math.abs(st.z - army.anchorZ) > 34) continue;
      st.fireTimer = (st.fireTimer ?? 1.2) - dt;
      if (st.fireTimer <= 0) {
        st.fireTimer = 1.65;
        const dx = army.anchorX - st.x;
        const dz = army.anchorZ - st.z;
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        this.spawnProjectile({
          isPlayer: false,
          x: st.x,
          y: 3.8,
          z: st.z,
          vx: (dx / dist) * 20,
          vy: -2.2,
          vz: (dz / dist) * 20,
          damage: 22,
          splashRadius: 0,
          life: 2.0,
          gravity: 0,
          homing: false,
          piercing: false,
          color: 0xef4444,
          scale: 1.45,
        });
      }
    }

    for (const sq of track.enemies) {
      if (!sq.alive || (sq.kind !== 'shooter' && sq.kind !== 'tank')) continue;
      if (Math.abs(sq.z - army.anchorZ) > 30) continue;
      sq.fireTimer -= dt;
      if (sq.fireTimer <= 0) {
        sq.fireTimer = sq.kind === 'tank' ? 2.2 : 1.7;
        const dx = army.anchorX - sq.x;
        const dz = army.anchorZ - sq.z;
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        this.spawnProjectile({
          isPlayer: false,
          x: sq.x,
          y: 1.1,
          z: sq.z,
          vx: (dx / dist) * 22,
          vy: 0,
          vz: (dz / dist) * 22,
          damage: sq.kind === 'tank' ? 26 : 12 + sq.count * 0.8,
          splashRadius: 0,
          life: 1.8,
          gravity: 0,
          homing: false,
          piercing: false,
          color: 0xf43f5e,
          scale: 1.15,
        });
      }
    }

    // Integrate & resolve projectiles
    let activeRendered = 0;
    for (let i = 0; i < this.maxProjectiles; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      if (p.homing && p.isPlayer) {
        const tgt = this.findNearestTarget(p.x, p.z, 36, track, boss);
        if (tgt) {
          const dx = tgt.x - p.x;
          const dz = tgt.z - p.z;
          const d = Math.max(0.1, Math.hypot(dx, dz));
          p.vx += ((dx / d) * 40 - p.vx) * Math.min(1, dt * 6);
          p.vz += ((dz / d) * 40 - p.vz) * Math.min(1, dt * 6);
        }
      }

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      let hit = false;

      if (p.isPlayer) {
        // Boss hit
        if (boss.active && boss.alive && Math.abs(p.x - boss.x) < 3.4 && Math.abs(p.z - boss.z) < 3.4) {
          this.damageDealt += p.damage;
          const killed = boss.takeDamage(p.damage);
          fx.spawnBurst(p.x, Math.max(0.8, p.y), p.z, p.color, 4, 5, 0.75);
          if (killed) onBossKilled();
          hit = true;
        }

        // Enemy squad hit
        if (!hit) {
          for (const sq of track.enemies) {
            if (!sq.alive || sq.count <= 0) continue;
            const r = Math.min(3.5, 1.3 + Math.sqrt(sq.count) * 0.4);
            if ((p.x - sq.x) ** 2 + (p.z - sq.z) ** 2 <= r * r) {
              const gold = this.damageEnemySquad(sq, p.damage, fx, army);
              if (gold > 0) onRunGold(gold);
              if (p.splashRadius > 0) {
                fx.spawnExplosion(p.x, 0.4, p.z, p.splashRadius, p.color);
                for (const other of track.enemies) {
                  if (!other.alive || other === sq) continue;
                  if ((p.x - other.x) ** 2 + (p.z - other.z) ** 2 <= p.splashRadius * p.splashRadius) {
                    const g2 = this.damageEnemySquad(other, p.damage * 0.55, fx, army);
                    if (g2 > 0) onRunGold(g2);
                  }
                }
              } else {
                fx.spawnBurst(p.x, 1.0, p.z, p.color, 3, 4.5, 0.65);
              }
              if (!p.piercing) hit = true;
              break;
            }
          }
        }

        // Structure hit (cage/wall/tower)
        if (!hit) {
          for (const st of track.structures) {
            if (!st.alive || (st.kind !== 'cage' && st.kind !== 'wall' && st.kind !== 'tower')) continue;
            if (Math.abs(p.x - st.x) < st.halfW + 0.4 && Math.abs(p.z - st.z) < st.halfD + 0.5) {
              const gold = this.damageStructure(st, p.damage, army, fx);
              if (gold > 0) onRunGold(gold);
              fx.spawnBurst(p.x, 1.2, p.z, p.color, 3, 4, 0.65);
              hit = true;
              break;
            }
          }
        }

        // Shootable gate upgrade
        if (!hit) {
          for (const g of track.gates) {
            if (g.triggered || !g.spec.shootable) continue;
            if (Math.abs(p.x - g.x) < g.halfW && Math.abs(p.z - g.z) < 0.75) {
              this.chargeShootableGate(g, p.damage, track);
              hit = true;
              break;
            }
          }
        }
      } else {
        // Enemy projectile hits player army
        const pr = army.getFormationRadius() * 0.75;
        if ((p.x - army.anchorX) ** 2 + (p.z - army.anchorZ) ** 2 <= pr * pr) {
          army.applyDamage(p.damage);
          fx.spawnBurst(p.x, 0.8, p.z, 0xef4444, 4, 5, 0.7);
          hit = true;
        }
      }

      if (hit || p.y < 0.05) {
        if (p.splashRadius > 0 && p.y < 0.1) {
          fx.spawnExplosion(p.x, 0.3, p.z, p.splashRadius, p.color);
          for (const sq of track.enemies) {
            if (!sq.alive) continue;
            if ((p.x - sq.x) ** 2 + (p.z - sq.z) ** 2 <= p.splashRadius * p.splashRadius) {
              const g2 = this.damageEnemySquad(sq, p.damage * 0.8, fx, army);
              if (g2 > 0) onRunGold(g2);
            }
          }
          if (boss.active && boss.alive && (p.x - boss.x) ** 2 + (p.z - boss.z) ** 2 <= (p.splashRadius + 2.5) ** 2) {
            if (boss.takeDamage(p.damage * 0.85)) onBossKilled();
          }
        }
        p.active = false;
        continue;
      }

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.setScalar(p.scale);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(activeRendered, this.dummy.matrix);
      this.mesh.setColorAt(activeRendered, this.tmpColor.setHex(p.color));
      activeRendered++;
    }

    this.mesh.count = activeRendered;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  private damageEnemySquad(sq: ActiveEnemySquad, dmg: number, fx: EffectsManager, _army: ArmySystem): number {
    this.damageDealt += dmg;
    sq.hpBuffer += dmg;
    let goldEarned = 0;

    while (sq.hpBuffer >= sq.unitHp && sq.count > 0) {
      sq.hpBuffer -= sq.unitHp;
      sq.count -= 1;
      this.enemiesKilled += 1;
      this.abilityCharge = Math.min(100, this.abilityCharge + 2.4);
      const reward = sq.kind === 'tank' ? 28 : sq.kind === 'brute' ? 14 : 7;
      goldEarned += reward;
      eventBus.emit('enemy:killed', { type: sq.kind, rewardGold: reward, x: sq.x, y: 1, z: sq.z });
    }

    if (sq.count <= 0) {
      sq.alive = false;
      fx.spawnExplosion(sq.x, 0.5, sq.z, sq.kind === 'tank' ? 3.5 : 2.1, 0xef4444);
      eventBus.emit('audio:play', { key: 'explosion', volume: 0.45 });
      goldEarned += sq.rewardGold;
    }
    return goldEarned;
  }

  private damageStructure(st: ActiveStructure, dmg: number, army: ArmySystem, fx: EffectsManager): number {
    this.damageDealt += dmg;
    st.hp -= dmg;
    if (st.hp <= 0) {
      st.alive = false;
      fx.spawnExplosion(st.x, 1.2, st.z, 3.0, st.kind === 'cage' ? 0x38bdf8 : 0xf97316);
      eventBus.emit('audio:play', { key: st.kind === 'cage' ? 'rescue' : 'explosion', volume: 0.85 });

      if (st.kind === 'cage') {
        army.addSmartReinforcements(st.rewardAmount);
        eventBus.emit('fx:text', { text: `+${st.rewardAmount} СПАСЕНО!`, x: st.x, y: 2.5, z: st.z, color: '#38bdf8', size: 20 });
        return 45;
      } else if (st.kind === 'tower') {
        this.enemiesKilled += 3;
        eventBus.emit('fx:text', { text: `+${st.rewardAmount * 20}💰`, x: st.x, y: 2.5, z: st.z, color: '#facc15', size: 19 });
        return st.rewardAmount * 20;
      } else if (st.kind === 'wall') {
        eventBus.emit('fx:text', { text: 'ПРОЛОМ!', x: st.x, y: 2.5, z: st.z, color: '#fb923c', size: 19 });
        return 30;
      }
    }
    return 0;
  }

  private chargeShootableGate(gate: ActiveGate, dmg: number, track: TrackWorld): void {
    gate.shotAccum += dmg;
    if (gate.shotAccum >= 18) {
      gate.shotAccum -= 18;
      if (gate.spec.op === 'add') {
        gate.spec.value = Math.min(100, gate.spec.value + 1);
      } else if (gate.spec.op === 'sub') {
        gate.spec.value -= 1;
        if (gate.spec.value <= 0) {
          gate.spec.op = 'add';
          gate.spec.value = 1;
        }
      } else if (gate.spec.op === 'mul') {
        gate.spec.value = Math.min(10, gate.spec.value + 1);
      }
      track.refreshGateLabel(gate);
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
