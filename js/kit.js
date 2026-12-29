// Piezas comunes para construir los mundos: shaders, geometrías, texturas, luces y posprocesado.
const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.;a*=.5;}return s;}
// grietas: 0 en el borde entre celdas de Voronoi
float crack(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=vec2(hash(n+g),hash(n+g+31.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
`;
const time = { value: 0 }, aspect = { value: 1 };
const rgb = h => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

const Kit = {
  // Material con shader propio; admite instancias. Los colores van en sRGB directo.
  shader(frag, uniforms = {}, opt = {}) {
    return new THREE.ShaderMaterial({
      uniforms: { t: time, aspect, ...uniforms }, ...opt,
      vertexShader: `varying vec2 vUv;varying vec3 vW,vN;varying float vF;
void main(){vUv=uv;vec4 p=vec4(position,1.);vN=normal;vF=1.;
#ifdef USE_INSTANCING
p=instanceMatrix*p;vN=mat3(instanceMatrix)*vN;
#endif
#ifdef USE_INSTANCING_COLOR
vF=instanceColor.r;
#endif
vN=normalize(vN);p=modelMatrix*p;vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `uniform float t,aspect;varying vec2 vUv;varying vec3 vW,vN;varying float vF;${NOISE}${frag}`,
    });
  },
  // Fondo a pantalla completa. En el shader, p.y va de -.5 a .5.
  sky(body, uniforms = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { t: time, aspect, ...uniforms }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `uniform float t,aspect;varying vec2 vUv;${NOISE}void main(){vec2 p=(vUv-.5)*vec2(aspect,1.);vec3 c;${body}gl_FragColor=vec4(c,1.);}`,
    }));
    m.renderOrder = -100; m.frustumCulled = false; return m;
  },
  roundBox(w, h, d, r, k = 3) {
    const s = k * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, s, s, s), { position: p, normal: n, uv: u } = g.attributes;
    const half = [w / 2 - r, h / 2 - r, d / 2 - r], v = new THREE.Vector3(), per = p.count / 6;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const sx = Math.sign(v.x), sy = Math.sign(v.y), sz = Math.sign(v.z); v.normalize();
      const x = sx * half[0] + v.x * r, y = sy * half[1] + v.y * r, z = sz * half[2] + v.z * r, f = i / per | 0;
      p.setXYZ(i, x, y, z); n.setXYZ(i, v.x, v.y, v.z);
      u.setXY(i, f < 2 ? z / d + .5 : x / w + .5, f === 2 || f === 3 ? z / d + .5 : y / h + .5);
    }
    return g;
  },
  merge(...list) {
    const g = new THREE.BufferGeometry(), src = list.map(x => x.index ? x.toNonIndexed() : x);
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = new Float32Array(src.reduce((n, x) => n + x.attributes[k].array.length, 0)); let o = 0;
      for (const x of src) { a.set(x.attributes[k].array, o); o += x.attributes[k].array.length; }
      g.setAttribute(k, new THREE.BufferAttribute(a, s));
    }
    return g;
  },
  canvas(w, h, draw, pixel) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4;
    if (pixel) { x.magFilter = x.minFilter = THREE.NearestFilter; x.generateMipmaps = false; }
    return x;
  },
  // Fondo del tablero con cuadrícula fina
  panel(color, op, line, lop, z = -.52) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 20), Kit.shader(
      `uniform vec3 a,b;uniform float o,l;void main(){vec2 g=abs(fract(vUv*vec2(10.,20.)+.5)-.5);float k=smoothstep(.035,.01,min(g.x,g.y))*l;gl_FragColor=vec4(mix(a,b,k),max(o,k));}`,
      { a: { value: rgb(color) }, b: { value: rgb(line) }, o: { value: op }, l: { value: lop } }, { transparent: true, depthWrite: false }));
    m.position.z = z; m.renderOrder = -5; return m;
  },
  frame(mat, w = .3, d = 1, r = .1, z = 0) {
    const g = new THREE.Group(), add = (x, y, a, b) => {
      const m = new THREE.Mesh(Kit.roundBox(a, b, d, r), mat);
      m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m);
    };
    add(-5 - w / 2 - .04, -w / 2, w, 20 + w); add(5 + w / 2 + .04, -w / 2, w, 20 + w); add(0, -10 - w / 2 - .04, 10 + w * 2, w);
    return g;
  },
  sun(color, power, x, y, z, blur) {
    const l = new THREE.DirectionalLight(color, power); l.position.set(x, y, z);
    if (blur) {
      l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = blur;
      Object.assign(l.shadow.camera, { left: -13, right: 13, top: 16, bottom: -16, near: 1, far: 80 });
    }
    return l;
  },
  // Entorno de estudio con cajas de luz, para reflejos en materiales brillantes
  env(renderer, top, bottom) {
    const s = new THREE.Scene(), box = (k, x, y, z, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    const g = new THREE.SphereGeometry(20, 24, 16), a = new THREE.Color(top), b = new THREE.Color(bottom), col = [], c = new THREE.Color();
    for (let i = 0; i < g.attributes.position.count; i++) { c.lerpColors(b, a, g.attributes.position.getY(i) / 40 + .5); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    box(9, -7, 9, 7, 6, 4); box(4, 9, 3, 6, 2, 9);
    const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, .03); p.dispose(); return rt;
  },
  // Decoración instanciada: list = [{p:[x,y,z], s, c, r}]
  many(geo, mat, list) {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((e, i) => {
      o.position.set(...e.p); o.rotation.set(...(e.r || [0, 0, 0]));
      if (Array.isArray(e.s)) o.scale.set(...e.s); else o.scale.setScalar(e.s || 1);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (e.c) m.setColorAt(i, c.set(e.c));
    });
    m.frustumCulled = false; return m;
  },
};

