import sharp from 'sharp';

const SRC = 'assets/join/_incoming/ash-source.jfif';
const OUT = 'assets/join';
const S = 2.8;

const regions = {
  // Ровный участок продольного среза без «соборной» арки: меньше перепада
  // свет/тень, чтобы грани читались как освещённое дерево, а не как тень.
  grain: { x: 200, y: 510, w: 300, h: 95 },
  // Верхние грани: левая половина того же среза, без светлой диагонали
  // у правого края (она читалась как остаточный блик на верхних плоскостях).
  top: { x: 200, y: 510, w: 135, h: 95 },
  endgrain: { x: 1465, y: 500, w: 105, h: 170 },
};

for (const [name, r] of Object.entries(regions)) {
  const base = sharp(SRC)
    .extract({
      left: Math.round(r.x * S),
      top: Math.round(r.y * S),
      width: Math.round(r.w * S),
      height: Math.round(r.h * S),
    })
    .modulate({
      brightness: name === 'endgrain' ? 1.16 : name === 'top' ? 1.1 : 1.03,
      saturation: name === 'endgrain' ? 0.84 : 0.92,
    })
    .sharpen({ sigma: 0.6 });

  for (const width of name === 'endgrain' ? [320, 640] : [960, 1600]) {
    const resized = () => base.clone().resize({ width });
    await resized().jpeg({ quality: 82, mozjpeg: true }).toFile(`${OUT}/ash-${name}-${width}.jpg`);
    await resized().webp({ quality: 78 }).toFile(`${OUT}/ash-${name}-${width}.webp`);
    await resized().avif({ quality: 55, effort: 6 }).toFile(`${OUT}/ash-${name}-${width}.avif`);
  }
  console.log(`built ${name}`);
}
