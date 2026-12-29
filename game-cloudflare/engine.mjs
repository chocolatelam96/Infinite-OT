// Extracted from the supplied original game; all fighter mechanics preserved.
export function createMatch(a,b) {
const W=1024,H=540,Z_MIN=290,Z_MAX=495,Z_TOLERANCE=32,GRAVITY=0.7;
let hitstopFrames=0,shakeTime=0,shakeMag=0,cutIn=null,projectiles=[],particles=[],floatingTexts=[],sounds=[];
const sfx=Object.fromEntries(['hit','heavy','wave','super','block','jump','armor','heal'].map(k=>[k,()=>sounds.push(k)]));
const CHARS = {
  cat: {
    id: "cat", name: "#07 阿設", title: "悲催設計師", hp: 620, spd: 5.0,
    s1: { name: "Final_v8 衝擊波", cost: 35, label: "Final_v8", projType: "tablet", color: "#4cc9f0" },
    s2: { name: "觸控筆・瘋狂改圖", cost: 45, label: "改圖!", color: "#ff5d8f", type: "flurry" },
    s3: { name: "三花炸毛・暴走", cost: 60, label: "唔好再改!", color: "#ff9f1c", type: "nova" }
  },
  panda: {
    id: "panda", name: "#11 阿熊", title: "夾心專案經理", hp: 680, spd: 4.8,
    s1: { name: "雙重奪命 Call", cost: 35, label: "喂!老細", projType: "phone", color: "#48cae4" },
    s2: { name: "趕死線衝刺", cost: 45, label: "Deadline!", color: "#f77f00", type: "dash" },
    s3: { name: "夾心崩潰爆發", cost: 60, label: "壓力爆煲!", color: "#e63946", type: "nova" }
  },
  alpaca: {
    id: "alpaca", name: "#12 阿駝", title: "笑面人事主管", hp: 650, spd: 4.6,
    s1: { name: "請假紙駁回！", cost: 35, label: "駁回!", projType: "leave", color: "#ff8fab", freeze: true },
    s2: { name: "笑面虎冷氣場", cost: 40, label: "凍呀!", color: "#90e0ef", type: "nova", freeze: true },
    s3: { name: "HR 終極面談", cost: 60, label: "入房傾!", color: "#fb6f92", type: "dash" }
  },
  lobster: {
    id: "lobster", name: "#16 蝦波士", title: "畫大餅 CEO", hp: 750, spd: 4.5,
    s1: { name: "明年一定加薪！", cost: 35, label: "未來大餅", projType: "pie", color: "#f4a261" },
    s2: { name: "金錶重鉗突進！", cost: 45, label: "夾爆你!", color: "#e76f51", type: "dash" },
    s3: { name: "全員 OT 震盪波！", cost: 60, label: "今晚OT!", color: "#ff3b30", type: "nova" }
  },
  lion: {
    id: "lion", name: "#17 獅主席", title: "集團主席", hp: 820, spd: 4.3, armorPassive: true,
    s1: { name: "顧全大局！", cost: 35, label: "大局茶浪", projType: "tea", color: "#ffd166" },
    s2: { name: "主席手杖重擊！", cost: 45, label: "震飛你!", color: "#f4a261", type: "nova" },
    s3: { name: "董事會威壓！", cost: 60, label: "散會!", color: "#e09f3e", type: "dash" }
  },
  chameleon: {
    id: "chameleon", name: "#19 阿隱", title: "職場老油條", hp: 600, spd: 5.5,
    s1: { name: "開會中！咪搵我", cost: 30, label: "開會中", projType: "folder", color: "#80ed99" },
    s2: { name: "融入牆壁", cost: 40, label: "搵我唔到!", color: "#a8dadc", type: "stealth" },
    s3: { name: "捲尾外賣補給", cost: 50, label: "飲啖茶!", color: "#52b788", type: "heal" }
  }
};

const DIFFS = {
  easy: { label: "簡單", color: "#80ed99", desc: "AI 75%HP・反應慢", hpMult: 0.75, mpRegen: 0.35, rageMpRegen: 0.5, armor: false, rageEnabled: false, dmgMult: 0.65, spdMult: 0.68, blockChance: 0.05, rageBlock: 0.1, cdBase: 65, cdRage: 55, cdMelee: 45, cdProj: 95, pieCount: 1, ragePieCount: 1 },
  normal: { label: "普通", color: "#3a86ff", desc: "AI 100%HP・適中挑戰", hpMult: 1.0, mpRegen: 0.55, rageMpRegen: 0.75, armor: false, rageEnabled: false, dmgMult: 0.85, spdMult: 0.82, blockChance: 0.14, rageBlock: 0.2, cdBase: 42, cdRage: 34, cdMelee: 34, cdProj: 80, pieCount: 1, ragePieCount: 1 },
  hard: { label: "困難", color: "#f77f00", desc: "AI 125%HP・出招霸體・半血狂暴", hpMult: 1.25, mpRegen: 0.8, rageMpRegen: 1.15, armor: true, rageEnabled: true, dmgMult: 1.0, spdMult: 0.96, blockChance: 0.26, rageBlock: 0.38, cdBase: 26, cdRage: 20, cdMelee: 26, cdProj: 68, pieCount: 1, ragePieCount: 2 },
  expert: { label: "專家", color: "#e63946", desc: "AI 155%HP・出招霸體・三連發", hpMult: 1.55, mpRegen: 1.0, rageMpRegen: 1.5, armor: true, rageEnabled: true, dmgMult: 1.15, spdMult: 1.1, blockChance: 0.34, rageBlock: 0.5, cdBase: 16, cdRage: 11, cdMelee: 22, cdProj: 56, pieCount: 1, ragePieCount: 3 },
  master: { label: "大師", color: "#f72585", desc: "AI 190%HP・全程狂暴・五連發", hpMult: 1.9, mpRegen: 1.35, rageMpRegen: 1.9, armor: true, rageEnabled: true, dmgMult: 1.3, spdMult: 1.25, blockChance: 0.48, rageBlock: 0.62, cdBase: 10, cdRage: 8, cdMelee: 16, cdProj: 40, pieCount: 3, ragePieCount: 5, startRage: true }
};

function spawnParticles(x, y, color, count, speed, type) {
  for (let i = 0; i < (count || 12); i++) {
    const a = Math.random() * Math.PI * 2, s = (Math.random() * 0.7 + 0.3) * (speed || 6);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 22 + Math.random() * 18, maxLife: 40, color, size: 3 + Math.random() * 5, type: type || "circle" });
  }
}
function triggerCutIn(text, sub, color) { cutIn = { text, sub, color, timer: 40, maxTimer: 40 }; sfx.super(); }

