import * as THREE from "three";

export const openColor = "#afb9ca", humanColor = "#fff2ce";

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element.getContext("2d")!;
}

function texture(c: CanvasRenderingContext2D) {
  const t = new THREE.CanvasTexture(c.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A distant, seeded star field is rendered once. Only mathematical nodes receive input.
export function nightSky() {
  const c = canvas(1600, 980);
  c.fillStyle = "#101827";
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  let seed = 11791;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1450; i++) {
    const x = random() * c.canvas.width, y = random() * c.canvas.height;
    const r = 0.35 + random() * 0.85;
    c.globalAlpha = 0.12 + random() * 0.43;
    c.fillStyle = i % 6 === 0 ? "#e4c29e" : "#adbfda";
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  return texture(c);
}

export function starTexture(color: string, lead: string, companion?: string) {
  const c = canvas(96,96);
  c.translate(48,48);
  const outer = lead === "human" ? 34 : 33;
  const points = lead === "human" ? 5 : 4;
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = Math.PI * i / points - Math.PI / 2;
    const r = i % 2 === 0 ? outer : (points === 5 ? 13 : 9);
    const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
    if (i === 0) c.moveTo(x,y); else c.lineTo(x,y);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (companion) {
    c.strokeStyle = companion;
    c.lineWidth = 3.3;
    c.beginPath(); c.arc(0,0,40,0,2*Math.PI); c.stroke();
  }
  return texture(c);
}
