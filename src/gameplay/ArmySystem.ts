import * as THREE from 'three';
import { eventBus } from '../core/EventBus';
import { UNITS, UNIT_MAP, type UnitId } from '../data/units';
import { createUnitRig, disposeRig, finalizeRig, setRigInstance, type InstancedRig } from '../rendering/UnitModels';
import { createCrowdBubbleTexture } from '../rendering/ProceduralTextures';
import { economySystem } from '../systems/EconomySystem';
import { saveSystem } from '../systems/SaveSystem';

export interface ActiveBuff {
  id: string;
  label: string;
  icon: string;
  color: string;
  remaining: number;
  duration: number;
}

export interface VisualUnitSlot {
  unitId: UnitId;
  x: number;
  y: number;
  z: number;
  recoil: number;
}

export class ArmySystem {
  group = new THREE.Group();
  counts: Record<UnitId, number> = {
    infantry: 0,
    marksman: 0,
    vanguard: 0,
    tank: 0,
    artillery: 0,
    rocketeer: 0,
    mech: 0,
    airsupport: 0,
  };
  rigs = new Map<UnitId, InstancedRig>();
  visualSlots: VisualUnitSlot[] = [];
  shieldDomeMesh: THREE.Mesh;

  anchorX = 0;
  anchorZ = 0;
  splitActive = false;
  peakArmy = 0;
  animTime = 0;
  buffs: ActiveBuff[] = [];
  private buffEmitTimer = 0;
  private damageBuffer = 0;
  private bubbleSprite: THREE.Sprite;
  private lastBubbleCount = -1;

