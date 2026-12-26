import * as T from 'three';
import type { CharacterConfig } from '../../types/game';
import { mesh,oval,box,batch, packResident, disposeCharacter, group, material } from './shapes';
import { face } from './face';
import { hair } from './hair';
import { headwear } from './accessories';
import { flexible, outfit, type Flex } from './wardrobe';

export type Motion = 'idle' | 'walk' | 'run' | 'ride' | 'sit';
class Spring {
  offset = 0;
  velocity = 0;
  step(target: number, dt: number) {
    // Semi-implicit integration with bounded time steps on slow devices.
    const steps = Math.ceil(dt * 120);
    for (let i = 0; i < steps; i++) {
      this.velocity += (((target - this.offset) * 105 - 13 * this.velocity) * dt) / steps;
      this.offset += (this.velocity * dt) / steps;
    }
    return this.offset;
  }
}

export class Avatar extends T.Group {
  private rig = group(this);
  private pelvis = group(this.rig, 0, 0.86);
  private body = group(this.pelvis, 0, -0.86);
  private head = group(this.body, 0, 1.646, 0);
  private eyes: T.Group[];
  private joints: ReturnType<typeof outfit>;
  private flex: Flex[] = [];
  private sway = new Spring();
  private drag = new Spring();
  private elapsed = 0;
  private phase = 0;
  private pace = 0;
  private heading?: number;
  private prop?: T.Group;
  private drinking=false;
  perform(gesture:{action:'drink'|'eat'|'feed';started:number}|undefined,now:number){
    if(this.prop)this.prop.visible=false;
    if(!gesture)return;
    const t=(now-gesture.started)*.001,feed=gesture.action==='feed',drink=gesture.action==='drink';
    if(t<0||t>(feed?2.4:2.85))return;
    const phase=feed?t%.8:t%1.425;
    const f=Math.sin(Math.PI*phase/(feed?.8:1.425));
    const {arm,elbow}=this.joints[1];
    this.head.rotation.x+=f*(drink?-.13:.16);
    arm.rotation.z-=f*(feed?.22:.49);
    arm.rotation.x-=f*(feed?1.38:.67);
    elbow.rotation.x-=f*(feed?.61:2.18);
    if(!this.prop){
      this.prop=group(elbow,0,-.35,0);
      const cup=material('#598c7b'),bread=material('#e4ab5e');
      mesh(this.prop,new T.CylinderGeometry(.068,.052,.156,12),cup,0,0,.038);
      box(this.prop,bread,0,-.02,.05,.147,.076,.118,.022);
      oval(this.prop,material('#854325'),0,-.02,.05,.08,.016,.064);
    }
    this.prop.visible=!feed||phase<.59;
    this.prop.scale.setScalar(feed?.38:1);
    this.prop.children.forEach((part,i)=>part.visible=drink?i===0:i!==0);
    this.prop.rotation.x=-(arm.rotation.x+elbow.rotation.x)+f*(drink?-.66:.23);
  }
  // The town camera can use fewer samples along the same curves and surfaces.
  constructor(c: CharacterConfig, distant = false, crowd = false) {
    super();
    this.rig.userData.crowd = crowd;
    this.body.userData.crowd = this.head.userData.crowd = crowd;
    this.rig.scale.set(1.09, 1, 1.09);
    this.head.scale.set(1.49, 1.32, 1.42);
    const cfg = {
      ...c,
      frame:
        c.frame ?? (c.pronouns === 'she/her' ? 'Feminine' : c.pronouns === 'he/him' ? 'Masculine' : 'Neutral'),
    };
    const skin = material(c.skinColor, 0.78),
      metal = material(c.metalColor ?? '#d6ac6e', 0.3, 0.48),
      leather = material(c.accessoryColor ?? '#493838', 0.46);
    this.scale.y = c.height === 'Shorter' ? 0.93 : c.height === 'Taller' ? 1.07 : 1;
    skin.userData.skin=true;
    this.eyes = face(this.head, cfg, skin, metal, distant, crowd);
    const locks = hair(this.head, cfg, metal, distant, crowd);
    for (const m of locks.children)
      if (!crowd && m instanceof T.Mesh && m.geometry.attributes.color) {
        this.flex.push(flexible(m, -0.395, -0.08, 0.8));
      }
    headwear(this.head, cfg, metal, leather);
    batch(this.head);
    this.joints = outfit(this.rig, this.body, cfg, skin, metal, leather, this.flex);
    if (crowd) packResident(this.rig);
    for (const { arm, leg, s } of this.joints) {
      arm.name = s < 0 ? 'leftArm' : 'rightArm';
      leg.name = s < 0 ? 'leftLeg' : 'rightLeg';
    }
  }
  startAt(phase: number) {
    this.phase = phase;
    this.elapsed = phase;
  }
  animate(delta: number, mode: Motion, heading: number, cadence = 1) {
    const dt = T.MathUtils.clamp(delta, 0, 0.08);
    this.elapsed += dt;
    const sitting = mode === 'sit',
      riding = mode === 'ride';
    this.pace = T.MathUtils.damp(this.pace, mode === 'run' ? 1.65 : mode === 'walk' ? 1 : 0, 9, dt);
    const speed = this.pace,
      run = Math.max(0, speed - 1) / 0.65;
    this.phase += (6.8 + run * 3) * cadence * dt * Math.min(1, speed * 4);
    const step = Math.sin(this.phase),
      beat = Math.cos(this.phase),
      breath = Math.sin(this.elapsed * 2.07);
    const stride = 0.43 * step * speed;
    const turn = heading - (this.heading ?? heading);
    this.heading = heading;
    const angularSpeed = T.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) / Math.max(dt, 0.01), -7, 7);
    const sway = this.sway.step(0.014 * speed * beat + 0.0025 * breath - 0.009 * angularSpeed, dt);
    const drag = this.drag.step(0.002 * breath + 0.021 * speed + 0.011 * speed * step * step, dt);
    let lowestSole = Infinity;
    this.pelvis.rotation.y = -stride * 0.18;
    this.pelvis.rotation.z = speed * beat * 0.016 + breath * 0.006;
    this.pelvis.rotation.x = riding ? 0.093 : run * 0.034;
    this.body.scale.y = 1 + breath * 0.0025;
    this.head.rotation.y = stride * 0.14 + Math.sin(this.elapsed * 1.31) * 0.038;
    this.head.rotation.x = 0.015 * breath - this.pelvis.rotation.x * 0.64;
    const blink = Math.abs(((this.elapsed + 0.6) % 4.07) - 3.78);
    for (const eye of this.eyes) eye.scale.y = T.MathUtils.smoothstep(blink, 0.015, 0.105);
    for (const { s, arm, elbow, leg, knee, foot } of this.joints) {
      const swing = stride * s;
      const lift = Math.max(0, beat * s) * speed;
      leg.rotation.x = sitting ? -1.48 : riding ? -1.08 : -swing - 0.36 * lift;
      knee.rotation.x = sitting ? 1.48 : riding ? 1.25 : 0.065 + 0.82 * lift;
      foot.rotation.x = -(leg.rotation.x + knee.rotation.x) * 0.72;
      // Project both ends of the sole onto the ground so the planted foot
      // stays in contact as the hips swing over it.
      const shin = leg.rotation.x + knee.rotation.x;
      const pitch = shin + foot.rotation.x;
      const ankle = 0.86 - 0.389 * Math.cos(leg.rotation.x) - 0.374 * Math.cos(shin);
      const tip = Math.sin(pitch) > 0 ? 0.154 : -0.074;
      lowestSole = Math.min(lowestSole, ankle - 0.094 * Math.cos(pitch) - tip * Math.sin(pitch));
      arm.rotation.z = s * (0.159 + speed * 0.037 + breath * 0.009);
      arm.rotation.x = riding ? -1.04 : sitting ? -0.45 : swing * 0.87 + 0.085;
      elbow.rotation.x = riding ? -0.39 : sitting ? -0.85 : -0.183 - run * 0.89 - 0.125 * speed;
    }
    this.rig.position.y = sitting ? -0.445 : riding ? -0.25 : -lowestSole + run * 0.044 * step * step;
    for (const deform of this.flex) deform(sway, drag, stride, sitting ? 1 : riding ? 0.74 : 0, dt);
  }
  dispose() {
    disposeCharacter(this);
  }
}
