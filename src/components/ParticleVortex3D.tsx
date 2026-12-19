import { useEffect, useRef } from 'react';

interface Particle {
  angle: number;
  radius: number;
  z: number;
  speed: number;
  size: number;
  alpha: number;
  colorOffset: number;
}

function getParticleColor(x: number, y: number, width: number, height: number, alpha: number): string {
  // Match the green (left) -> cyan (top-center) -> blue (right) -> violet (bottom-right) spectrum
  const nx = (x / width) * 2 - 1; // -1 to 1
  const ny = (y / height) * 2 - 1; // -1 to 1

  if (nx < -0.15) {
    // Green to emerald/cyan on left
    const t = Math.min(1, Math.max(0, (-nx - 0.15) / 0.85));
    const r = Math.round(16 + (34 - 16) * (1 - t));
    const g = Math.round(185 + (211 - 185) * (1 - t * 0.5));
    const b = Math.round(129 * t + 238 * (1 - t));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  if (ny > 0.2 && nx > 0.1) {
    // Blue to indigo/purple on bottom-right
    return `rgba(99, 102, 241, ${alpha})`;
  }

  // Cyan to electric blue on center/right
  const t = Math.min(1, Math.max(0, (nx + 0.15) / 1.15));
  const r = Math.round(34 + (59 - 34) * t);
  const g = Math.round(211 + (130 - 211) * t);
  const b = Math.round(238 + (246 - 238) * t);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function ParticleVortex3D() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    const particles: Particle[] = [];
    const PARTICLE_COUNT = 520;

    const initParticles = () => {
      particles.length = 0;
      const maxRadius = Math.max(width, height) * 0.72;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        // Distribute across concentric spiral bands with a dark central void
        const band = Math.pow(Math.random(), 0.72);
        const radius = 110 + band * maxRadius;
        const angle = Math.random() * Math.PI * 2;
        const z = (Math.random() - 0.5) * 520;
        const speed = (0.00055 + (1 - band) * 0.0014) * (Math.random() * 0.5 + 0.75);
        const size = Math.random() * 2.1 + 0.8;
        const alpha = Math.random() * 0.6 + 0.22;

        particles.push({
          angle,
          radius,
          z,
          speed,
          size,
          alpha,
          colorOffset: Math.random() * 0.2,
        });
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    };

    const handleMouseMove = (e: MouseEvent) => {
      targetMouseX = (e.clientX / width - 0.5) * 2;
      targetMouseY = (e.clientY / height - 0.5) * 2;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', handleMouseMove);

    const fov = 620;
    const startTime = performance.now();

    const render = (now: number) => {
      const elapsed = now - startTime;
      const introProgress = Math.min(1, elapsed / 1100);
      const introEase = 1 - Math.pow(1 - introProgress, 3);
      const spinBoost = 1 + (1 - introEase) * 3.5;

      mouseX += (targetMouseX - mouseX) * 0.04;
      mouseY += (targetMouseY - mouseY) * 0.04;

      // Deep space dark backdrop
      ctx.fillStyle = '#030712';
      ctx.fillRect(0, 0, width, height);

      // Subtle radial ambient glow behind the card
      const cx = width * 0.5;
      const cy = height * 0.5;
      const ambient = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(width, height) * 0.55);
      ambient.addColorStop(0, 'rgba(14, 116, 144, 0.12)');
      ambient.addColorStop(0.45, 'rgba(30, 58, 138, 0.06)');
      ambient.addColorStop(1, 'rgba(3, 7, 18, 0)');
      ctx.fillStyle = ambient;
      ctx.fillRect(0, 0, width, height);

      const tiltX = mouseY * 0.22;
      const tiltY = mouseX * 0.22;
      const cosX = Math.cos(tiltX);
      const sinX = Math.sin(tiltX);
      const cosY = Math.cos(tiltY);
      const sinY = Math.sin(tiltY);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.angle += p.speed * spinBoost;

        const wave = Math.sin(elapsed * 0.0012 + p.colorOffset * 18) * 8;
        const dynamicRadius = p.radius * (0.75 + 0.25 * introEase) + wave;

        // 3D coordinates on tilted vortex
        const px = Math.cos(p.angle) * dynamicRadius;
        const py = Math.sin(p.angle) * dynamicRadius * 0.88;
        const pz = p.z + Math.sin(p.angle * 2 + elapsed * 0.0008) * 45;

        // Rotate around Y then X for mouse-driven 3D depth
        const x1 = px * cosY - pz * sinY;
        const z1 = pz * cosY + px * sinY;
        const y2 = py * cosX - z1 * sinX;
        const z2 = z1 * cosX + py * sinX;

        const scale = fov / (fov + z2 + 320);
        if (scale <= 0.05) continue;

        const screenX = cx + x1 * scale;
        const screenY = cy + y2 * scale;

        if (screenX < -20 || screenX > width + 20 || screenY < -20 || screenY > height + 20) {
          continue;
        }

        const radius = Math.max(0.6, p.size * scale);
        const depthAlpha = Math.min(1, Math.max(0.1, p.alpha * scale));

        ctx.beginPath();
        ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
        ctx.fillStyle = getParticleColor(screenX, screenY, width, height, depthAlpha);
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}
