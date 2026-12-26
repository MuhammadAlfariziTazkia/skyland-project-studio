// Artwork for the miniature studio. All pixels are drawn locally, including the editor wallpaper.
export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}

function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function wood() {
  return paint(1024, 512, (c) => {
    const random = noise(14);
    const gradient = c.createLinearGradient(0, 0, 50, 512);
    gradient.addColorStop(0, '#774632');
    gradient.addColorStop(0.6, '#ac7049');
    gradient.addColorStop(1, '#905838');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 3800; i++) {
      const y = random() * 540 - 10,
        x = random() * 1450 - 500;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 610; j += 12) {
        const w = x + j;
        c.lineTo(w, y + Math.sin(w * 0.012 + y * 0.014) * 2 + Math.sin(w * 0.004 + y * 0.111) * 4 + random() * 0.8);
      }
      c.lineWidth = 0.3 + random() * 1.5;
      c.strokeStyle = random() > 0.44 ? '#341e131e' : '#ffd89e19';
      c.stroke();
    }
    // Bake soft occlusion around the feet, mat and objects. No live shadow map.
    function shade(x: number, z: number, rx: number, rz: number) {
      c.save();
      c.translate(512 + x * 128, 256 + z * 122);
      c.scale(rx * 128, rz * 122);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, '#130a07fa');
      g.addColorStop(0.48, '#190e09bc');
      g.addColorStop(1, '#1b0f0900');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    shade(-0.3, -1, 3.5, 1.45);
    shade(2.88, -0.6, 1.45, 2.4);
    shade(-3.22, -1, 0.8, 0.91);
    shade(-3.09, 0.83, 0.65, 0.62);
    shade(-0.05, 1, 3.8, 1.4);
  });
}

export function editor() {
  return paint(1280, 800, (c) => {
    const random = noise(55);
    const sky = c.createLinearGradient(0, 0, 0, 730);
    ['#112032', '#334e67', '#e2825c', '#ffbc72', '#683e46'].forEach((color, i) => sky.addColorStop(i / 4, color));
    c.fillStyle = sky;
    c.fillRect(0, 0, 1280, 800);
    for (let i = 0; i < 180; i++) {
      c.fillStyle = '#fff7';
      c.fillRect(random() * 1280, random() * 270, random() * 2.4, 2);
    }
    const glow = c.createRadialGradient(966, 350, 90, 966, 350, 340);
    glow.addColorStop(0, '#ffad6499');
    glow.addColorStop(1, '#ff945000');
    c.fillStyle = glow;
    c.fillRect(0, 0, 1280, 800);
    c.fillStyle = '#fff0b2';
    c.beginPath();
    c.arc(966, 350, 110, 0, Math.PI * 2);
    c.fill();
    // Mountain silhouettes and a reflected sun on the water.
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#a75850', '#573f4c', '#26283a'][i];
      c.beginPath();
      c.moveTo(0, 600);
      let drift = 0;
      for (let x = 0; x < 1290; x += 3) {
        drift = 0.97 * drift + (random() - 0.5) * 9;
        const y =
          436 + 54 * i - Math.abs(x - 975) * 0.25 + Math.sin(x * 0.021 + i * 2) * 17 + Math.cos(x * 0.052) * 5 + drift;
        c.lineTo(x, y);
      }
      c.lineTo(1280, 599);
      c.fill();
    }
    const water = c.createLinearGradient(0, 580, 0, 800);
    water.addColorStop(0, '#905353');
    water.addColorStop(1, '#172131');
    c.fillStyle = water;
    c.fillRect(0, 584, 1280, 216);
    for (let i = 0; i < 1400; i++) {
      const x = random() * 1280,
        y = random() * 214;
      c.fillStyle = Math.abs(x - 960) < random() * 100 ? '#ffb361ba' : '#10133657';
      c.fillRect(x, 585 + y, 5 + 33 * random(), random() * 4);
    }
    c.fillStyle = '#13171e';
    c.fillRect(0, 0, 1280, 39);
    c.font = 'bold 20px sans-serif';
    c.fillStyle = '#fff';
    c.fillText('Skyland   /   Studio', 32, 26);
    c.font = '18px monospace';
    c.fillText('KANAGAWA     18:42', 1040, 26);
    c.shadowColor = '#120900b0';
    c.shadowBlur = 46;
    c.shadowOffsetY = 18;
    c.fillStyle = '#10141bee';
    c.beginPath();
    c.roundRect(64, 97, 714, 602, 23);
    c.fill();
    c.shadowBlur = c.shadowOffsetY = 0;
    c.strokeStyle = '#ffffff56';
    c.lineWidth = 2;
    c.stroke();
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#f67b5a', '#ffd390', '#8ac9b5'][i];
      c.beginPath();
      c.arc(99 + 29 * i, 136, 8, 0, 7);
      c.fill();
    }
    c.font = '21px monospace';
    c.fillStyle = '#c9cdd2';
    c.fillText('index.astro', 344, 144);
    c.fillStyle = '#ffffff20';
    c.fillRect(65, 170, 712, 1);
    const lines = [
      'import Layout from "./Layout.astro";',
      'import Hero from "./Hero.astro";',
      '',
      'const studio = "Skyland";',
      'const theme = "midnight";',
      '',
      '<Layout title={studio}>',
      '  <main class={theme}>',
      '    <Hero />',
      '    <Projects />',
      '  </main>',
      '</Layout>',
    ];
    c.font = '25px monospace';
    lines.forEach((line, n) => {
      const y = 216 + n * 40;
      c.fillStyle = '#727783';
      c.fillText(String(n + 1).padStart(2, ' '), 95, y);
      let x = 158;
      for (const token of line.split(/("[^"]*"|[a-zA-Z]+)/)) {
        c.fillStyle = token.startsWith('"')
          ? '#ffd392'
          : /^(import|from|const)$/.test(token)
            ? '#ff896a'
            : /^[A-Z]/.test(token)
              ? '#92dbd2'
              : '#c3cddd';
        c.fillText(token, x, y);
        x += c.measureText(token).width;
      }
    });
    c.fillStyle = '#ff9259';
    c.fillRect(294, 636, 4, 25);
    c.fillStyle = '#ffffff21';
    c.fillRect(65, 671, 712, 1);
  });
}

export function keyLegends() {
  return paint(1024, 320, (c) => {
    c.font = 'bold 25px monospace';
    c.textAlign = 'center';
    c.fillStyle = '#202026';
    [' 1234567890-=', ' QWERTYUIOP[]', ' ASDFGHJKL;', ' ZXCVBNM,./'].forEach((row, j) => {
      for (const [i, key] of [...row].entries()) {
        c.fillText(key, (i + [0.5, 0.94, 1.17, 1.55][j]) * 64, 39 + 64 * j);
      }
    });
  });
}
