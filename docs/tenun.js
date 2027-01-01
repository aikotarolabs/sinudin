'use strict';

// Menggambar tenun songket di kanvas: pucuk rebung (segitiga) dan saik galamai (belah ketupat).
// Sel bernilai 0 kosong, 1 benang putih, 2 benang kuning.
function motif(x, y) {
  const r = y % 42;
  if (r === 0 || r === 26 || r === 41) return 2;
  if (r === 1 || r === 25) return x % 3 === 1 ? 1 : 0;
  if (r >= 3 && r <= 22) {
    const lebar = 12 * (1 - (r - 3) / 20), dx = Math.abs((x % 24) - 12), dalam = lebar - dx;
    if (dalam < 0) return dx > lebar + 3 && (x + r) % 6 === 0 && r > 12 ? 1 : 0;
    return dalam < 1.4 || (dalam > 3 && dalam < 4.6) || (dalam > 6 && (x + r) % 2 === 0) ? 2 : dalam > 5 ? 1 : 0;
  }
  if (r >= 28 && r <= 39) {
    const d = Math.abs((x % 12) - 6) + Math.abs(r - 33.5);
    return d > 4.4 && d < 6.6 ? 1 : d < 2.6 ? 2 : 0;
  }
  return 0;
}

// Pita pendek untuk menu samping: saik galamai memanjang, diapit dua benang tepi (16 baris).
function pita(x, y) {
  const r = y % 16;
  if (r === 0 || r === 15) return 2;
  if (r === 1 || r === 14) return x % 3 === 1 ? 1 : 0;
  if (r < 3 || r > 12) return 0;
  const d = Math.abs((x % 28) - 14) / 14 + Math.abs(r - 7.5) / 5;
  return d < 0.35 || (d > 0.75 && d <= 1.05) ? 2 : (d > 0.5 && d <= 0.75) || (d > 1.4 && (x + r) % 2 === 0) ? 1 : 0;
}

function tenun(kanvas, { sel = 7, kilau = false, diam = false, pola = motif } = {}) {
  const tenang = diam || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = kanvas.getContext('2d');
  const lapis = () => document.createElement('canvas');
  let kain, terang, topeng, L = 0, T = 0, mulai = 0, tuju = null, x = 0, y = 0;

  const gambarKain = (putih, kuning) => {
    const k = lapis(), c = k.getContext('2d');
    k.width = L; k.height = T;
    const s = sel * devicePixelRatio;
    for (let b = 0; b * s < T; b++) for (let i = 0; i * s < L; i++) {
      const v = pola(i, b);
      if (!v) continue;
      c.fillStyle = v === 2 ? kuning : putih;
      c.fillRect(i * s, T - (b + 1) * s, s * 0.88, s * 0.5);
    }
    return k;
  };

  const ukur = () => {
    L = kanvas.width = Math.round(kanvas.clientWidth * devicePixelRatio);
    T = kanvas.height = Math.round(kanvas.clientHeight * devicePixelRatio);
    if (!L || !T) return;
    kain = gambarKain('#ffffff', '#f0c753');
    if (kilau) { terang = gambarKain('#8fa6d3', '#d99a00'); topeng = lapis(); topeng.width = L; topeng.height = T; }
    x ||= L * 0.7; y ||= T * 0.4;
    if (tenang) g.drawImage(kain, 0, 0);
    else requestAnimationFrame(gerak);
  };

  let jalan = 0;
  const gerak = waktu => {
    if (!kanvas.isConnected) { amati.disconnect(); return; }
    mulai ||= waktu;
    const lama = waktu - mulai, maju = 1 - Math.pow(1 - Math.min(1, lama / 1300), 3);
    g.clearRect(0, 0, L, T);
    g.save();
    // Benang masuk baris demi baris dari bawah, seperti di alat tenun.
    g.beginPath();
    g.rect(0, T * (1 - maju), L, T);
    g.clip();
    g.drawImage(kain, 0, 0);
    if (kilau) {
      const [tx, ty] = tuju || [L * (0.5 + 0.35 * Math.sin(waktu / 3100)), T * (0.5 + 0.35 * Math.cos(waktu / 4300))];
      x += (tx - x) * 0.07; y += (ty - y) * 0.07;
      const c = topeng.getContext('2d'), jari = Math.max(L, T) * 0.34, cahaya = c.createRadialGradient(x, y, 0, x, y, jari);
      cahaya.addColorStop(0, '#000'); cahaya.addColorStop(1, 'transparent');
      c.globalCompositeOperation = 'copy'; c.drawImage(terang, 0, 0);
      c.globalCompositeOperation = 'destination-in'; c.fillStyle = cahaya; c.fillRect(0, 0, L, T);
      g.drawImage(topeng, 0, 0);
    }
    g.restore();
    cancelAnimationFrame(jalan);
    if (maju < 1 || kilau) jalan = requestAnimationFrame(gerak);
  };

  const amati = new ResizeObserver(ukur);
  amati.observe(kanvas);
  if (kilau) {
    const wadah = kanvas.parentElement;
    wadah.addEventListener('pointermove', e => { const k = kanvas.getBoundingClientRect(); tuju = [(e.clientX - k.left) * devicePixelRatio, (e.clientY - k.top) * devicePixelRatio]; });
    wadah.addEventListener('pointerleave', () => { tuju = null; });
  }
  return kanvas;
}