function Fighter(charId, isAI, x, facing, startRage) {
  const c = CHARS[charId];
  this.cfg = c;
  this.id = charId;
  this.name = c.name;
  this.title = c.title;
  this.isAI = isAI;
  this.x = x; this.y = 0; this.z = 400;
  this.vx = 0; this.vy = 0; this.vz = 0;
  this.facing = facing;
  this.maxHp = isAI ? Math.round(c.hp * currentDiff.hpMult) : c.hp;
  this.hp = this.maxHp;
  this.maxMp = 200; this.mp = 200;
  this.state = "idle"; this.stateTimer = 0;
  this.comboStep = 0; this.comboWindow = 0;
  this.hasDealtHit = false; this.running = false;
  this.hitCombo = 0; this.hitComboTimer = 0;
  this.aiCooldown = 24; this.multiHitCount = 0;
  this.rageMode = !!startRage;
  this.defendTimer = 0;
  this.freezeTimer = 0;
  this.stealthTimer = 0;
}

Fighter.prototype.shake = function(mag, time) { shakeMag = Math.max(shakeMag, mag); shakeTime = Math.max(shakeTime, time); };

Fighter.prototype.takeDamage = function(dmg, knockX, knockY, label, attacker, heavy, freeze) {
  if (this.state === "ko") return;
  if (this.stealthTimer > 0 && !heavy) {
    floatingTexts.push({ x: this.x, y: this.z - this.y - 105, text: "閃避!", color: "#a8dadc", life: 24, big: false });
    return;
  }
  if (this.state === "defend") {
    dmg = Math.round(dmg * 0.15); this.hp = Math.max(0, this.hp - dmg); this.vx = knockX * 0.25; if (this.hp === 0) { this.state = "ko"; this.stateTimer = 0; } sfx.block();
    spawnParticles(this.x + this.facing * 20, this.z - this.y - 50, "#4fc3f7", 6, 4);
    floatingTexts.push({ x: this.x, y: this.z - this.y - 105, text: "擋格!", color: "#4fc3f7", life: 28, big: false });
    return;
  }
  const hasArmor = !heavy && ((this.isAI && currentDiff.armor && (this.state.startsWith("sp") || this.rageMode)) || (this.cfg.armorPassive && Math.random() < 0.5));
  this.hp = Math.max(0, this.hp - dmg);
  if (this.isAI && currentDiff.rageEnabled && !this.rageMode && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
    this.rageMode = true; this.mp = this.maxMp;
    triggerCutIn("狂暴加班模式！", this.name + "・全火力解放", "#ff3b30");
    spawnParticles(this.x, this.z - this.y - 50, "#ff3b30", 30, 11);
    this.shake(12, 16);
  }
  if (this.hp <= 0) {
    this.state = "ko"; this.stateTimer = 0; this.vx = knockX; this.vy = knockY;
  } else if (freeze) {
    this.freezeTimer = 70; this.state = "hurt"; this.stateTimer = 0; this.vx = knockX * 0.3; this.vy = 0;
    floatingTexts.push({ x: this.x, y: this.z - this.y - 115, text: "雪藏!", color: "#90e0ef", life: 36, big: true });
  } else if (hasArmor) {
    sfx.armor();
    floatingTexts.push({ x: this.x, y: this.z - this.y - 105, text: "霸體 -" + dmg, color: "#ffb703", life: 24, big: false });
  } else {
    this.state = "hurt"; this.stateTimer = 0; this.vx = knockX; this.vy = knockY;
  }
  hitstopFrames = heavy ? 5 : 2;
  this.shake(heavy ? 10 : 4, heavy ? 12 : 6);
  if (heavy) sfx.heavy(); else if (!hasArmor) sfx.hit();
  if (attacker) { attacker.hitCombo++; attacker.hitComboTimer = 90; }
  spawnParticles(this.x, this.z - this.y - 55, freeze ? "#90e0ef" : (heavy ? "#ff5252" : "#ffd166"), heavy ? 16 : 8, heavy ? 8 : 5);
  if (!hasArmor && !freeze) {
    floatingTexts.push({ x: this.x + (Math.random() - 0.5) * 18, y: this.z - this.y - 105, text: label || ("-" + dmg), color: heavy ? "#ff5252" : "#ffca28", life: 36, big: !!heavy });
  }
};

