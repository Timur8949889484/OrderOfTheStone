import { inventoryStore } from "./inventoryStore";

export const MAX_HEALTH = 20;
export const REGEN_INTERVAL_MS = 4000;
export const REGEN_DELAY_AFTER_DAMAGE_MS = 4000;

type HealthListener = () => void;

class HealthStore {
  public hp: number = MAX_HEALTH;
  public maxHp: number = MAX_HEALTH;
  public isDead: boolean = false;
  public lastDamageTime: number = 0;

  private lastRegenTime: number = 0;
  private listeners = new Set<HealthListener>();

  init(initialHp: number = MAX_HEALTH) {
    const clamped = Math.max(0, Math.min(this.maxHp, Math.round(initialHp)));
    this.hp = clamped;
    this.isDead = this.hp <= 0;
    this.lastDamageTime = 0;
    this.lastRegenTime = performance.now();
    this.notify();
  }

  takeDamage(amount: number): boolean {
    if (this.isDead || amount <= 0) return false;

    const defensePercent = inventoryStore.getArmorDefensePercent();
    const reducedAmount = amount * (1 - defensePercent / 100);
    const dmg = Math.max(1, Math.round(reducedAmount));
    const now = performance.now();

    this.hp = Math.max(0, this.hp - dmg);
    this.lastDamageTime = now;
    this.lastRegenTime = now;

    if (this.hp <= 0) {
      this.hp = 0;
      this.isDead = true;
    }

    this.notify();
    return true;
  }

  heal(amount: number) {
    if (this.isDead || amount <= 0 || this.hp >= this.maxHp) return;

    this.hp = Math.min(this.maxHp, this.hp + Math.round(amount));
    this.notify();
  }

  respawn() {
    this.hp = this.maxHp;
    this.isDead = false;
    this.lastDamageTime = 0;
    this.lastRegenTime = performance.now();
    this.notify();
  }

  tickRegen(now: number = performance.now()) {
    if (this.isDead || this.hp >= this.maxHp) return;

    if (
      now - this.lastDamageTime >= REGEN_DELAY_AFTER_DAMAGE_MS &&
      now - this.lastRegenTime >= REGEN_INTERVAL_MS
    ) {
      this.lastRegenTime = now;
      this.heal(1);
    }
  }

  subscribe(listener: HealthListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const healthStore = new HealthStore();
