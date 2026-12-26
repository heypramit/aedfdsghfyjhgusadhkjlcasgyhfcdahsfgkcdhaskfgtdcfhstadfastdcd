import * as THREE from 'three';

// Fixed seeds keep stone, aggregate and vegetation stable across visits.
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvas(size: number) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = size;
  return sheet.getContext('2d')!;
}

function tile(ctx: CanvasRenderingContext2D, colour = true) {
  const t = new THREE.CanvasTexture(ctx.canvas);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function grain(ctx: CanvasRenderingContext2D, amount: number) {
  const rand = seeded(543);
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const delta = (rand() + rand() - 1) * amount;
    for (let c = 0; c < 3; c++) pixels.data[i + c] += delta;
  }
  ctx.putImageData(pixels, 0, 0);
}

// Map the upper face of each slab in metres. Long roads share one material
// without stretching the paving stones, even across perpendicular junctions.
export function streetSlab(w: number, h: number, d: number, metres: number) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const { uv, position } = geo.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, position.getX(i) / metres, position.getZ(i) / metres);
  }
  return geo;
}

export function asphalt() {
  const ctx = canvas(512);
  const rand = seeded(432);
  ctx.fillStyle = '#444347';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 100; i++) {
    const x = rand() * 512, y = rand() * 512;
    const r = 15 + rand() * 84;
    const shade = ctx.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, i % 2 ? '#17191f48' : '#aaa79c23');
    shade.addColorStop(1, 'transparent');
    ctx.fillStyle = shade;
    ctx.fillRect(x-r, y-r, 2*r, 2*r);
  }
  for (let i = 0; i < 6; i++) {
    let x = 100 + rand()*310, y = 100 + rand()*310;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 14; j++) ctx.lineTo(x += rand()*10-4, y += rand()*7-1);
    ctx.strokeStyle = '#18181976';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  grain(ctx, 41);
  return tile(ctx);
}

export function windowGlass() {
  const ctx = canvas(128);
  const sky = ctx.createLinearGradient(0, 0, 6, 128);
  sky.addColorStop(0, '#475362');
  sky.addColorStop(0.36, '#abbcca');
  sky.addColorStop(0.52, '#82949c');
  sky.addColorStop(0.55, '#303843');
  sky.addColorStop(1, '#1e2324');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#ded5c84c' : '#11111654';
    ctx.fillRect(i < 4 ? i*6 : 80+i*6, 0, 6, 128);
  }
  ctx.strokeStyle = '#0f131977';
  ctx.lineWidth = 11;
  ctx.strokeRect(0, 0, 128, 128);
  return tile(ctx);
}

export function ripples() {
  const ctx = canvas(256);
  const field = ctx.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) {
    const u = (i % 256) * Math.PI / 128, v = (i >> 8) * Math.PI / 128;
    const chop = Math.sin(u * 4 + v * 9) + Math.cos(u * 7 - v * 6);
    const crest = Math.sin(v * 15 + chop + Math.sin(u * 3)) + 0.55 * Math.cos(u * 8 - v * 23);
    field.data.set([128 + 24*chop, 128 + 43*crest, 246, 255], 4*i);
  }
  ctx.putImageData(field, 0, 0);
  const map = tile(ctx, false);
  map.repeat.set(40, 1);
  return map;
}

// A soft footprint under each foundation keeps the town grounded on devices
// where the shadow map is switched off. All buildings share a single draw.
export function foundationShadows(blocks: {x: number; z: number; w: number; d: number}[]) {
  const ctx = canvas(128);
  ctx.fillStyle = '#ffffff';
  ctx.filter = 'blur(7px)';
  ctx.fillRect(14, 14, 100, 100);
  const mat = new THREE.MeshBasicMaterial({
    color: '#17141b', map: tile(ctx), opacity: 0.55, transparent: true, depthWrite: false,
  });
  const slab = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, blocks.length);
  blocks.forEach((b, i) => {
    slab.setMatrixAt(i, new THREE.Matrix4().makeScale(b.w * 1.34, 1, b.d * 1.34).setPosition(b.x, 0.118, b.z));
  });
  return slab;
}

export function contactPatch() {
  const ctx = canvas(64);
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, '#171322a8');
  falloff.addColorStop(0.48, '#16132469');
  falloff.addColorStop(1, '#17132400');
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({ map: tile(ctx), transparent: true, depthWrite: false }));
  patch.position.y = 0.025;
  return patch;
}