Fighter.prototype.doSpecial = function(num) {
  const s = this.cfg["s" + num];
  if (!s || this.mp < s.cost) return;
  this.mp -= s.cost;
  this.state = "sp" + num;
  this.stateTimer = 0;
  this.hasDealtHit = false;
  this.multiHitCount = 0;
  triggerCutIn(s.name, this.name + "・絕招", s.color);
};

Fighter.prototype.checkHit = function(opp, reach) {
  if (opp.state === "ko") return false;
  if (Math.abs(this.z - opp.z) > Z_TOLERANCE) return false;
  const dx = (opp.x - this.x) * this.facing;
  return dx > -15 && dx < reach && Math.abs(this.y - opp.y) < 60;
};

Fighter.prototype.update = function(opp) {
  const mpRegen = this.isAI ? (this.rageMode ? currentDiff.rageMpRegen : currentDiff.mpRegen) : 0.52;
  if (this.state !== "ko") this.mp = Math.min(this.maxMp, this.mp + mpRegen);
  if (this.hitComboTimer > 0) this.hitComboTimer--; else this.hitCombo = 0;
  if (this.comboWindow > 0) this.comboWindow--; else this.comboStep = 0;
  if (this.stealthTimer > 0) this.stealthTimer--;
  this.stateTimer++;

  if (this.freezeTimer > 0) {
    this.freezeTimer--; this.vx *= 0.85; this.applyPhysics();
    if (this.freezeTimer === 0 && this.state === "hurt") this.state = "idle";
    return;
  }
  if (this.state === "ko") { this.vx *= 0.85; this.applyPhysics(); return; }
  if (this.state === "hurt") { this.vx *= 0.88; this.applyPhysics(); if (this.stateTimer > 20 && this.y === 0) { this.state = "idle"; this.stateTimer = 0; } return; }
  if (this.state === "defend" && this.isAI) { this.defendTimer--; this.vx = 0; this.vz = 0; if (this.defendTimer <= 0) { this.state = "idle"; this.stateTimer = 0; } return; }

  if (this.state === "attack") {
    this.vx *= 0.82;
    if (this.stateTimer >= 5 && this.stateTimer <= 13 && !this.hasDealtHit) {
      if (this.checkHit(opp, this.comboStep === 3 ? 86 : 68)) {
        this.hasDealtHit = true;
        const fin = this.comboStep === 3;
        const base = fin ? 42 : 22;
        opp.takeDamage(this.isAI ? Math.round(base * currentDiff.dmgMult) : base, this.facing * (fin ? 9.5 : 3.8), fin ? 7 : 1.5, fin ? "重擊!" : null, this, fin);
      }
    }
    this.applyPhysics();
    if (this.stateTimer > (this.comboStep === 3 ? 20 : 14)) { this.state = "idle"; this.stateTimer = 0; }
    return;
  }

  if (this.state.startsWith("sp")) {
    const num = parseInt(this.state.charAt(2), 10);
    const s = this.cfg["s" + num];
    if (num === 1) {
      this.vx *= 0.8;
      if (this.stateTimer === 11) {
        sfx.wave();
        const count = this.isAI ? (this.rageMode ? currentDiff.ragePieCount : currentDiff.pieCount) : 1;
        let angles = [0];
        if (count === 2) angles = [-1.4, 1.4];
        else if (count === 3) angles = [-2.2, 0, 2.2];
        else if (count === 5) angles = [-3.6, -1.8, 0, 1.8, 3.6];
        for (let i = 0; i < angles.length; i++) {
          projectiles.push({
            owner: this, x: this.x + this.facing * 45, y: this.y + 48, z: this.z,
            vx: this.facing * (this.rageMode ? 11.5 : 9.8), vz: angles[i],
            dmg: this.isAI ? Math.round(58 * currentDiff.dmgMult) : 60,
            label: s.label, type: s.projType, color: s.color, freeze: !!s.freeze, life: 95, rot: 0
          });
        }
      }
      this.applyPhysics();
      if (this.stateTimer > 24) { this.state = "idle"; this.stateTimer = 0; }
    } else if (s.type === "flurry") {
      this.vx = this.facing * (this.stateTimer < 10 ? 12 : 2.5);
      if (this.stateTimer % 6 === 0 && this.stateTimer >= 6 && this.stateTimer <= 30) {
        if (this.checkHit(opp, 85)) {
          this.multiHitCount++;
          const last = this.multiHitCount >= 5;
          opp.takeDamage(last ? 38 : 18, this.facing * (last ? 10 : 2.5), last ? 9 : 1, last ? "搞掂!" : s.label, this, last);
        } else sfx.wave();
      }
      this.applyPhysics();
      if (this.stateTimer > 38) { this.state = "idle"; this.stateTimer = 0; }
    } else if (s.type === "dash") {
      this.vx = this.facing * (this.stateTimer < 22 ? (this.rageMode ? 15 : 12.5) : 1);
      if (this.stateTimer >= 6 && this.stateTimer <= 24 && !this.hasDealtHit) {
        if (this.checkHit(opp, 95)) {
          this.hasDealtHit = true;
          opp.takeDamage(this.isAI ? Math.round(72 * currentDiff.dmgMult) : 78, this.facing * 13, 8.5, s.label, this, true);
        }
      }
      this.applyPhysics();
      if (this.stateTimer > 30) { this.state = "idle"; this.stateTimer = 0; }
    } else if (s.type === "nova") {
      this.vx = 0; this.vz = 0;
      if (this.stateTimer === 10) {
        this.shake(13, 16);
        spawnParticles(this.x, this.z - this.y - 35, s.color, 32, 12);
        if (Math.abs(this.x - opp.x) < 200 && Math.abs(this.z - opp.z) < 95) {
          const dir = opp.x >= this.x ? 1 : -1;
          opp.takeDamage(this.isAI ? Math.round(82 * currentDiff.dmgMult) : 92, dir * 13, 10, s.label, this, true, !!s.freeze);
        }
      }
      this.applyPhysics();
      if (this.stateTimer > 32) { this.state = "idle"; this.stateTimer = 0; }
    } else if (s.type === "stealth") {
      this.stealthTimer = 110;
      this.vx = this.facing * 12;
      if (this.stateTimer === 1) spawnParticles(this.x, this.z - 40, "#a8dadc", 20, 8);
      this.applyPhysics();
      if (this.stateTimer > 18) { this.state = "idle"; this.stateTimer = 0; }
    } else if (s.type === "heal") {
      this.vx = 0; this.vz = 0;
      if (this.stateTimer === 10) {
        sfx.heal();
        const amt = Math.round(this.maxHp * 0.2);
        this.hp = Math.min(this.maxHp, this.hp + amt);
        spawnParticles(this.x, this.z - 45, "#52b788", 22, 8);
        floatingTexts.push({ x: this.x, y: this.z - 105, text: "+" + amt + " HP", color: "#52b788", life: 36, big: true });
      }
      if (this.stateTimer > 22) { this.state = "idle"; this.stateTimer = 0; }
    }
    return;
  }

  if (this.isAI) this.updateAI(opp); else this.updatePlayer();
  this.applyPhysics();
};