// Posprocesado: resplandor (bloom) o pantalla LCD de baja resolución.
class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.Camera();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    const mat = (u, f) => new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${f}`,
    });
    const tex = () => ({ value: null });
    this.bright = mat({ m: tex(), th: { value: .6 } }, 'uniform sampler2D m;uniform float th;void main(){vec3 c=min(texture2D(m,v).rgb,vec3(3.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th+.35,l),1.);}');
    this.blur = mat({ m: tex(), d: { value: new THREE.Vector2() } }, 'uniform sampler2D m;uniform vec2 d;void main(){vec3 c=texture2D(m,v).rgb*.204;c+=(texture2D(m,v+d*1.41).rgb+texture2D(m,v-d*1.41).rgb)*.304;c+=(texture2D(m,v+d*3.29).rgb+texture2D(m,v-d*3.29).rgb)*.094;gl_FragColor=vec4(c,1.);}');
    this.mix = mat({ m: tex(), a: tex(), b: tex(), k: { value: 1 } }, `uniform sampler2D m,a,b;uniform float k;void main(){vec3 c=texture2D(m,v).rgb+(texture2D(a,v).rgb*.55+texture2D(b,v).rgb*.75)*k;
c=mix(c,1.-exp(-c*1.6),smoothstep(1.,2.,max(c.r,max(c.g,c.b))));vec2 q=v-.5;c*=1.-dot(q,q)*.7;c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/200.;gl_FragColor=vec4(c,1.);}`);
    this.lcd = mat({ m: tex(), px: { value: 1 }, H: { value: 1 }, g: { value: new THREE.Vector2() }, pal: { value: [] } }, `uniform sampler2D m;uniform float px,H;uniform vec2 g;uniform vec3 pal[4];
float by(vec2 p){p=mod(p,4.);float x=p.x,y=p.y;vec4 r=y<1.?vec4(0,8,2,10):y<2.?vec4(12,4,14,6):y<3.?vec4(3,11,1,9):vec4(15,7,13,5);return ((x<1.?r.x:x<2.?r.y:x<3.?r.z:r.w)+.5)/16.;}
void main(){vec2 f=vec2(gl_FragCoord.x,H-gl_FragCoord.y)/px,p=floor(f),q=fract(f);float l=dot(texture2D(m,vec2(p.x+.5,g.y-p.y-.5)/g).rgb,vec3(.3,.59,.11));
int i=int(clamp(floor(l*3.+by(p)*.9+.05),0.,3.));vec3 c=i==0?pal[0]:i==1?pal[1]:i==2?pal[2]:pal[3];float e=1.2/px;float s=step(e,q.x)*step(e,q.y);c=mix(mix(c,pal[3],.28),c,s);gl_FragColor=vec4(c,1.);}`);
  }
  target(w, h, opt = {}) {
    const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...opt });
    // Hace que Three escriba sRGB en el buffer, igual que en pantalla
    t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; return t;
  }
  free() { for (const k of ['main', 'a1', 'a2', 'b1', 'b2']) { this[k]?.dispose(); this[k] = null; } }
  size(w, h, theme, cell) {
    this.free(); w = Math.round(w); h = Math.round(h); this.mode = theme.lcd ? 'lcd' : theme.bloom ? 'bloom' : null;
    if (this.mode === 'bloom') {
      this.main = this.target(w, h, { depthBuffer: true, samples: 4 });
      const s = (k, d) => { this[k] = this.target(Math.ceil(w / d), Math.ceil(h / d)); };
      s('a1', 4); s('a2', 4); s('b1', 12); s('b2', 12); this.mix.uniforms.k.value = theme.bloom; this.bright.uniforms.th.value = theme.glowFrom || .6;
    }
    if (this.mode === 'lcd') {
      const px = this.px = cell / 10; this.gw = Math.ceil(w / px); this.gh = Math.ceil(h / px);
      this.main = this.target(this.gw, this.gh, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      const u = this.lcd.uniforms; u.px.value = px; u.H.value = h; u.g.value.set(this.gw, this.gh); u.pal.value = theme.lcd.map(rgb);
    }
  }
  pass(mat, u, to) { for (const k in u) mat.uniforms[k].value = u[k]; this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.quad, this.cam); }
  render(scene, cam) {
    const r = this.r;
    if (!this.mode) { r.setRenderTarget(null); r.render(scene, cam); return; }
    r.setRenderTarget(this.main); r.render(scene, cam);
    if (this.mode === 'lcd') return this.pass(this.lcd, { m: this.main.texture }, null);
    const blur = (src, a, b) => {
      const d = this.blur.uniforms.d.value;
      d.set(1 / a.width, 0); this.pass(this.blur, { m: src.texture }, b);
      d.set(0, 1 / a.height); this.pass(this.blur, { m: b.texture }, a);
    };
    this.pass(this.bright, { m: this.main.texture }, this.a1);
    blur(this.a1, this.a1, this.a2); blur(this.a1, this.b1, this.b2); blur(this.b1, this.b1, this.b2);
    this.pass(this.mix, { m: this.main.texture, a: this.a1.texture, b: this.b1.texture }, null);
  }
}
