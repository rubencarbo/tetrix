// Los 10 mundos. Cada uno define cámara, bloques, escenario, partículas y cómo mueren las líneas.
// colors sigue el orden I O T S Z J L y termina con el gris de los bloques de basura.
// build(k) devuelve { blocks: 8 listas de capas {geo, mat, flat?, order?}, update?(dt, k) }.
const same = (colors, f) => colors.map((c, i) => [].concat(f(c, i)));
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o });

const THEMES = [
  {
    id: 'neon', name: 'Neón', desc: 'Autopista retro bajo un sol eléctrico',
    font: '"Tilt Neon"', ui: { ink: '#eafcff', bg: '#07041c', btn: 'rgba(12,10,48,.72)', btnInk: '#7df3ff', go: '#ff2f8e', goInk: '#fff', r: '18px' },
    colors: ['#19e8ff', '#ffe14a', '#c45bff', '#3dff9a', '#ff3b5c', '#4a7dff', '#ff9430', '#9aa3b8'],
    cam: { fov: 42, dir: [0, -.1, 1], sway: .5 }, bloom: .8, glowFrom: .82, die: 'explode', sound: { wave: 'sawtooth', base: 196, vol: .55 }, part: { add: 1, size: .34, grav: -4 },
    build(k) {
      k.add(Kit.sky(`float h=-.2;vec2 s=p-vec2(0.,.13);
if(p.y>h){float y=(p.y-h)/.7;c=mix(vec3(.62,.07,.42),vec3(.03,.02,.13),smoothstep(0.,.62,y));
vec2 g=floor(p*150.);c+=step(.9965,hash(g))*smoothstep(.45,.1,length(fract(p*150.)-.5))*(.6+.4*sin(t*2.+hash(g+3.)*40.))*smoothstep(.2,.6,y);
float d=length(s),R=.27,b=(R-s.y)/(2.*R);float cut=step(.09*b+.01,abs(fract(s.y*20.+t*.12)-.5)*.5+(1.-b)*.09);float disc=smoothstep(R,R-.004,d);
c=mix(c,mix(vec3(1.,.13,.5),vec3(1.,.82,.25),smoothstep(-.2,.24,s.y))*.86,disc*cut);c+=vec3(.9,.15,.5)*.3*exp(-max(d-R,0.)*9.)*(1.-disc);
float m=fbm(vec2(p.x*5.+9.,1.))*.24-.045+abs(p.x)*.09;float e=p.y-h-m;if(e<0.){c=mix(vec3(.05,.02,.16),vec3(.3,.06,.4),smoothstep(-.16,0.,e));c+=vec3(.2,.8,1.)*smoothstep(.006,0.,abs(e));}
}else{float z=.12/(h-p.y);vec2 q=vec2(p.x*z*9.,z*3.+t*1.1);vec2 g=abs(fract(q)-.5);vec2 w=vec2(.035,.05)*(1.+z*.7);float l=max(smoothstep(.5-w.x,.5,g.x),smoothstep(.5-w.y,.5,g.y));
c=mix(vec3(.05,.01,.16),vec3(.5,.05,.42),exp(-(h-p.y)*12.));c+=mix(vec3(1.,.15,.7),vec3(.1,.8,1.),smoothstep(0.,.3,h-p.y))*l*exp(-z*.22)*1.1;}`));
      k.add(Kit.panel('#070420', .8, '#3a55c8', .34));
      k.add(Kit.frame(new THREE.MeshBasicMaterial({ color: '#59f0ff' }), .12, .3, .05));
      const geo = Kit.roundBox(.93, .93, .8, .1);
      return {
        blocks: same(this.colors, c => ({ geo, mat: Kit.shader(`uniform vec3 c;void main(){vec2 q=abs(vUv-.5);float e=length(max(q-.3,0.))+min(max(q.x,q.y)-.3,0.);float l=smoothstep(.05,.0,abs(e-.13));float i=smoothstep(.028,.0,abs(e+.07));
vec3 o=c*(.1+.34*smoothstep(-.3,.15,e))+mix(c,vec3(1.),.2)*l*1.05+c*i*.5;o*=vN.z>.5?1.:.55;gl_FragColor=vec4(o*vF,1.);}`, { c: { value: rgb(c) } }) })),
      };
    },
  },
  {
    id: 'gominola', name: 'Gominola', desc: 'Gelatina brillante que se aplasta y rebota',
    font: '"Bagel Fat One"', ui: { ink: '#7a1148', bg: '#ffc4dc', btn: 'rgba(255,255,255,.78)', btnInk: '#e0257f', go: '#e0257f', goInk: '#fff', r: '28px' },
    colors: ['#18c7f0', '#ffc21a', '#a24bf2', '#4fd62c', '#ff2f5b', '#2f6bff', '#ff7a1a', '#8a7284'],
    cam: { fov: 34, dir: [0, .1, 1], sway: .5 }, squash: 1, die: 'pop', sound: { wave: 'sine', base: 330, vol: 1.3 }, part: { size: .5, grav: -14, shape: 0 },
    build(k) {
      k.env('#fff4fa', '#ff9cc4', .9);
      k.add(Kit.sky(`c=mix(vec3(1.,.62,.77),vec3(1.,.9,.82),vUv.y);float a=atan(p.y-.12,p.x);float s=smoothstep(-.06,.06,sin(a*12.+t*.12));c=mix(c,vec3(1.,.97,.95),s*.42*smoothstep(0.,.5,length(p)));`));
      k.add(new THREE.HemisphereLight('#ffffff', '#ff8fbf', 1.1), Kit.sun('#fff', 1.6, -6, 10, 12, 5));
      k.add(Kit.panel('#fff3f8', .74, '#f59fc4', .5));
      k.add(Kit.frame(k.phys('#ffffff', { roughness: .15, clearcoat: 1 }), .42, .9, .2));
      // Piruletas, donuts y bolas de caramelo flotando
      const swirl = (a, b) => Kit.canvas(256, 256, (g, w) => {
        g.fillStyle = a; g.fillRect(0, 0, w, w); g.translate(128, 128); g.fillStyle = b;
        for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); for (let r = 0; r <= 182; r += 6) g.lineTo(r * Math.cos(r / 70), r * Math.sin(r / 70)); for (let r = 182; r >= 0; r -= 6) g.lineTo(r * Math.cos(r / 70 + .52), r * Math.sin(r / 70 + .52)); g.fill(); }
      });
      const fl = [], put = (o, x, y, z, s, spin) => { o.position.set(x, y, z); o.scale.setScalar(s); o.userData = { y, spin, f: rnd(6) }; k.add(o); fl.push(o); };
      const lolly = (a, b) => {
        const g = new THREE.Group(), face = k.phys('#fff', { map: swirl(a, b), clearcoat: 1, roughness: .2 }), rim = k.phys(a, { clearcoat: 1, roughness: .2 });
        g.add(mesh(new THREE.CylinderGeometry(1, 1, .4, 48).rotateX(Math.PI / 2), [rim, face, face]), mesh(new THREE.CylinderGeometry(.09, .09, 3.4), k.phys('#fff', {}), 0, -2.6, 0)); return g;
      };
      const donut = c => {
        const g = new THREE.Group(); g.add(mesh(new THREE.TorusGeometry(1, .5, 20, 40), k.phys('#e8a35c', { roughness: .7 })));
        const ic = mesh(new THREE.TorusGeometry(1, .52, 20, 40), k.phys(c, { clearcoat: 1, roughness: .2 })); ic.position.z = .1; ic.scale.set(.97, .97, .95); g.add(ic);
        g.add(Kit.many(new THREE.CapsuleGeometry(.04, .14, 3, 6), k.phys('#fff', {}), Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = rnd(.75, 1.25); return { p: [Math.cos(a) * r, Math.sin(a) * r, .57], r: [0, 0, rnd(6)], c: this.colors[i % 7] }; }))); return g;
      };
      put(lolly('#ff4f8f', '#ffffff'), -6.6, 6.5, -3.5, 2.1, .3); put(lolly('#19c2e8', '#fff6b0'), 7.2, -1, -4, 1.9, -.25);
      put(donut('#ff7fb6'), 6.6, 9.6, -4, 1.5, .4); put(donut('#7b4a2e'), -7, -5, -4, 1.4, -.4); put(donut('#8fe0d0'), 5.2, -12.6, -1, 1.3, .3);
      this.colors.slice(0, 7).forEach((c, i) => put(mesh(new THREE.SphereGeometry(.7, 24, 16), k.phys(c, { clearcoat: 1, roughness: .15 })), (i % 2 ? 1 : -1) * rnd(5.8, 9.5), -13 + i * 4, rnd(-6, -2), rnd(.6, 1.2), 0));
      const geo = Kit.roundBox(.98, .98, .95, .3, 4);
      return {
        blocks: same(this.colors, c => ({ geo, mat: k.phys(c, { roughness: .16, clearcoat: 1, clearcoatRoughness: .05, emissive: c, emissiveIntensity: .24 }), shadow: 1 })),
        update() { fl.forEach(o => { const u = o.userData; o.position.y = u.y + Math.sin(time.value * .8 + u.f) * .5; o.rotation.z = Math.sin(time.value * .5 + u.f) * .35; o.rotation.y = Math.sin(time.value * .6 + u.f) * u.spin * 1.4; }); },
      };
    },
  },
  {
    id: 'vitral', name: 'Vitral', desc: 'Cristal emplomado y luz de catedral',
    font: '"Grenze Gotisch"', ui: { ink: '#fff0cf', bg: '#120c16', btn: 'rgba(28,18,34,.8)', btnInk: '#ffd98a', go: '#c8203f', goInk: '#fff', r: '6px 6px 24px 24px' },
    colors: ['#1fa9d8', '#ffbf2b', '#8a36d6', '#1fa85a', '#d81e3c', '#2347d0', '#f0701c', '#7d8794'],
    cam: { fov: 38, dir: [.02, .04, 1], sway: 1.1 }, bloom: .6, glowFrom: .85, die: 'shatter', sound: { wave: 'triangle', base: 262, vol: 1.4 }, part: { add: 1, size: .3, grav: -9, shape: 2 },
    build(k) {
      const pal = this.colors.slice(0, 7).map(rgb);
      const wall = mesh(new THREE.PlaneGeometry(70, 60), Kit.shader(`uniform vec3 pal[7];vec3 pick(float h){int i=int(h*6.99);return i==0?pal[0]:i==1?pal[1]:i==2?pal[2]:i==3?pal[3]:i==4?pal[4]:i==5?pal[5]:pal[6];}
void main(){vec2 p=vW.xy-vec2(0.,1.5);float r=length(p),a=atan(p.y,p.x)/6.28318+.5;vec3 c;float R=14.;
if(r<R){float ring=floor(r/2.),n=ring<1.?1.:ring<3.?12.:ring<5.?24.:36.;float s=a*n+mod(ring,2.)*.5;float id=hash(vec2(ring,mod(floor(s),n)));float dx=min(fract(s),1.-fract(s))/n*6.28318*r,dr=min(fract(r/2.),1.-fract(r/2.))*2.;
vec2 q=vec2((fract(s)-.5)/n*6.28318*r,(fract(r/2.)-.5)*2.);float pet=abs(length(q*vec2(1.,.9))-.62);float d=min(min(dx,dr),n>1.?pet:9.);
c=pick(length(q*vec2(1.,.9))<.62&&n>1.?fract(id*7.3):id);c*=.42+.5*fbm(p*1.6)+.35*smoothstep(-1.,1.,sin(p.x*.25+p.y*.35-t*.5));c*=smoothstep(.05,.16,d);c*=.85;}
else{vec2 b=vec2(p.x+step(1.,mod(p.y,4.)/2.)*2.,p.y);vec2 g=abs(fract(b/vec2(4.,2.))-.5);float j=smoothstep(.5,.46,g.x)*smoothstep(.5,.42,g.y);c=vec3(.2,.16,.2)*(.5+.6*fbm(p*2.))*(.35+.65*j);c+=vec3(.5,.3,.16)*exp(-(r-R)*.35)*.5;}
float rim=smoothstep(.5,.3,abs(r-R));c=mix(c,vec3(.42,.32,.26)*(1.-.5*abs(r-R)),rim);gl_FragColor=vec4(c,1.);}`, { pal: { value: pal } }), 0, 0, -4.5);
      k.add(wall, Kit.panel('#0a0710', .84, '#7a6248', .3));
      k.add(new THREE.AmbientLight('#8a6fa0', 1.2), Kit.sun('#ffd9a0', 3, -5, 9, 8));
      k.add(Kit.frame(std('#8d7458', { roughness: .45, metalness: .5 }), .5, 1.2, .12));
      // Haces de luz
      const ray = (x, w, c, r) => { const m = mesh(new THREE.PlaneGeometry(w, 44), Kit.shader('uniform vec3 c;void main(){float e=smoothstep(0.,.5,vUv.x)*smoothstep(1.,.5,vUv.x);gl_FragColor=vec4(c,e*vUv.y*(.13+.05*sin(t*.7+vW.x)));}', { c: { value: rgb(c) } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), x, 3, 1.6); m.rotation.z = r; m.renderOrder = 6; k.add(m); };
      ray(-5, 5, '#ffcf70', -.42); ray(1, 3.4, '#ff6a80', -.36); ray(6, 5, '#7fc4ff', -.3);
      const cut = ['abs(abs(q.x)-abs(q.y))*.7', 'abs(abs(q.x)+abs(q.y)-.4)*.7', 'min(abs(length(q)-.2),abs(length(q)<.2?9.:min(abs(q.x),abs(q.y))))', 'abs(q.x-q.y)*.7', 'abs(q.x+q.y)*.7', 'abs(max(abs(q.x),abs(q.y))-.21)', 'min(abs(length(q)-.3),length(q)<.3?9.:abs(abs(q.x)-abs(q.y))*.7)', 'min(abs(q.x),abs(q.y))'];
      const side = ['step(abs(q.x),abs(q.y))', 'step(abs(q.x)+abs(q.y),.4)', 'step(length(q),.2)', 'step(q.x,q.y)', 'step(q.x,-q.y)', 'step(max(abs(q.x),abs(q.y)),.21)', 'step(length(q),.3)', 'step(0.,q.x*q.y)'];
      const geo = Kit.roundBox(.99, .99, .5, .06, 2);
      return {
        blocks: same(this.colors, (c, i) => ({ geo, mat: Kit.shader(`uniform vec3 c;void main(){vec2 q=vUv-.5;float e=.5-max(abs(q.x),abs(q.y)),d=min(e-.035,${cut[i]});float f=${side[i]};
vec3 g=mix(c*.62,mix(c,vec3(1.,.9,.6),.12),f);g*=.75+.5*fbm(vW.xy*vec2(3.,7.));g*=1.+.4*smoothstep(.7,1.,sin(vW.x*.35+vW.y*.22-t*1.1));float L=smoothstep(.012,.034,d);
vec3 lead=vec3(.12,.1,.12)+vec3(.35,.3,.28)*smoothstep(.02,.0,abs(d-.012))*step(.0,q.y-q.x+.3);vec3 o=mix(lead,g*1.12,L);if(vN.z<.4)o=vec3(.2,.17,.18)*(.6+.6*vN.y);gl_FragColor=vec4(o*vF,1.);}`, { c: { value: rgb(c) } }) })),
        update: (dt, k) => { if (Math.random() < dt * 5) k.emit(rnd(-8, 8), rnd(-10, 12), 1.5, '#ffd9a0', { v: .3, size: .5, life: 4, g: 0 }); },
      };
    },
  },
  {
    id: 'papel', name: 'Papel', desc: 'Origami entre capas de cartulina recortada',
    font: '"Caprasimo"', ui: { ink: '#173a44', bg: '#f7e6cf', btn: '#fffaf0', btnInk: '#d9472f', go: '#d9472f', goInk: '#fff', r: '14px', hud: '#fffaf0', pop: '#fff3df', popBg: '#0f3640' },
    colors: ['#3fb7c4', '#f6b73c', '#8a5fb0', '#6fae52', '#e2503f', '#2f6f9f', '#f08a4b', '#8d8a80'],
    cam: { fov: 30, dir: [0, .02, 1], sway: 1 }, die: 'flutter', sound: { wave: 'triangle', base: 294, vol: 1.3 }, part: { size: .4, grav: -3, shape: 1 },
    build(k) {
      const grain = Kit.canvas(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '90,60,40' : '255,255,255'},${rnd(.09)})`; g.fillRect(rnd(w), rnd(w), rnd(1, 4), 1); } });
      grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
      const paper = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, map: grain, ...o });
      k.add(new THREE.HemisphereLight('#fff6e8', '#c9b7b0', 1.75), Kit.sun('#fff1dc', 2.3, -8, 12, 16, 4));
      const back = mesh(new THREE.PlaneGeometry(60, 60), paper('#123f4a'), 0, 0, -1.4); back.receiveShadow = true; k.add(back);
      const p = Kit.panel('#0f3640', .5, '#4f9aa0', .4, -.6); k.add(p);
      ['#1b6e78', '#2ba39b', '#f3bd4f', '#f08048', '#dd4a3e', '#f9ead6'].forEach((c, i) => {
        const s = new THREE.Shape(); s.moveTo(-40, -40); s.lineTo(40, -40); s.lineTo(40, 40); s.lineTo(-40, 40);
        const h = new THREE.Path(), rx = 5.25 + i * .42, ry = 10.25 + i * .62, pts = [];
        for (let a = 0; a < 2400; a++) { // muestreo denso, luego se quedan solo puntos separados
          const th = a / 2400 * Math.PI * 2, C = Math.cos(th), S = Math.sin(th), e = .3, w = i ? .1 + i * .035 : 0;
          const x = Math.sign(C) * Math.abs(C) ** e * rx, y = Math.sign(S) * Math.abs(S) ** e * ry, v = new THREE.Vector2(x + Math.sin(y * .85 + i * 1.9 + Math.sign(x)) * w, y + Math.sin(x * 1.1 + i * 2.3) * w);
          if (!pts.length || v.distanceTo(pts[pts.length - 1]) > .16) pts.push(v);
        }
        h.setFromPoints(pts); h.closePath(); s.holes.push(h);
        const g = new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }); g.attributes.uv.array.forEach((v, j, a) => { a[j] = v * .16; });
        const m = mesh(g, paper(c), 0, 0, -.5 + i * .55); m.castShadow = m.receiveShadow = true; k.add(m);
      });
      // Pájaros de papel
      const bird = new THREE.BufferGeometry(), V = [[-1, .5, .35], [0, 0, 0], [0, .35, 0], [1, .5, .35], [0, .35, 0], [0, 0, 0], [0, 0, 0], [.1, -.7, 0], [0, .35, 0], [0, 0, 0], [0, .35, 0], [-.1, .8, .05]];
      bird.setAttribute('position', new THREE.Float32BufferAttribute(V.flat(), 3)); bird.setAttribute('uv', new THREE.Float32BufferAttribute(V.flatMap(v => [v[0], v[1]]), 2)); bird.computeVertexNormals();
      const birds = ['#ffffff', '#e2503f', '#f6b73c', '#3fb7c4'].map((c, i) => { const m = mesh(bird, paper(c, { side: THREE.DoubleSide, flatShading: true })); m.castShadow = true; m.scale.setScalar(.75); m.userData.f = i * 1.7; k.add(m); return m; });
      const pyr = new THREE.ConeGeometry(.64, .42, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2).translate(0, 0, .2);
      const geo = Kit.merge(new THREE.BoxGeometry(.95, .95, .3).translate(0, 0, -.15), pyr);
      return {
        blocks: same(this.colors, c => ({ geo, mat: paper(c, { flatShading: true }), shadow: 1 })),
        update() { birds.forEach((b, i) => { const a = time.value * (.22 + i * .03) + b.userData.f; b.position.set(Math.sin(a) * (6.6 + i * .3), Math.cos(a * .8 + i) * 11.4, 4); b.rotation.set(.25, Math.sin(time.value * 5 + i) * .5, -a); }); },
      };
    },
  },
  {
    id: 'ladrillos', name: 'Ladrillos', desc: 'Piezas de plástico sobre la mesa de juegos',
    font: '"Titan One"', ui: { ink: '#1b1b1b', bg: '#ffcb1f', btn: '#ffffff', btnInk: '#d3161d', go: '#d3161d', goInk: '#fff', r: '12px', hud: '#ffffff' },
    colors: ['#12a7e0', '#ffd012', '#8d2fa8', '#2fae3a', '#dd1a21', '#1450c4', '#ff7e14', '#6f777e'],
    cam: { fov: 32, dir: [-.1, .3, 1], sway: .7 }, die: 'tumble', sound: { wave: 'square', base: 147, vol: .5 }, part: { size: .3, grav: -22, shape: 1 },
    build(k) {
      k.env('#ffffff', '#d9b36a', .55);
      k.scene.background = new THREE.Color('#ffc50f');
      k.add(new THREE.HemisphereLight('#ffffff', '#ffd98a', 1), Kit.sun('#fff', 2.5, -9, 13, 16, 3));
      const stud = new THREE.CylinderGeometry(.3, .3, .2, 20).rotateX(Math.PI / 2), base = (c, w, h, z) => { const m = mesh(new THREE.BoxGeometry(w, h, .5), k.phys(c, { roughness: .35 }), 0, 0, z); m.receiveShadow = true; k.add(m); };
      base('#ffc50f', 90, 90, -1.35); base('#9fb0bd', 10, 20, -.77);
      const a = [], b = [];
      for (let x = -13; x < 13; x++) for (let y = -18; y < 18; y++) (Math.abs(x + .5) < 5 && Math.abs(y + .5) < 10 ? b : a).push({ p: [x + .5, y + .5, Math.abs(x + .5) < 5 && Math.abs(y + .5) < 10 ? -.45 : -1.0] });
      const sa = Kit.many(stud, k.phys('#ffc50f', { roughness: .35 }), a), sb = Kit.many(stud, k.phys('#93a5b3', { roughness: .35 }), b); sa.receiveShadow = sb.receiveShadow = true; k.add(sa, sb);
      // Marco y construcciones hechos con ladrillos
      const body = Kit.roundBox(.985, .985, .96, .045, 1), geo = Kit.merge(body, stud.clone().translate(0, 0, .57)), wall = [], put = (x, y, z, c) => wall.push({ p: [x, y, z], c });
      const two = ['#1450c4', '#ffffff', '#dd1a21', '#ffffff'];
      for (let y = 0; y < 21; y++) for (const x of [-5.5, 5.5]) put(x, y - 10.5, -.05, two[(y >> 1) % 4]);
      for (let x = 0; x < 10; x++) put(x - 4.5, -10.5, -.05, two[(x >> 1) % 4]);
      const build = (ox, oy, c, rows) => rows.forEach((r, j) => [...r].forEach((h, i) => { for (let z = 0; z < +h; z++) put(ox + i, oy - j, -.6 + z, c[z % c.length]); }));
      build(-9.5, 8.5, ['#2fae3a', '#2fae3a', '#7fd05a'], ['121', '232', '121']); build(7.5, 3.5, ['#dd1a21', '#fff'], ['11', '22', '11']);
      build(-9.5, -4.5, ['#12a7e0', '#fff', '#12a7e0'], ['13', '13', '22']); build(7.5, -8.5, ['#8d2fa8', '#ff7e14'], ['12', '21', '1']); build(-3.5, -13.5, ['#2fae3a', '#ffffff'], ['1221', '11']); build(1.5, 13.5, ['#1450c4', '#12a7e0'], ['112', '1']);
      const w = Kit.many(geo, k.phys('#fff', { roughness: .22, clearcoat: .6 }), wall); w.castShadow = w.receiveShadow = true; k.add(w);
      return { blocks: same(this.colors, c => ({ geo, mat: k.phys(c, { roughness: .2, clearcoat: .7, clearcoatRoughness: .1 }), shadow: 1 })) };
    },
  },
  {
    id: 'biomas', name: 'Biomas', desc: 'Cubos de hierba, lava y hielo en una isla del cielo',
    font: '"Silkscreen"', ui: { ink: '#ffffff', bg: '#5cb8f2', btn: 'rgba(30,48,66,.82)', btnInk: '#ffffff', go: '#4c9a2a', goInk: '#fff', r: '4px', hud: 'rgba(20,38,56,.6)' },
    colors: ['#8fe3f5', '#f0d264', '#a15be0', '#5fb53a', '#f2571c', '#2f62d8', '#a8692f', '#8a8a8a'],
    cam: { fov: 38, dir: [.16, .34, 1], sway: 1.3 }, die: 'crumble', sound: { wave: 'square', base: 165, vol: .5 }, part: { size: .42, grav: -20, shape: 1 },
    build(k) {
      k.add(Kit.sky(`c=mix(vec3(.72,.91,.98),vec3(.2,.56,.93),smoothstep(-.3,.5,p.y));vec2 s=p-vec2(.16,.36);float d=max(abs(s.x),abs(s.y));c=mix(c,vec3(1.,.97,.75),step(d,.05));c+=vec3(1.,.9,.6)*.25*step(d,.075);`));
      k.add(new THREE.HemisphereLight('#e8f6ff', '#8f8a6a', 1.7), Kit.sun('#fff3d6', 2.4, -8, 14, 12, 2));
      const px = f => Kit.canvas(16, 16, g => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = f(x, y); g.fillRect(x, y, 1, 1); } }, true);
      const shade = (h, a) => '#' + new THREE.Color(h).multiplyScalar(a).getHexString(), n = (h, lo = .7, hi = 1.12) => () => shade(h, rnd(lo, hi)), edge = (x, y) => x === 0 || y === 0 || x === 15 || y === 15;
      const lam = map => new THREE.MeshLambertMaterial({ map }), lit = (map, i) => new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: i });
      const grass = n('#6cc23c'), dirt = n('#8a5a34', .7, 1.15), jag = Array.from({ length: 16 }, () => 4 + rnd(4) | 0);
      const ore = (h, bg) => { const o = n(bg, .75, 1.1), c = n(h, .75, 1.3), s = [[3, 3], [10, 2], [6, 8], [12, 10], [3, 12]]; return px((x, y) => s.some(([a, b]) => Math.abs(x - a) + Math.abs(y - b) < 3) ? c() : o()); };
      const T = {
        ice: px((x, y) => edge(x, y) ? '#dcf9ff' : (x - y + 32) % 11 < 2 ? '#f4feff' : n('#86d8f0', .9, 1.08)()),
        gold: px((x, y) => edge(x, y) ? '#c98d17' : x < 3 || y < 3 ? '#fff0a0' : n('#f7c935', .88, 1.1)()),
        ame: ore('#c875ff', '#55407a'), gS: px((x, y) => y < jag[x] ? grass() : dirt()), gT: px(grass),
        lava: px((x, y) => { const v = Math.sin(x * .8 + Math.sin(y * .7) * 2) + Math.sin(y * .9 + x * .3); return v > .9 ? '#ffe45a' : v > .1 ? '#ff9420' : v > -.8 ? '#e8420f' : '#8f1c08'; }),
        lap: ore('#4f8dff', '#223f96'), log: px((x, y) => [2, 6, 11, 14].includes(x) ? n('#5f3a1a')() : n('#94602f', .85, 1.1)()), ring: px((x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) | 0; return d > 6 ? '#5f3a1a' : d % 2 ? '#d9a868' : '#b98646'; }),
      };
      const mats = [lit(T.ice, .25), lit(T.gold, .2), lit(T.ame, .25), [lam(T.gS), lam(T.gS), lam(T.gT), lam(T.gS), lam(T.gS), lam(T.gS)], lit(T.lava, .75), lit(T.lap, .25), [lam(T.log), lam(T.log), lam(T.ring), lam(T.ring), lam(T.log), lam(T.log)],
        lam(px((x, y) => { const r = y >> 2, o = (x + (r % 2) * 4) % 8; return y % 4 === 3 || o === 7 ? '#565656' : n('#8f8f8f', .85, 1.1)(); }))];
      const geo = new THREE.BoxGeometry(1, 1, 1);
      k.add(Kit.panel('#0d2f50', .72, '#8fd0ff', .2));
      const posts = []; for (let y = -10; y < 11; y++) for (const x of [-5.5, 5.5]) posts.push({ p: [x, y - .5, 0] });
      const w = Kit.many(geo, mats[6], posts); w.castShadow = w.receiveShadow = true; k.add(w);
      // Isla: terreno, árboles y cascada
      const land = [], leaf = [], trunk = [], water = [], cloud = [], white = new THREE.MeshLambertMaterial({ color: '#fff', emissive: '#bfe2f5', emissiveIntensity: .35 });
      const H = (x, z) => z > -3 ? -11 : -11 + Math.floor(Math.max(0, Math.sin(x * .33 + 1) * 3 + Math.cos(z * .5) * 2 + (-z - 3) * .5));
      for (let x = -15; x <= 15; x++) for (let z = -13; z <= 3; z++) { const d = (x / 15.5) ** 2 + ((z + 5) / 9) ** 2; if (d > 1) continue; const h = H(x, z); for (let y = h; y > h - (z > 1 || d > .75 ? 5 * (1 - d) + 2 : 2); y--) (y === h ? land : trunk.d ||= []).push({ p: [x, y, z] }); }
      const tree = (x, z, s = 0) => { const y = H(x, z); for (let i = 1; i < 4 + s; i++) trunk.push({ p: [x, y + i, z] }); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = 0; c < 4; c++) if (Math.abs(a) + Math.abs(b) < (c > 1 ? 2 + (c === 2) : 4)) leaf.push({ p: [x + a, y + 3 + s + c, z + b], c: ['#4fa63a', '#65bd45', '#3f9135'][rnd(3) | 0] }); };
      tree(-8, -2, 1); tree(8, -4, 3); tree(-10, -7, 5); tree(9, 1); tree(3, -9, 6); tree(-3, -8, 5);
      for (let y = 0; y < 14; y++) water.push({ p: [-7, -11 - y, 3.2] });
      const inst = (g, m, l, sh) => { const o = Kit.many(g, m, l); o.castShadow = o.receiveShadow = !!sh; k.add(o); return o; };
      inst(geo, mats[3], land, 1); inst(geo, lam(px(dirt)), trunk.d, 1); inst(geo, mats[6], trunk, 1); inst(geo, new THREE.MeshLambertMaterial({ map: px((x, y) => shade('#ffffff', rnd(.72, 1))) }), leaf, 1);
      inst(geo, new THREE.MeshLambertMaterial({ color: '#4fb4ff', transparent: true, opacity: .85, emissive: '#2a80d8', emissiveIntensity: .5 }), water);
      for (let i = 0; i < 9; i++) { const x = rnd(-24, 24), y = -6 + i * 3.2, z = rnd(-24, -15); for (let j = 0; j < 5; j++) cloud.push({ p: [x + j * 1.8 - 4, y + (j % 2) * .6, z + rnd(2)], s: [2.4, 1 + (j % 3) * .6, 2] }); }
      const cl = inst(geo, white, cloud);
      return { blocks: mats.map(mat => [{ geo, mat, shadow: 1 }]), update() { cl.position.x = Math.sin(time.value * .05) * 7; } };
    },
  },
  {
    id: 'orbita', name: 'Órbita', desc: 'Planetas en fila hacia un agujero negro',
    font: '"Michroma"', ui: { ink: '#eaf6ff', bg: '#03070f', btn: 'rgba(10,26,40,.75)', btnInk: '#a8e6ff', go: '#e8f4ff', goInk: '#06121e', r: '40px' },
    colors: ['#a6e8ff', '#ffc94d', '#e8b98a', '#45c98a', '#e2563a', '#3f7dff', '#c58cff', '#9c948c'],
    cam: { fov: 40, dir: [-.05, .04, 1], sway: 1.6 }, bloom: .8, glowFrom: .72, die: 'hole', spin: .7, sound: { wave: 'sine', base: 175, vol: 1.5 }, part: { add: 1, size: .3, grav: 0 },
    build(k) {
      k.add(Kit.sky(`vec2 q=p*2.;float a=.5;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float n=fbm(q*1.6+fbm(q*2.+t*.02)*1.5),m=fbm(q*3.+9.-t*.01);float band=exp(-pow(q.y*1.5+n*.8-.35,2.)*2.2);
c=vec3(.008,.018,.045)+band*mix(vec3(.02,.24,.36),vec3(.75,.2,.22),smoothstep(.3,.62,m))*n*1.25;c+=vec3(1.,.75,.5)*pow(band*n,4.)*1.6;
for(int i=0;i<3;i++){float s=70.+float(i)*60.;vec2 g=floor(p*s),f=fract(p*s)-.5;float h=hash(g+float(i)*7.);c+=step(.985,h)*smoothstep(.35,.0,length(f))*(.5+.5*sin(t*1.5+h*900.))*mix(vec3(1.,.8,.6),vec3(.7,.9,1.),hash(g+1.));}`));
      k.add(new THREE.AmbientLight('#6f9ac0', .55), Kit.sun('#fff4e0', 3.6, -8, 7, 9));
      k.add(Kit.panel('#030a14', .62, '#5fa8d0', .0));
      const dots = []; for (let x = 0; x <= 10; x++) for (let y = 0; y <= 20; y++) dots.push({ p: [x - 5, y - 10, -.5] });
      k.add(Kit.many(new THREE.CircleGeometry(.035, 8), new THREE.MeshBasicMaterial({ color: '#4d86a8' }), dots));
      k.add(Kit.frame(new THREE.MeshBasicMaterial({ color: '#a8e6ff' }), .05, .05, .02));
      // Gigante gaseoso en primer plano y luna
      const big = mesh(new THREE.SphereGeometry(13, 64, 48), Kit.shader(`void main(){vec3 L=normalize(vec3(-.5,.75,.45));float d=max(dot(vN,L),0.);float y=vN.y*9.+fbm(vec2(vN.x*3.+t*.02,vN.y*12.))*1.6;vec3 c=mix(vec3(.05,.2,.34),vec3(.35,.78,.85),.5+.5*sin(y*2.));c=mix(c,vec3(.95,.9,.8),smoothstep(.6,1.,sin(y*3.1+1.)));vec3 V=normalize(cameraPosition-vW);float f=pow(1.-max(dot(vN,V),0.),2.5);gl_FragColor=vec4(c*d*.8+vec3(.3,.8,1.)*f*(d+.1)*1.5,1.);}`), 3, -24.5, -5); k.add(big);
      const moon = mesh(new THREE.SphereGeometry(1.5, 32, 24), std('#c9b8a8', { roughness: 1 }), 7.5, 9, -6); k.add(moon);
      const tex = (f) => Kit.canvas(128, 64, (g, w, h) => f(g, w, h)), bands = (...c) => tex((g, w, h) => { for (let y = 0; y < h; y++) { g.fillStyle = c[(Math.sin(y * .31) * 2 + y * .21 + 9 | 0) % c.length]; g.fillRect(0, y, w, 1); } });
      const spots = (bg, cs, n, r) => tex((g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const x = rnd(w), y = rnd(h), s = rnd(r * .3, r); g.fillStyle = cs[i % cs.length]; for (const o of [-w, 0, w]) { g.beginPath(); g.ellipse(x + o, y, s * 1.5, s, 0, 0, 7); g.fill(); } } });
      const maps = [bands('#c8f4ff', '#8fdcf5', '#e8fcff', '#a6e8ff'), spots('#ffb22e', ['#ffdf70', '#ff8a14', '#ffd050'], 70, 9), bands('#e8b98a', '#c98a58', '#f5dcb8', '#d8a070'), spots('#1c8fc4', ['#3fc46a', '#2f9e55', '#e8fff4'], 26, 11), spots('#e2563a', ['#b8361f', '#f08a5a', '#8f2a1c'], 40, 7), bands('#2f62e8', '#3f86ff', '#234cc4', '#7fb4ff'), spots('#b478f5', ['#8f4fd8', '#dcb4ff', '#7a3cc0'], 34, 7), spots('#9c948c', ['#6f6862', '#7d756e', '#b5aea6'], 40, 6)];
      const geo = new THREE.SphereGeometry(.47, 28, 20), ring = new THREE.RingGeometry(.54, .74, 40).rotateX(-1.15).rotateZ(.35);
      return {
        blocks: same(this.colors, (c, i) => {
          const l = [{ geo, mat: std('#fff', { map: maps[i], roughness: .75, emissive: i === 1 ? '#ffffff' : '#000', emissiveMap: maps[i], emissiveIntensity: i === 1 ? .9 : 0 }) },
            { geo: new THREE.PlaneGeometry(1.24, 1.24).translate(0, 0, -.1), flat: true, order: 2, mat: Kit.shader('uniform vec3 c;void main(){float d=length(vUv-.5)*1.24;float g=smoothstep(.62,.45,d);float s=.45+.55*smoothstep(-.5,.5,vUv.y-vUv.x);gl_FragColor=vec4(c*s,g*g*.85);}', { c: { value: rgb(c) } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) }];
          if (i === 2) l.push({ geo: ring, flat: true, mat: new THREE.MeshBasicMaterial({ color: '#ffe0b8', side: THREE.DoubleSide, transparent: true, opacity: .85 }) });
          return l;
        }),
        update(dt) { moon.rotation.y += dt * .2; moon.position.x = 7.5 + Math.sin(time.value * .1) * 1.5; },
      };
    },
  },
  {
    id: 'tinta', name: 'Tinta', desc: 'Pincel y montañas sobre papel de arroz',
    font: '"Yuji Boku"', ui: { ink: '#1d1a18', bg: '#efe5d0', btn: 'rgba(255,251,240,.75)', btnInk: '#1d1a18', go: '#c22d1c', goInk: '#fff', r: '50% 46% 52% 48%' },
    colors: ['#1d1a18', '#c22d1c', '#6d675f', '#2f5d6e', '#8f2417', '#3b3633', '#b08a4a', '#a39d92'],
    cam: { fov: 36, dir: [0, 0, 1], sway: 1.4 }, die: 'ink', sound: { wave: 'sine', base: 220, vol: 1.6 }, part: { size: .75, grav: -1, shape: 3 },
    build(k) {
      k.add(Kit.sky(`c=vec3(.945,.905,.825)-.05*fbm(p*vec2(90.,14.))-.03*fbm(p*8.);float d=length(p-vec2(.1,.3));c=mix(c,vec3(.8,.19,.12),smoothstep(.092,.088,d+.004*noise(p*60.))*(.8+.2*fbm(p*20.)));
for(int i=0;i<4;i++){float f=float(i),x=p.x*(1.6+f*.5)+f*7.3+t*.004*(f+1.);float h=.24-f*.17+(fbm(vec2(x*2.2,f))-.5)*(.42-f*.03)+abs(noise(vec2(x*5.,f+4.))-.5)*.07;float e=h-p.y;float w=smoothstep(0.,.006,e)*exp(-max(e,0.)*(7.-f))*(.32+f*.17);w*=.72+.5*fbm(vec2(p.x*24.,p.y*7.+f*3.));w+=smoothstep(.007,0.,abs(e-.003))*.22*noise(vec2(p.x*30.,f));c=mix(c,vec3(.13,.14,.16),clamp(w,0.,.92));}
float mist=fbm(vec2(p.x*3.-t*.03,p.y*7.));c=mix(c,vec3(.95,.92,.85),smoothstep(.45,.75,mist)*.55);`));
      k.add(Kit.panel('#f7f0e0', .8, '#8f8574', .32));
      const brush = (w, h, color, n, a, dry) => (g) => { // muchas cerdas paralelas con bordes irregulares
        g.lineCap = 'round'; for (let i = 0; i < n; i++) { const y = h * (.09 + .82 * i / n), x0 = w * (.05 + rnd(.05)), x1 = w * (.95 - rnd(.05)); g.strokeStyle = color; g.globalAlpha = a * rnd(.55, 1); g.lineWidth = h / n * rnd(1, 2.4); g.beginPath(); g.moveTo(x0, y + rnd(-2, 2)); g.bezierCurveTo(w * .35, y + rnd(-3, 3), w * .65, y + rnd(-3, 3), x1, y + rnd(-2, 2)); g.stroke(); }
        g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; for (let i = 0; i < dry; i++) { g.lineWidth = rnd(.4, 1.8); const y = rnd(h), x = rnd(w * .3, w); g.globalAlpha = rnd(.2, .8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(w * .5), y + rnd(-2, 2)); g.stroke(); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      };
      const S = 128, mark = [
        g => {}, g => { g.strokeStyle = '#fbeedd'; g.lineWidth = 7; g.strokeRect(33, 33, 62, 62); g.beginPath(); g.moveTo(64, 33); g.lineTo(64, 95); g.stroke(); },
        g => { g.strokeStyle = '#1d1a18'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.arc(64, 64, 30, .3, 5.9); g.stroke(); },
        g => { g.strokeStyle = '#f3ecdc'; g.lineWidth = 5; for (const y of [48, 72, 96]) for (const x of [32, 64, 96]) { g.beginPath(); g.arc(x, y, 14, Math.PI, 0); g.stroke(); } },
        g => { g.fillStyle = '#fbeedd'; g.beginPath(); g.arc(64, 64, 19, 0, 7); g.fill(); },
        g => { g.strokeStyle = '#f3ecdc'; g.lineWidth = 6; g.lineCap = 'round'; for (const x of [40, 64, 88]) { g.beginPath(); g.moveTo(x + 8, 34); g.lineTo(x - 8, 94); g.stroke(); } },
        g => { g.fillStyle = '#1d1a18'; for (const [x, y] of [[42, 42], [86, 42], [64, 64], [42, 86], [86, 86]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } },
        g => { g.strokeStyle = '#3b3633'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(38, 38); g.lineTo(90, 90); g.moveTo(90, 38); g.lineTo(38, 90); g.stroke(); },
      ];
      const alpha = [.6, .6, .26, .5, .6, .42, .42, .4], tx = this.colors.map((c, i) => Kit.canvas(S, S, g => { brush(S, S, c, 24, alpha[i], i === 0 ? 34 : 14)(g); mark[i](g); }));
      const bar = (w, h, x, y, r) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: Kit.canvas(1024, 40, brush(1024, 40, '#1d1a18', 10, .8, 60)), transparent: true, depthWrite: false }), x, y, .1); m.rotation.z = r; k.add(m); };
      bar(21.4, .5, -5.25, -.1, Math.PI / 2); bar(21.4, .5, 5.25, -.1, -Math.PI / 2); bar(11.6, .55, 0, -10.25, 0);
      // Bambú en primer plano
      const bam = Kit.canvas(512, 1024, (g, w, h) => {
        for (const [x, s, a] of [[120, 34, .85], [215, 20, .4]]) for (let i = 0; i < 6; i++) { const y = i * 180 - 20, m = g.createLinearGradient(x - s, 0, x + s, 0); m.addColorStop(0, `rgba(29,30,30,${a})`); m.addColorStop(.5, `rgba(90,95,90,${a * .5})`); m.addColorStop(1, `rgba(29,30,30,${a * .9})`); g.fillStyle = m; g.beginPath(); g.roundRect(x - s + i * 5, y, s * 2, 170, 9); g.fill(); }
        const leaf = (x, y, r, l, a) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = `rgba(29,30,30,${a})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .35, -l * .12, l, 0); g.quadraticCurveTo(l * .35, l * .1, 0, 0); g.fill(); g.restore(); };
        for (const [x, y] of [[150, 160], [170, 340], [150, 700], [240, 520]]) for (let i = 0; i < 6; i++) leaf(x + i * 14, y + i * 8, -.5 + i * .42, rnd(110, 200), rnd(.45, .9));
      });
      const plant = (x, y, s, flip) => { const m = mesh(new THREE.PlaneGeometry(9 * s, 18 * s), new THREE.MeshBasicMaterial({ map: bam, transparent: true, depthWrite: false, side: THREE.DoubleSide }), x, y, -2.5); m.scale.x = flip; m.renderOrder = -8; k.add(m); return m; };
      const A = plant(-6.2, 4.5, 1, 1), B = plant(8.6, -6, .8, -1);
      const geo = new THREE.PlaneGeometry(1.04, 1.04);
      return {
        blocks: tx.map(map => [{ geo, order: 1, mat: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }) }]),
        update(dt, k) { A.rotation.z = Math.sin(time.value * .6) * .02; B.rotation.z = Math.sin(time.value * .5 + 1) * .025; if (Math.random() < dt * 1.6) k.emit(rnd(-9, 9), 13, 1, Math.random() < .6 ? '#c22d1c' : '#d98a80', { vx: rnd(-1, .4), vy: -1.4, v: .3, size: .42, life: 11, g: 0, wave: 1 }); },
      };
    },
  },
  {
    id: 'magma', name: 'Magma', desc: 'Obsidiana que se agrieta sobre un lago de lava',
    font: '"Bungee"', ui: { ink: '#ffe9d2', bg: '#140504', btn: 'rgba(38,12,8,.82)', btnInk: '#ffae5c', go: '#ff5a14', goInk: '#1c0500', r: '10px' },
    colors: ['#38c8ff', '#ffd21f', '#e04cff', '#4dff7a', '#ff2a12', '#5a6bff', '#ff8412', '#8f7f78'],
    cam: { fov: 44, dir: [.08, .16, 1], sway: 1 }, bloom: .95, glowFrom: .62, die: 'melt', sound: { wave: 'sawtooth', base: 98, vol: .7 }, part: { add: 1, size: .34, grav: 5 },
    build(k) {
      k.add(Kit.sky(`float n=fbm(p*5.);c=mix(vec3(.34,.07,.02),vec3(.05,.015,.02),smoothstep(-.35,.35,p.y+n*.2));c+=vec3(.7,.17,.02)*exp(-abs(p.y+.3)*7.)*(.5+.5*fbm(vec2(p.x*4.,p.y*3.-t*.25)));
for(int i=0;i<3;i++){float f=float(i),r=fbm(vec2(p.x*(5.+f*2.)+f*9.,f*3.))*.36;float top=-.36+r+abs(p.x)*(.75-f*.12)-f*.07;float e=top-p.y;if(e>0.){c=mix(vec3(.2,.05,.03),vec3(.035,.012,.015),f*.4)*(.6+fbm(p*26.)*.8);c+=vec3(1.,.35,.05)*exp(-e*70.)*.32;}}
float fx=abs(abs(p.x+.012*sin(p.y*22.))-.245);float fw=.02+.01*noise(vec2(p.y*7.-0.,3.));float fl=smoothstep(fw,fw*.3,fx)*smoothstep(.38,.3,p.y);c=mix(c,mix(vec3(1.,.28,.02),vec3(1.,.8,.25),fbm(vec2(p.x*70.,p.y*9.+t*1.5)))*1.1,fl);
if(p.y<-.3){float z=.1/(-.24-p.y);vec2 q=vec2(p.x*z*8.,z*5.);float k=crack(q+fbm(q+t*.12)*.9+vec2(0.,t*.12));c=mix(vec3(1.25,.55,.1),vec3(.16,.03,.015),smoothstep(.04,.34,k));c+=vec3(.5,.12,.0)*smoothstep(-.42,-.3,p.y);}`));
      const lamp = new THREE.PointLight('#ff6a1e', 260, 60); lamp.position.set(0, -13, 5); k.add(lamp, new THREE.AmbientLight('#ff9a70', .7));
      k.add(Kit.panel('#0a0304', .82, '#a03c18', .26));
      k.add(Kit.frame(std('#4a3230', { roughness: .8, flatShading: true }), .55, 1.2, .16));
      const geo = Kit.roundBox(.97, .97, .9, .13, 3);
      return {
        blocks: same(this.colors, (c, i) => ({ geo, mat: Kit.shader(`uniform vec3 c;uniform float s;void main(){vec2 w=abs(vN.z)>.5?vW.xy:abs(vN.y)>.5?vW.xz:vW.zy;float n=crack(w*1.7+s),n2=crack(w*3.6+s+5.);float pl=.72+.28*sin(t*1.8+vW.x*.8+vW.y*.6);
vec2 q=abs(vUv-.5);float e=max(q.x,q.y);float li=max(dot(vN,normalize(vec3(-.4,.7,.6))),0.);vec3 o=mix(vec3(.05,.04,.05),vec3(.19,.15,.17),fbm(w*6.))*(.45+li*1.1)+c*.09;o+=vec3(1.,.8,.7)*pow(li,14.)*.2;
float g=smoothstep(.13,.0,n)+smoothstep(.07,.0,n2)*.4;o+=c*exp(-n*7.)*.6*pl;o=mix(o,mix(c,vec3(1.,1.,.88),smoothstep(.05,.0,n)*.55)*1.2*pl,clamp(g,0.,1.));o+=c*smoothstep(.36,.46,e)*.45;gl_FragColor=vec4(o*vF,1.);}`, { c: { value: rgb(c) }, s: { value: i * 3.7 } }) })),
        update(dt, k) { if (Math.random() < dt * 14) k.emit(rnd(-10, 10), -14, rnd(-3, 3), Math.random() < .5 ? '#ff7a1a' : '#ffc040', { vx: rnd(-.6, .6), vy: rnd(2, 5), v: .4, size: rnd(.12, .32), life: 6, g: .2, wave: 1 }); lamp.intensity = 240 + Math.sin(time.value * 7) * 24; },
      };
    },
  },
  {
    id: 'pixel', name: 'Píxel', desc: 'Consola de bolsillo con cuatro tonos y trama',
    font: '"Press Start 2P"', ui: { ink: '#16240f', bg: '#b9cc62', btn: '#16240f', btnInk: '#cfe07a', go: '#16240f', goInk: '#cfe07a', r: '0px', hud: '#cfe07a' },
    colors: ['#000000', '#555555', '#000000', '#555555', '#000000', '#555555', '#000000', '#555555'], lcd: ['#16240f', '#46622a', '#8aa544', '#cfe07a'],
    cam: { fov: 4, dir: [0, 0, 1], sway: 0 }, die: 'blink', sound: { wave: 'square', base: 262, vol: .55 }, part: { size: .4, grav: -16, shape: 1 },
    build(k) {
      k.scene.background = new THREE.Color('#d8d8d8');
      k.add(new THREE.AmbientLight('#fff', .5), Kit.sun('#fff', 2.8, -6, 8, 6));
      const p = Kit.panel('#ffffff', 1, '#ffffff', 0); k.add(p);
      const G = ['#000', '#555', '#aaa', '#fff'], art = rows => Kit.canvas(10, 10, g => rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') { g.fillStyle = G[c]; g.fillRect(x, y, 1, 1); } })), true);
      const box = f => ['0000000000', ...Array.from({ length: 8 }, (_, y) => '0' + Array.from({ length: 8 }, (_, x) => f(x, y)).join('') + '0'), '0000000000'], d = (x, y) => Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));
      const maps = [box((x, y) => (x + y) % 4 < 2 ? 1 : 2), box((x, y) => d(x, y) > 3 ? 3 : d(x, y) < 1 ? 0 : 2), box((x, y) => d(x, y) > 3 ? 1 : d(x, y) > 2 ? 3 : d(x, y) > 1 ? 1 : 3), box((x, y) => x === 0 || y === 0 ? 3 : x === 7 || y === 7 ? 0 : 1), box((x, y) => d(x, y) < 2 ? 3 : 0), box((x, y) => x === 0 || y === 0 ? 3 : 2), box((x, y) => (x + y) % 2 ? 1 : 3), box((x, y) => x === y || x === 7 - y ? 0 : 1)].map(art);
      const wall = art(['1111111110', '1222222210', '1222222210', '1111111110', '0000000000', '1111011111', '2221012222', '2221012222', '1111011111', '0000000000']), posts = [];
      for (let y = -10; y < 11; y++) for (const x of [-5.5, 5.5]) posts.push({ p: [x, y - .5, 0] }); for (let x = 0; x < 10; x++) posts.push({ p: [x - 4.5, -10.5, 0] });
      const geo = new THREE.PlaneGeometry(1, 1); k.add(Kit.many(geo, new THREE.MeshBasicMaterial({ map: wall }), posts));
      // Sólidos girando al fondo, reducidos a trama
      const solid = [new THREE.IcosahedronGeometry(3.4), new THREE.TorusGeometry(2.6, 1.1, 8, 14), new THREE.OctahedronGeometry(3), new THREE.BoxGeometry(4, 4, 4), new THREE.ConeGeometry(2.6, 5, 5)];
      const spin = [[-7, 8], [7.4, 3], [-7.6, -3], [7, -8], [-5, -14], [5, 14], [-14, 3], [15, -1], [-15, -9], [15, 10]].map(([x, y], i) => { const m = mesh(solid[i % 5], new THREE.MeshLambertMaterial({ color: '#c4c4c4', flatShading: true }), x, y, -8); k.add(m); return m; });
      return { blocks: maps.map(map => [{ geo, mat: new THREE.MeshBasicMaterial({ map }) }]), update(dt) { spin.forEach((m, i) => { m.rotation.x += dt * (.3 + i * .04); m.rotation.y += dt * .4; }); } };
    },
  },
];