Fighter.prototype.updatePlayer = function() {
  const keys = this.input || {};
  let mx = 0, mz = 0;
  if (keys["KeyA"]) mx -= 1; if (keys["KeyD"]) mx += 1;
  if (keys["KeyW"]) mz -= 1; if (keys["KeyS"]) mz += 1;
  if (keys["KeyU"]) { this.doSpecial(1); return; }
  if (keys["KeyI"]) { this.doSpecial(2); return; }
  if (keys["KeyO"]) { this.doSpecial(3); return; }
  if (keys["KeyL"] && this.y === 0) { this.state = "defend"; this.vx = 0; this.vz = 0; return; }
  if (keys["KeyJ"]) {
    this.comboStep = (this.comboStep % 3) + 1; this.comboWindow = 32;
    this.state = "attack"; this.stateTimer = 0; this.hasDealtHit = false;
    this.vx = this.facing * (this.running ? 6 : 2.5); return;
  }
  if (keys["KeyK"] && this.y === 0) { this.vy = 14; this.state = "jump"; sfx.jump(); }
  const spd = this.running ? this.cfg.spd * 1.55 : this.cfg.spd;
  this.vx = mx * spd; this.vz = mz * (this.running ? 3.8 : 3.0);
  if (mx !== 0) this.facing = mx > 0 ? 1 : -1;
  if (this.y === 0) this.state = (mx !== 0 || mz !== 0) ? (this.running ? "run" : "walk") : "idle";
};