  constructor(maxQualityCap = 180) {
    for (const u of UNITS) {
      const cap = Math.min(u.visualCap, Math.max(8, Math.round(maxQualityCap * (u.visualCap / 180))));
      const rig = createUnitRig(u.id, Math.max(u.id === 'infantry' ? 60 : 8, cap), u.id !== 'airsupport');
      this.rigs.set(u.id, rig);
      this.group.add(rig.group);
    }

    this.shieldDomeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 22, 16),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.0,
        wireframe: true,
        depthWrite: false,
      })
    );
    this.shieldDomeMesh.position.y = 1.2;
    this.group.add(this.shieldDomeMesh);

    const bubbleTex = createCrowdBubbleTexture('4', false);
    this.bubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: bubbleTex, transparent: true, depthTest: false, toneMapped: false })
    );
    this.bubbleSprite.renderOrder = 20;
    this.bubbleSprite.scale.set(2.85, 1.56, 1);
    this.bubbleSprite.position.set(0, 3.1, 0);
    this.group.add(this.bubbleSprite);
  }

  resetCounts(initialTotal: number, customPreset?: Partial<Record<UnitId, number>>): void {
    for (const u of UNITS) this.counts[u.id] = 0;
    this.buffs = [];
    this.damageBuffer = 0;
    this.splitActive = false;

    if (customPreset) {
      for (const u of UNITS) {
        const val = Math.max(0, Math.floor(customPreset[u.id] ?? 0));
        this.counts[u.id] = val;
      }
      if (this.getTotalCount() <= 0) this.counts.infantry = 8;
    } else {
      const deployed = saveSystem.data.deployedUnits.filter((u) => saveSystem.data.unlockedUnits.includes(u));
      if (deployed.length === 0) deployed.push('infantry');
      const total = Math.max(1, Math.floor(initialTotal));
      // Guarantee infantry foundation while blending unlocked unit classes
      if (deployed.length === 1) {
        this.counts[deployed[0]] = total;
      } else {
        let remaining = total;
        for (let i = deployed.length - 1; i >= 1; i--) {
          const uid = deployed[i];
          const share = uid === 'mech' || uid === 'airsupport' ? Math.floor(total * 0.08) : uid === 'tank' || uid === 'artillery' || uid === 'rocketeer' ? Math.floor(total * 0.12) : Math.floor(total * 0.22);
          const count = Math.max(1, Math.min(remaining - 1, share));
          if (remaining > 1) {
            this.counts[uid] = count;
            remaining -= count;
          }
        }
        this.counts[deployed[0]] = Math.max(1, remaining);
      }
    }

    this.peakArmy = this.getTotalCount();
    this.emitChanged();
  }

  getTotalCount(): number {
    let sum = 0;
    for (const u of UNITS) sum += this.counts[u.id];
    return sum;
  }

  getArmyPower(): number {
    let power = 0;
    for (const u of UNITS) {
      const c = this.counts[u.id];
      if (c <= 0) continue;
      const lvl = saveSystem.data.unitLevels[u.id] ?? 1;
      power += c * u.powerWeight * (1 + (lvl - 1) * 0.22);
    }
    return Math.round(power * economySystem.getComputedStats().damageMultiplier);
  }

  getFormationRadius(): number {
    const t = this.getTotalCount();
    return Math.min(4.2, 1.0 + Math.sqrt(Math.max(1, t)) * 0.26);
  }

  addUnits(unitId: UnitId, amount: number): void {
    const n = Math.max(0, Math.round(amount));
    if (n <= 0) return;
    this.counts[unitId] = Math.min(999, this.counts[unitId] + n);
    this.peakArmy = Math.max(this.peakArmy, this.getTotalCount());
    this.emitChanged();
  }

  addSmartReinforcements(amount: number): void {
    const n = Math.max(0, Math.round(amount));
    if (n <= 0) return;
    const bonusMult = economySystem.getComputedStats().bonusEfficiency;
    const scaled = Math.max(1, Math.round(n * bonusMult));
    const deployed = saveSystem.data.deployedUnits.filter((u) => saveSystem.data.unlockedUnits.includes(u));
    if (deployed.length === 0) deployed.push('infantry');

    // Add mostly infantry/marksmen plus occasional specialists
    for (let i = 0; i < scaled; i++) {
      if (i > 0 && i % 11 === 0 && deployed.some((u) => UNIT_MAP[u].rarity === 'legendary')) {
        const leg = deployed.find((u) => UNIT_MAP[u].rarity === 'legendary')!;
        this.counts[leg] = Math.min(99, this.counts[leg] + 1);
      } else if (i > 0 && i % 7 === 0 && deployed.some((u) => UNIT_MAP[u].rarity === 'epic')) {
        const epic = deployed.find((u) => UNIT_MAP[u].rarity === 'epic')!;
        this.counts[epic] = Math.min(120, this.counts[epic] + 1);
      } else if (i > 0 && i % 5 === 0 && deployed.some((u) => UNIT_MAP[u].rarity === 'rare')) {
        const rare = deployed.find((u) => UNIT_MAP[u].rarity === 'rare')!;
        this.counts[rare] = Math.min(180, this.counts[rare] + 1);
      } else {
        const primary = deployed.includes('infantry') ? 'infantry' : deployed[0];
        this.counts[primary] = Math.min(999, this.counts[primary] + 1);
      }
    }
    this.peakArmy = Math.max(this.peakArmy, this.getTotalCount());
    this.emitChanged();
  }

  multiplyArmy(factor: number): number {
    const before = this.getTotalCount();
    const f = Math.max(1, factor);
    for (const u of UNITS) {
      if (this.counts[u.id] > 0) {
        const cap = u.id === 'mech' || u.id === 'airsupport' ? 40 : u.id === 'tank' || u.id === 'artillery' || u.id === 'rocketeer' ? 60 : 999;
        this.counts[u.id] = Math.min(cap, Math.round(this.counts[u.id] * f));
      }
    }
    const after = this.getTotalCount();
    this.peakArmy = Math.max(this.peakArmy, after);
    this.emitChanged();
    return after - before;
  }

  divideArmy(divisor: number): number {
    const before = this.getTotalCount();
    const d = Math.max(1.2, divisor);
    for (const u of UNITS) {
      if (this.counts[u.id] > 0) {
        this.counts[u.id] = Math.floor(this.counts[u.id] / d);
      }
    }
    if (this.getTotalCount() === 0 && before > 0) this.counts.infantry = 1;
    this.emitChanged();
    return this.getTotalCount() - before;
  }

  applyDamage(rawDamage: number): number {
    if (rawDamage <= 0) return 0;
    const stats = economySystem.getComputedStats();
    const hasShield = this.hasBuff('shield');
    const vanguardAbsorb = this.counts.vanguard > 0 ? Math.min(0.28, this.counts.vanguard * 0.025) : 0;
    const reduced = rawDamage * (1 - stats.damageReduction) * (1 - vanguardAbsorb) * (hasShield ? 0.3 : 1.0);

    this.damageBuffer += reduced;
    const avgHp = 26 * stats.healthMultiplier;
    let casualties = 0;

    // Remove weakest frontline units first (infantry -> marksman -> vanguard -> vehicles -> legendary)
    const lossOrder: UnitId[] = ['infantry', 'marksman', 'vanguard', 'tank', 'artillery', 'rocketeer', 'mech', 'airsupport'];
    while (this.damageBuffer >= avgHp && this.getTotalCount() > 0) {
      let picked: UnitId | null = null;
      for (const uid of lossOrder) {
        if (this.counts[uid] > 0) {
          picked = uid;
          break;
        }
      }
      if (!picked) break;
      const unitHp = economySystem.getUnitEffectiveStats(picked).hp;
      if (this.damageBuffer < unitHp * 0.85 && this.getTotalCount() > 1) break;
      this.damageBuffer -= Math.max(avgHp, unitHp * 0.85);
      this.counts[picked] -= 1;
      casualties++;
    }

    if (casualties > 0) this.emitChanged();
    return casualties;
  }

  removeFlatUnits(amount: number): number {
    const before = this.getTotalCount();
    let left = Math.max(0, Math.round(amount));
    const lossOrder: UnitId[] = ['infantry', 'marksman', 'vanguard', 'tank', 'artillery', 'rocketeer', 'mech', 'airsupport'];
    while (left > 0 && this.getTotalCount() > 0) {
      for (const uid of lossOrder) {
        if (this.counts[uid] > 0 && left > 0) {
          const take = Math.min(this.counts[uid], left);
          this.counts[uid] -= take;
          left -= take;
        }
      }
    }
    this.emitChanged();
    return this.getTotalCount() - before;
  }

  addBuff(id: string, label: string, icon: string, color: string, duration: number): void {
    const effDuration = duration * economySystem.getComputedStats().bonusEfficiency;
    const existing = this.buffs.find((b) => b.id === id);
    if (existing) {
      existing.remaining = Math.max(existing.remaining, effDuration);
      existing.duration = Math.max(existing.duration, effDuration);
    } else {
      this.buffs.push({ id, label, icon, color, remaining: effDuration, duration: effDuration });
    }
    eventBus.emit('buff:applied', { id, label, duration: effDuration, icon, color });
  }

  hasBuff(id: string): boolean {
    return this.buffs.some((b) => b.id === id && b.remaining > 0);
  }

  getFireRateBuffMult(): number {
    return this.hasBuff('overdrive') ? 1.8 : 1.0;
  }

  getSpeedBuffMult(): number {
    return this.hasBuff('speed') ? 1.45 : 1.0;
  }

  emitChanged(): void {
    eventBus.emit('army:changed', {
      counts: { ...this.counts },
      total: this.getTotalCount(),
      power: this.getArmyPower(),
      split: this.splitActive,
    });
  }

  update(dt: number, anchorX: number, anchorZ: number, marching = true): void {
    this.anchorX = anchorX;
    this.anchorZ = anchorZ;
    this.animTime += dt * (marching ? 11.5 : 3.2);

    // Update buffs
    for (let i = this.buffs.length - 1; i >= 0; i--) {
      this.buffs[i].remaining -= dt;
      if (this.buffs[i].remaining <= 0) {
        this.buffs.splice(i, 1);
      }
    }
    this.buffEmitTimer += dt;
    if (this.buffEmitTimer >= 0.1) {
      this.buffEmitTimer = 0;
      eventBus.emit('buff:tick', { buffs: this.buffs.map((b) => ({ ...b })) });
    }

    // Update shield aura dome
    const hasShield = this.hasBuff('shield');
    const shieldMat = this.shieldDomeMesh.material as THREE.MeshBasicMaterial;
    const targetOpacity = hasShield ? 0.34 : 0.0;
    shieldMat.opacity += (targetOpacity - shieldMat.opacity) * Math.min(1, dt * 8);
    this.shieldDomeMesh.position.set(anchorX, 1.25, anchorZ);
    const r = Math.max(1.8, this.getFormationRadius() * 0.92);
    this.shieldDomeMesh.scale.setScalar(r / 2.8);
    this.shieldDomeMesh.rotation.y += dt * 1.4;

    // Update floating 3D glossy blue speech-bubble counter over the crowd
    const total = this.getTotalCount();
    this.bubbleSprite.visible = total > 0;
    this.bubbleSprite.position.set(anchorX, 3.05 + Math.sin(this.animTime * 0.45) * 0.09, anchorZ - 0.55);
    if (total !== this.lastBubbleCount) {
      this.lastBubbleCount = total;
      const bMat = this.bubbleSprite.material as THREE.SpriteMaterial;
      bMat.map?.dispose();
      bMat.map = createCrowdBubbleTexture(`${total}`, false);
      bMat.needsUpdate = true;
    }

    // Layout instanced unit formation
    this.visualSlots.length = 0;
    const goldenAngle = 2.399963229728653;

    const placeGroup = (unitId: UnitId, startIdxOffset: number, rowBiasZ: number, spreadScale: number) => {
      const rig = this.rigs.get(unitId);
      if (!rig) return;
      const cfg = UNIT_MAP[unitId];
      const logical = this.counts[unitId];
      const visCount = Math.min(rig.maxCount, logical);

      for (let i = 0; i < visCount; i++) {
        let localX = 0;
        let localZ = 0;

        if (this.splitActive && unitId !== 'airsupport') {
          const branch = i % 2 === 0 ? -1 : 1;
          const idx = Math.floor(i / 2);
          const rad = Math.sqrt(idx + 0.5) * 0.62 * spreadScale;
          const ang = idx * goldenAngle + startIdxOffset;
          localX = branch * 2.55 + Math.cos(ang) * rad * 0.58;
          localZ = Math.sin(ang) * rad * 0.72 + rowBiasZ;
        } else {
          const rad = Math.sqrt(i + 0.35) * 0.68 * spreadScale;
          const ang = i * goldenAngle + startIdxOffset;
          localX = Math.cos(ang) * rad;
          localZ = Math.sin(ang) * rad * 0.75 + rowBiasZ;
        }

        const x = anchorX + localX;
        const z = anchorZ + localZ;
        const y = unitId === 'airsupport' ? Math.sin(this.animTime * 0.35 + i) * 0.35 : 0;
        const recoil = Math.max(0, Math.sin(this.animTime * 1.8 + i) * 0.25);

        setRigInstance(rig, i, x, y, z, 0, cfg.squadScale, this.animTime + i * 0.9, recoil);
        this.visualSlots.push({ unitId, x, y: unitId === 'airsupport' ? 3.5 : 0.9, z, recoil });
      }
      finalizeRig(rig, visCount);
    };

    placeGroup('vanguard', 0.1, -1.55, 1.05);
    placeGroup('mech', 0.8, -1.1, 1.35);
    placeGroup('infantry', 1.5, 0.0, 0.96);
    placeGroup('tank', 2.2, 0.55, 1.48);
    placeGroup('marksman', 2.9, 1.25, 1.05);
    placeGroup('artillery', 3.6, 1.85, 1.45);
    placeGroup('rocketeer', 4.3, 2.2, 1.42);
    placeGroup('airsupport', 5.0, -0.5, 1.55);
  }

  dispose(): void {
    for (const rig of this.rigs.values()) {
      disposeRig(rig);
    }
    this.rigs.clear();
    this.shieldDomeMesh.geometry.dispose();
    (this.shieldDomeMesh.material as THREE.Material).dispose();
    (this.bubbleSprite.material as THREE.SpriteMaterial).map?.dispose();
    (this.bubbleSprite.material as THREE.Material).dispose();
  }
}
