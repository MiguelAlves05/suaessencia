/* =============================================
   HERO 3D — frasco de vidro que refrata o título
   Fonte: js/src/hero3d.js  →  build: js/hero3d.min.js
   (ver README, seção "Frontend: build do hero 3D")
   ============================================= */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Group, Mesh, Shape, ExtrudeGeometry,
  CylinderGeometry, PlaneGeometry, BoxGeometry, SphereGeometry, MeshPhysicalMaterial,
  MeshStandardMaterial, MeshBasicMaterial, PMREMGenerator, CanvasTexture, SRGBColorSpace,
  ACESFilmicToneMapping, BackSide, DirectionalLight, BufferGeometry, Float32BufferAttribute,
  Points, PointsMaterial, AdditiveBlending, MathUtils, Vector2,
} from 'three';

const hero    = document.querySelector('.hero');
const canvas  = document.getElementById('heroCanvas');
const titulo  = document.querySelector('.hero-titulo');

const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const leve = matchMedia('(max-width: 760px), (pointer: coarse)').matches;

function temWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

if (hero && canvas && titulo && temWebGL()) iniciar().catch(() => hero.classList.remove('tem-3d'));

async function iniciar() {
  await document.fonts.ready;

  /* ── Renderer, cena, câmera ── */
  const renderer = new WebGLRenderer({ canvas, antialias: !leve, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, leve ? 1.25 : 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.transmissionResolutionScale = leve ? 0.6 : 1;

  const scene  = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  scene.environment = estudio(renderer);
  scene.environmentIntensity = 1.15;

  /* ── Fundo: brilho quente + título desenhado (o vidro refrata isso) ── */
  const fundoCanvas = document.createElement('canvas');
  const fundoCtx = fundoCanvas.getContext('2d');
  const fundoTex = new CanvasTexture(fundoCanvas);
  fundoTex.colorSpace = SRGBColorSpace;
  scene.background = fundoTex;

  /* ── Frasco ── */
  const frasco = new Group();
  scene.add(frasco);

  const L = 1.55, A = 1.95, P = 0.78, BEV = 0.14;         // largura, altura, profundidade, chanfro
  const corpoGeo = new ExtrudeGeometry(retArredondado(L, A, 0.26), {
    depth: P, bevelEnabled: true, bevelSize: BEV, bevelThickness: BEV,
    bevelSegments: leve ? 4 : 8, curveSegments: leve ? 12 : 28,
  });
  corpoGeo.center();

  const vidro = new MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.035,
    transmission: 1, thickness: 0.85, ior: 1.5,
    clearcoat: 1, clearcoatRoughness: 0.04,
    specularIntensity: 1, envMapIntensity: 1.5,
    attenuationColor: new Color('#f3e6d0'), attenuationDistance: 6,
    dispersion: leve ? 0 : 0.35,
  });
  const corpo = new Mesh(corpoGeo, vidro);
  frasco.add(corpo);

  // Líquido: opaco e quente, visto através do vidro (refratado de verdade)
  const nivel = 0.4;                                     // fração da altura interna
  const liqA = (A - 0.42) * nivel;
  const liqGeo = new ExtrudeGeometry(retArredondado(L - 0.1, liqA, 0.2), {
    depth: P + 0.04, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03,
    bevelSegments: 3, curveSegments: 16,
  });
  liqGeo.center();
  pintarGradiente(liqGeo, new Color('#6b2f0b'), new Color('#e9a24c'));
  const liquido = new Mesh(liqGeo, new MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.12, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.1,
    emissive: new Color('#8a4a14'), emissiveIntensity: 0.35,
    sheen: 0.25, sheenColor: new Color('#f2c27a'),
  }));
  liquido.position.y = -A / 2 + 0.12 + liqA / 2;
  frasco.add(liquido);

  // Gargalo, anel rose gold e tampa champagne
  const ouro = new MeshPhysicalMaterial({
    color: new Color('#d9b878'), metalness: 1, roughness: 0.26,
    clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.6,
  });
  const rose = new MeshPhysicalMaterial({
    color: new Color('#c88a86'), metalness: 1, roughness: 0.3, envMapIntensity: 1.5,
  });
  const topoCorpo = A / 2 + BEV;
  const gargalo = new Mesh(new CylinderGeometry(0.2, 0.22, 0.16, 48), ouro);
  gargalo.position.y = topoCorpo + 0.08;
  frasco.add(gargalo);

  const tampa = new Group();
  const anel = new Mesh(new CylinderGeometry(0.36, 0.36, 0.06, 64), rose);
  anel.position.y = 0.03;
  const cilindro = new Mesh(new CylinderGeometry(0.34, 0.34, 0.78, 64), ouro);
  cilindro.position.y = 0.06 + 0.39;
  const topoTampa = new Mesh(new CylinderGeometry(0.3, 0.34, 0.05, 64), ouro);
  topoTampa.position.y = 0.06 + 0.78 + 0.025;
  tampa.add(anel, cilindro, topoTampa);
  tampa.position.y = topoCorpo + 0.16;
  frasco.add(tampa);

  // Rótulo gravado na face frontal
  const rotulo = new Mesh(
    new PlaneGeometry(1.0, 0.34),
    new MeshStandardMaterial({ map: texturaRotulo(), transparent: true, metalness: 1, roughness: 0.3, color: new Color('#e8cf9a') })
  );
  rotulo.position.set(0, -A / 2 + 0.12 + liqA * 0.5, P / 2 + BEV + 0.004);
  frasco.add(rotulo);

  // Luz que segue o cursor (realce dinâmico no metal e no vidro)
  const luz = new DirectionalLight(0xfff1dc, 1.4);
  luz.position.set(3, 4, 6);
  scene.add(luz);

  // Poça de luz sob o frasco
  const poca = new Mesh(
    new PlaneGeometry(4.2, 1.4),
    new MeshBasicMaterial({ map: texturaPoca(), transparent: true, blending: AdditiveBlending, depthWrite: false })
  );
  poca.rotation.x = -Math.PI / 2;
  poca.position.y = -A / 2 - BEV - 0.02;
  frasco.add(poca);

  /* ── Partículas ── */
  const N = leve ? 50 : 140;
  const pos = new Float32Array(N * 3);
  const sementes = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3]     = MathUtils.randFloatSpread(7);
    pos[i * 3 + 1] = MathUtils.randFloatSpread(5);
    pos[i * 3 + 2] = MathUtils.randFloat(-1.5, 2.5);
    sementes[i] = Math.random() * 100;
  }
  const partGeo = new BufferGeometry();
  partGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const particulas = new Points(partGeo, new PointsMaterial({
    size: 0.035, map: texturaPonto(), color: new Color('#e9cf98'),
    transparent: true, opacity: 0.7, depthWrite: false, blending: AdditiveBlending,
  }));
  scene.add(particulas);

  /* ── Estado de animação ── */
  const estado = { progresso: 0, entrada: reduzMovimento ? 1 : 0 };
  const mouse = new Vector2(), mouseSuave = new Vector2();
  let largura = 0, altura = 0, escalaFrasco = 1, baseY = 0;

  function medir() {
    largura = hero.clientWidth;
    altura  = hero.clientHeight;
    renderer.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    camera.updateProjectionMatrix();

    // altura visível no plano z=0
    const visH = 2 * camera.position.z * Math.tan(MathUtils.degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    const pxParaMundo = visH / altura;
    if (camera.aspect < 0.85) {
      // retrato: o frasco ocupa o vão entre o título e o texto de baixo
      const base = hero.getBoundingClientRect();
      const topo = titulo.getBoundingClientRect().bottom - base.top;
      const pe = hero.querySelector('.hero-pe').getBoundingClientRect().top - base.top;
      const vao = Math.max(120, pe - topo);
      escalaFrasco = Math.min((vao * 0.82 * pxParaMundo) / 3.3, visW * 0.5 / (L + 2 * BEV));
      const centroPx = topo + vao / 2;
      baseY = (altura / 2 - centroPx) * pxParaMundo - 0.53 * escalaFrasco;
    } else {
      escalaFrasco = Math.min(visH * 0.56 / 3.3, visW * 0.62 / (L + 2 * BEV));
      baseY = -visH * 0.03;
    }

    const dpr = Math.min(devicePixelRatio, leve ? 1 : 1.5);
    fundoCanvas.width  = Math.round(largura * dpr);
    fundoCanvas.height = Math.round(altura * dpr);
    desenharFundo();
  }

  // Lê a posição real de cada linha do <h1> e desenha igual no canvas,
  // para o título "atrás" do vidro coincidir pixel a pixel com o HTML.
  function desenharFundo() {
    const c = fundoCtx, W = fundoCanvas.width, H = fundoCanvas.height;
    const k = W / largura;
    const p = estado.progresso, e = estado.entrada;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);

    const g = c.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, Math.max(W, H) * 0.55);
    g.addColorStop(0, `rgba(92, 58, 30, ${0.55 * e})`);
    g.addColorStop(0.45, `rgba(40, 24, 12, ${0.45 * e})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    const base = hero.getBoundingClientRect();
    const linhas = titulo.querySelectorAll('.linha');
    const estilo = getComputedStyle(titulo);
    const tam = parseFloat(estilo.fontSize);
    c.font = `${estilo.fontStyle} ${estilo.fontWeight} ${tam * k}px ${estilo.fontFamily}`;
    if ('letterSpacing' in c) c.letterSpacing = `${parseFloat(estilo.letterSpacing || 0) * k || 0}px`;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';

    linhas.forEach((ln, i) => {
      const r = ln.getBoundingClientRect();
      const afast = (i === 0 ? -1 : 1) * p * altura * 0.22;
      const x = (r.left - base.left) * k;
      // baseline: aproxima pela métrica real da fonte
      const m = c.measureText(ln.textContent);
      const asc = m.fontBoundingBoxAscent ?? tam * k * 0.9;
      const desc = m.fontBoundingBoxDescent ?? tam * k * 0.25;
      const y = (r.top - base.top) * k + ((r.height * k) - (asc + desc)) / 2 + asc + afast;
      const alfa = e * (1 - p * 0.75);
      c.fillStyle = `rgba(243, 236, 224, ${alfa})`;
      c.fillText(ln.textContent, x, y);
    });
    fundoTex.needsUpdate = true;
  }

  medir();
  hero.classList.add('tem-3d');

  /* ── Interações ── */
  if (!reduzMovimento && !leve) {
    hero.addEventListener('pointermove', ev => {
      const r = hero.getBoundingClientRect();
      mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, ((ev.clientY - r.top) / r.height) * 2 - 1);
    });
    hero.addEventListener('pointerleave', () => mouse.set(0, 0));
  }

  let redesenhar = false;
  const { gsap, ScrollTrigger } = window;
  if (!reduzMovimento && gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    // Entrada: o frasco emerge da escuridão
    gsap.to(estado, {
      entrada: 1, duration: 2.2, ease: 'power2.out', delay: 0.15,
      onUpdate: () => { redesenhar = true; },
    });
    // Rolagem: título se abre, frasco gira e a tampa se ergue
    ScrollTrigger.create({
      trigger: hero, start: 'top top', end: '+=90%', pin: true, scrub: 0.6,
      onUpdate: s => { estado.progresso = s.progress; redesenhar = true; },
      refreshPriority: 10,
    });
    gsap.to(hero.querySelector('.hero-pe'), {
      autoAlpha: 0, y: -24, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: '+=35%', scrub: true },
    });
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  }

  let resizeT;
  addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { medir(); renderizarUmaVez(); }, 120);
  });

  /* ── Loop ── */
  let visivel = true, rodando = false, t0 = performance.now();
  new IntersectionObserver(([en]) => { visivel = en.isIntersecting; if (visivel) loop(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });

  function atualizar(t) {
    const p = estado.progresso, e = estado.entrada;
    mouseSuave.lerp(mouse, 0.05);

    const s = escalaFrasco * (0.92 + 0.08 * e) * (1 - p * 0.12);
    frasco.scale.setScalar(s);
    frasco.position.y = baseY - (1 - e) * 0.5 + p * 0.35 + Math.sin(t * 0.0006) * 0.04;
    frasco.rotation.y = -0.45 + e * 0.45 + p * Math.PI * 0.85 + mouseSuave.x * 0.4 + Math.sin(t * 0.00025) * 0.06;
    frasco.rotation.x = 0.06 + mouseSuave.y * 0.12;
    frasco.rotation.z = -mouseSuave.x * 0.03;
    tampa.position.y = topoCorpo + 0.16 + p * 0.55;
    tampa.rotation.y = p * 1.2;

    luz.position.set(3 + mouseSuave.x * 4, 4 - mouseSuave.y * 3, 6);
    renderer.toneMappingExposure = 0.2 + 0.85 * e;

    const arr = partGeo.attributes.position.array;
    for (let i = 0; i < N; i++) {
      arr[i * 3 + 1] += 0.0016 + p * 0.004;
      arr[i * 3]     += Math.sin(t * 0.0004 + sementes[i]) * 0.0009;
      if (arr[i * 3 + 1] > 2.8) arr[i * 3 + 1] = -2.8;
    }
    partGeo.attributes.position.needsUpdate = true;
    particulas.material.opacity = 0.7 * e;

    if (redesenhar) { desenharFundo(); redesenhar = false; }
  }

  function renderizarUmaVez() {
    atualizar(performance.now());
    renderer.render(scene, camera);
  }

  function loop() {
    if (rodando || reduzMovimento) { if (reduzMovimento) renderizarUmaVez(); return; }
    rodando = true;
    const quadro = t => {
      if (!visivel || document.hidden) { rodando = false; return; }
      atualizar(t - t0);
      renderer.render(scene, camera);
      requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  }

  renderizarUmaVez();
  hero.classList.add('pronto');
  loop();
}

/* ── Ambiente de estúdio (softboxes) para reflexos ── */
function estudio(renderer) {
  const s = new Scene();
  const sala = new Mesh(new BoxGeometry(30, 30, 30), new MeshBasicMaterial({ color: 0x040302, side: BackSide }));
  s.add(sala);
  const caixa = (w, h, x, y, z, cor, intensidade, olhar = [0, 0, 0]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(cor).multiplyScalar(intensidade) }));
    m.position.set(x, y, z);
    m.lookAt(...olhar);
    s.add(m);
  };
  caixa(1.6, 12, -6, 1, 3, '#fff6ea', 5);       // faixa alta à esquerda
  caixa(1.0, 12, 6.5, 0, 2, '#ffe9cc', 3.2);    // faixa à direita
  caixa(10, 3, 0, 9, 0, '#fff4e4', 2.4);        // teto
  caixa(8, 6, 0, 2, -9, '#e9a96b', 1.1);        // contraluz âmbar
  caixa(3, 3, 4, -3, 7, '#f0b9b0', 0.9);        // rebatedor rose
  caixa(0.7, 9, -2.6, 0.5, 11, '#fff8ee', 6);   // faixa atrás da câmera: reflexo vertical na face
  caixa(0.35, 9, 2.2, 0.5, 11, '#ffefd8', 3.5);
  const ball = new Mesh(new SphereGeometry(1, 16, 16), new MeshBasicMaterial({ color: new Color('#fff').multiplyScalar(8) }));
  ball.position.set(-2, 6, 6);
  s.add(ball);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(s, 0.03).texture;
  pmrem.dispose();
  return env;
}

/* ── Utilitários ── */
function retArredondado(w, h, r) {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function pintarGradiente(geo, baixo, cima) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const p = geo.attributes.position, cores = new Float32Array(p.count * 3), c = new Color();
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - min.y) / (max.y - min.y);
    c.copy(baixo).lerp(cima, Math.pow(t, 0.8));
    cores.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new Float32BufferAttribute(cores, 3));
}

function texturaRotulo() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 348;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  if ('letterSpacing' in x) x.letterSpacing = '14px';
  // Inter é mais larga que a serifa anterior: reduz até caber com folga no rótulo
  let tam = 112;
  do {
    x.font = `600 ${tam}px Inter, system-ui, sans-serif`;
    tam -= 4;
  } while (x.measureText('SUA ESSÊNCIA').width > 940 && tam > 56);
  x.fillText('SUA ESSÊNCIA', 512, 170);
  x.font = '400 40px Inter, system-ui, sans-serif';
  if ('letterSpacing' in x) x.letterSpacing = '10px';
  x.fillText('eau de parfum', 512, 262);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function texturaPoca() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(256, 128, 0, 256, 128, 256);
  g.addColorStop(0, 'rgba(233, 190, 120, .55)');
  g.addColorStop(0.35, 'rgba(160, 100, 50, .22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function texturaPonto() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}