Fighter.prototype.updateAI = function(opp) {
  this.aiCooldown--;
  const dx = opp.x - this.x, dz = opp.z - this.z;
  const absX = Math.abs(dx), absZ = Math.abs(dz);
  this.facing = dx >= 0 ? 1 : -1;

  const incomingProj = projectiles.some(pr => pr.owner === opp && Math.abs(pr.z - this.z) < 40 && Math.abs(pr.x - this.x) < 160);
  if ((incomingProj || (opp.state === "attack" && absX < 100 && absZ < 35)) && Math.random() < (this.rageMode ? currentDiff.rageBlock : currentDiff.blockChance)) {
    this.state = "defend"; this.defendTimer = 22; this.aiCooldown = 14; return;
  }
  if (this.aiCooldown <= 0) {
    const r = Math.random();
    if (absX < 170 && absZ < 75 && this.mp >= 55 && r < 0.4) { this.doSpecial(3); this.aiCooldown = currentDiff.cdProj; return; }
    if (absX > 200 && absZ < 45 && this.mp >= 35 && r < 0.72) { this.doSpecial(1); this.aiCooldown = currentDiff.cdProj; return; }
    if (absX >= 90 && absX <= 290 && absZ < 38 && this.mp >= 45 && r < 0.65) { this.doSpecial(2); this.aiCooldown = currentDiff.cdProj; return; }
    if (absX < 88 && absZ < 32) { this.comboStep = (this.comboStep % 3) + 1; this.state = "attack"; this.stateTimer = 0; this.hasDealtHit = false; this.aiCooldown = currentDiff.cdMelee; return; }
    this.aiCooldown = this.rageMode ? currentDiff.cdRage : currentDiff.cdBase;
  }
  const spd = this.cfg.spd * currentDiff.spdMult * (this.rageMode ? 1.2 : 1.0);
  this.vx = absX > 72 ? (dx > 0 ? spd : -spd) : 0;
  this.vz = absZ > 14 ? (dz > 0 ? spd * 0.65 : -spd * 0.65) : 0;
  this.state = (this.vx !== 0 || this.vz !== 0) ? "walk" : "idle";
};

