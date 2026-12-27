import { FUEL_ATLAS_BRANDS, FUEL_BRAND_STYLE } from '../../world/nz-fuel.mjs';

function drawFascia(ctx, i, style) {
  const y = i * 60;
  ctx.fillStyle = style.bg;
  ctx.fillRect(0, y, 512, 60);
  ctx.fillStyle = style.accent;
  ctx.fillRect(0, y + 50, 512, 10);
  // Accent block motif on the left and clean brand lettering.
  ctx.fillRect(20, y + 14, 34, 32);
  ctx.fillStyle = style.fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const label = style.label || 'FUEL';
  const px = label.length <= 2 ? 46 : label.length <= 5 ? 38 : label.length <= 7 ? 31 : 26;
  ctx.font = `800 ${px}px Arial, Helvetica, sans-serif`;
  ctx.fillText(label, 68, y + 28);
  // Thin upper rule for crisp trim line.
  ctx.fillStyle = style.accent;
  ctx.fillRect(0, y, 512, 3);
}

function drawPriceBoard(ctx, emissive) {
  const x = 512, y = 0, w = 512, h = 200;
  ctx.fillStyle = emissive ? '#d2d0c4' : '#f4f4ee';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = emissive ? '#202020' : '#22282e';
  ctx.fillRect(x, y, w, 38);
  ctx.fillStyle = emissive ? '#e8e8e8' : '#ffffff';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUEL  PRICES', x + 18, y + 20);

  const cols = [
    { label: '91', col: '#2f8f4e', price: '2.49' },
    { label: '95', col: '#d83a2e', price: '2.67' },
    { label: 'DSL', col: '#222222', price: '2.18' },
  ];
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const cx = x + 84 + i * 172;
    ctx.fillStyle = emissive ? '#4a4a4a' : cols[i].col;
    ctx.fillRect(cx - 34, y + 50, 68, 32);
    ctx.fillStyle = emissive ? '#c8c8c8' : '#ffffff';
    ctx.font = '800 23px Arial, sans-serif';
    ctx.fillText(cols[i].label, cx, y + 67);
    ctx.fillStyle = emissive ? '#161616' : '#171b20';
    ctx.font = '800 46px Arial, sans-serif';
    ctx.fillText(cols[i].price, cx, y + 128);
    ctx.font = '600 17px Arial, sans-serif';
    ctx.fillStyle = emissive ? '#3a3a3a' : '#4b5258';
    ctx.fillText('¢/L', cx, y + 172);
  }
}

function drawPumpFace(ctx, x, y, premium, emissive) {
  const w = 128, h = 260;
  ctx.fillStyle = emissive ? '#000000' : '#dde1e5';
  ctx.fillRect(x, y, w, h);
  if (emissive) {
    ctx.fillStyle = '#8fd0ff';
    ctx.fillRect(x + 16, y + 22, w - 32, 54);
    ctx.fillStyle = '#0d2438';
    ctx.font = '800 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(premium ? '2.67' : '2.49', x + w / 2, y + 44);
    ctx.font = '700 14px monospace';
    ctx.fillText('00.00', x + w / 2, y + 65);
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(x + 20, y + 96, w - 40, 84);
    return;
  }
  ctx.fillStyle = '#1c2833';
  ctx.fillRect(x + 16, y + 22, w - 32, 54);
  ctx.fillStyle = '#9ef0b8';
  ctx.font = '800 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(premium ? '2.67' : '2.49', x + w / 2, y + 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px monospace';
  ctx.fillText('00.00 L', x + w / 2, y + 63);
  // Fuel grade buttons.
  const cols = ['#2f8f4e', '#d83a2e', '#222222'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = cols[i];
    ctx.fillRect(x + 16 + i * 34, y + 96, 28, 34);
  }
  // Hose/nozzle bay shadows.
  ctx.fillStyle = '#6f7780';
  ctx.fillRect(x + 10, y + 150, 22, 92);
  ctx.fillRect(x + w - 32, y + 150, 22, 92);
  ctx.fillStyle = '#252b32';
  ctx.fillRect(x + 44, y + 152, 40, 66);
}

export function nzFuelMaterial(T, night) {
  const makeCanvas = () => {
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 1024;
      return c;
    }
    return null;
  };
  const canvas = makeCanvas();
  const emCanvas = makeCanvas();
  if (!canvas || !emCanvas) {
    return new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  }
  const ctx = canvas.getContext('2d');
  const ectx = emCanvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1024, 1024);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 1024, 1024);

  FUEL_ATLAS_BRANDS.forEach((name, i) => {
    const style = FUEL_BRAND_STYLE[name] || FUEL_BRAND_STYLE.Other;
    drawFascia(ctx, i, style);
    ectx.drawImage(canvas, 0, i * 60, 512, 60, 0, i * 60, 512, 60);
    ectx.fillStyle = 'rgba(0,0,0,0.38)';
    ectx.fillRect(0, i * 60, 512, 60);
  });

  FUEL_ATLAS_BRANDS.forEach((name, i) => {
    const style = FUEL_BRAND_STYLE[name] || FUEL_BRAND_STYLE.Other;
    const x = 768 + (i % 4) * 64, y = 200 + Math.floor(i / 4) * 64;
    ctx.fillStyle = style.bg;
    ctx.fillRect(x, y, 64, 64);
    ctx.fillStyle = style.accent;
    ctx.fillRect(x, y + 54, 64, 10);
    const shortLabel = (style.label || 'F').slice(0, 4);
    ctx.fillStyle = style.fg;
    ctx.font = `800 ${shortLabel.length <= 1 ? 36 : shortLabel.length === 2 ? 25 : 19}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortLabel, x + 32, y + 28);
    ectx.drawImage(canvas, x, y, 64, 64, x, y, 64, 64);
    ectx.fillStyle = 'rgba(0,0,0,0.35)';
    ectx.fillRect(x, y, 64, 64);
  });

  drawPriceBoard(ctx, false);
  drawPriceBoard(ectx, true);
  drawPumpFace(ctx, 512, 200, false, false);
  drawPumpFace(ectx, 512, 200, false, true);
  drawPumpFace(ctx, 640, 200, true, false);
  drawPumpFace(ectx, 640, 200, true, true);

  // Solid white UV texel (non-emissive) and ceiling fixture diffuser texel (emissive).
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(960, 480, 64, 32);
  ectx.fillStyle = '#000000';
  ectx.fillRect(960, 480, 64, 32);
  ctx.fillStyle = '#f2f4f4';
  ctx.fillRect(960, 520, 64, 32);
  ectx.fillStyle = '#ffffff';
  ectx.fillRect(960, 520, 64, 32);

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const emissiveMap = new T.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = T.SRGBColorSpace;
  emissiveMap.anisotropy = 4;

  const mat = new T.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: new T.Color(0xffffff),
    vertexColors: true,
    roughness: 0.66,
    metalness: 0.05,
  });
  mat.customProgramCacheKey = () => 'nz-fuel-v1';
  mat.onBeforeCompile = shader => {
    shader.uniforms.night = night;
    shader.fragmentShader = 'uniform float night;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance = totalEmissiveRadiance * mix(0.2, 2.2, night) + diffuseColor.rgb * mix(0.26, 0.04, night);',
    );
  };
  return mat;
}