// Individual branch clusters with brighter upper leaves and shaded undersides.
// Two instanced meshes for the whole town, regardless of tree count.
export function growCanopies(spots: [number, number][], deciduous: THREE.MeshStandardMaterial, pine: THREE.MeshStandardMaterial) {
  const rand = seeded(583);
  const group = new THREE.Group();
  for (const evergreen of [false, true]) {
    const trees = spots.filter((_, i) => Boolean(i % 2) === evergreen);
    const perTree = evergreen ? 25 : 19;
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    const pos = geometry.attributes.position;
    const colours = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const r = 1 + Math.sin(x*31+y*7+z*19) * 0.13;
      pos.setXYZ(i, x*r, y*r, z*r);
      const shade = 0.75 + y * 0.36 + Math.sin(53*x+29*z)*0.09;
      colours.push(shade, shade, shade);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    const mat = evergreen ? pine : deciduous;
    mat.vertexColors = true;
    mat.flatShading = false;
    const crowns = new THREE.InstancedMesh(geometry, mat, trees.length * perTree);
    const branch = new THREE.Object3D();
    let id = 0;
    for (const [x,z] of trees) {
      const height = 0.9 + rand()*0.26;
      for (let n = 0; n < perTree; n++) {
        const a = n * 2.4 + rand()*0.3;
        const t = n / (perTree-1);
        const extent = evergreen ? 1-t : Math.sin(Math.PI*t) * (0.78+rand()*0.58);
        const y = (evergreen ? 1.85 + 3.25*t : 2.15 + 2.05*t) * height;
        const size = evergreen ? 0.35+extent*0.45 : 0.54 + rand()*0.46;
        branch.position.set(x + Math.cos(a)*extent, y, z + Math.sin(a)*extent);
        branch.scale.set(size, evergreen ? size*0.87 : size*0.95, size*0.93);
        branch.rotation.set(0, a, evergreen ? 0.33 : rand());
        branch.updateMatrix();
        crowns.setMatrixAt(id, branch.matrix);
        const value = (0.59 + t*0.54) * (0.8+0.42*rand());
        crowns.setColorAt(id++, new THREE.Color(value*(0.88+rand()*0.4), value, value*0.9));
      }
    }
    crowns.castShadow = crowns.receiveShadow = true;
    group.add(crowns);
  }
  return group;
}

// Backlit local travel poster, shared by the bus shelters on both routes.
export function riversidePoster() {
  const ctx=canvas(512);
  const sky=ctx.createLinearGradient(0,0,0,395);
  sky.addColorStop(0,'#67a6ab');
  sky.addColorStop(1,'#ffde91');
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,512,512);
  ctx.fillStyle='#fff0b8';
  ctx.beginPath();
  ctx.arc(334,174,82,0,2*Math.PI);
  ctx.fill();
  function bank(y:number,amp:number,phase:number,colour:string){
    ctx.fillStyle=colour;
    ctx.beginPath();
    ctx.moveTo(0,512);
    for(let x=0;x<=512;x+=4)ctx.lineTo(x,y+amp*Math.cos(x*.011+phase)+amp*.3*Math.sin(x*.024+phase));
    ctx.lineTo(512,512);
    ctx.fill();
  }
  bank(227,51,1,'#508685');
  bank(266,39,3,'#275863');
  ctx.fillStyle='#76b7af';ctx.fillRect(0,282,512,124);
  for(let i=0;i<11;i++){
    ctx.fillStyle='#ffdd93';ctx.fillRect(268+22*Math.cos(i*6.1),284+8*i,80+52*Math.sin(i*2.4),4);
  }
  for(const x of [67,117,173,442,486]){
    const h=170+80*Math.cos(x);
    ctx.fillStyle='#163e42';
    for(let i=0;i<3;i++){
      const y=320-h+i*53;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-36-i*7,y+97);ctx.lineTo(x+36+i*7,y+97);ctx.fill();
    }
  }
  bank(368,46,1.7,'#163e42');
  ctx.textAlign='center';
  ctx.fillStyle='#fff5d6';
  ctx.font='bold 54px Georgia,serif';ctx.fillText('Kindlewick',256,78);
  ctx.font='bold 46px sans-serif';ctx.fillText('RIVERSIDE WALK',256,449,453);
  ctx.fillStyle='#f3c478';ctx.fillRect(175,473,162,5);
  return tile(ctx);
}