Fighter.prototype.applyPhysics = function() {
  this.x = Math.max(48, Math.min(W - 48, this.x + this.vx));
  this.z = Math.max(Z_MIN, Math.min(Z_MAX, this.z + this.vz));
  this.y += this.vy; if (this.y > 0) this.vy -= GRAVITY; else { this.y = 0; this.vy = 0; }
};


const currentDiff=DIFFS.normal;
const p1=new Fighter(a,false,240,1,false),p2=new Fighter(b,false,760,-1,false);
const fighters=[p1,p2];
const inputs=[{},{}], taps=[{},{}], pulses=[{},{}];
let frame=0;
function input(i,next) {
 const old=inputs[i], f=fighters[i], now=Date.now();
 for(const k of Object.keys(next)) if(next[k]&&!old[k]){
   if(k==='KeyA'||k==='KeyD'){if(now-(taps[i][k]||0)<240)f.running=true;taps[i][k]=now;}
   if(['KeyJ','KeyK','KeyU','KeyI','KeyO'].includes(k))pulses[i][k]=true;
 }
 inputs[i]=next;
 if(!next.KeyA&&!next.KeyD)f.running=false;
}
function step(){
 frame++;
 if(hitstopFrames>0){hitstopFrames--;return;}
 if(!fighters.some(f=>f.state==='ko')){
  fighters.forEach((f,i)=>{ f.input={...inputs[i],...pulses[i]}; });
  // Alternate update priority to avoid giving the host systematic first-strike advantage.
  if(frame%2){p1.update(p2);p2.update(p1);}else{p2.update(p1);p1.update(p2);}
  pulses[0]={};pulses[1]={};
    projectiles = projectiles.filter(pr => {
      pr.x += pr.vx; if (pr.vz) pr.z = Math.max(Z_MIN, Math.min(Z_MAX, pr.z + pr.vz));
      pr.life--; pr.rot += 0.25;
      const target = pr.owner === p1 ? p2 : p1;
      if (target.state !== "ko" && Math.abs(pr.z - target.z) <= Z_TOLERANCE && Math.abs(pr.x - target.x) < 42 && Math.abs(pr.y - (target.y + 48)) < 58) {
        target.takeDamage(pr.dmg, pr.vx > 0 ? 10 : -10, 6, pr.label, pr.owner, true, pr.freeze);
        spawnParticles(pr.x, pr.z - pr.y, pr.color, 16, 8);
        return false;
      }
      return pr.life > 0 && pr.x > -60 && pr.x < W + 60;
    });
 }
 particles=particles.filter(pt=>{pt.x+=pt.vx;pt.y+=pt.vy;pt.vy+=.25;return --pt.life>0;});
 floatingTexts=floatingTexts.filter(ft=>{ft.y-=1.4;return --ft.life>0;});
 if(cutIn&&--cutIn.timer<=0)cutIn=null;
 if(shakeTime>0)shakeTime--;
}
function snapshot(){
 const clean=f=>{const {cfg,input,...data}=f;return data;};
 const snap={frame,p1:clean(p1),p2:clean(p2),projectiles:projectiles.map(({owner,...p})=>p),particles,floatingTexts,cutIn,shakeTime,shakeMag,sounds};
 sounds=[];return snap;
}
return {input,step,snapshot};
}
