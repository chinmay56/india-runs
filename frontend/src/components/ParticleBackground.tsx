"use client";
import { useEffect, useRef } from "react";

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  color: string;
  glow: string;
  alpha: number;
}

// Bright white, blue, yellow palette
const PALETTE = [
  { color: "#ffffff", glow: "rgba(255,255,255,0.9)" },  // bright white
  { color: "#60a5fa", glow: "rgba(96,165,250,0.9)" },   // blue-400
  { color: "#2563eb", glow: "rgba(37,99,235,0.9)" },    // blue-600
  { color: "#fbbf24", glow: "rgba(251,191,36,0.9)" },   // yellow-400
  { color: "#facc15", glow: "rgba(250,204,21,0.95)" },  // yellow-300
  { color: "#93c5fd", glow: "rgba(147,197,253,0.9)" },  // blue-300
  { color: "#ffffff", glow: "rgba(255,255,255,0.85)" }, // white again for density
];

export default function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    let raf: number;
    let W = 0, H = 0;
    const particles: Particle[] = [];
    const COUNT    = 70;
    const MAX_DIST = 140;

    function resize() {
      W = canvas.width  = window.innerWidth;
      H = canvas.height = window.innerHeight;
    }

    function init() {
      resize();
      particles.length = 0;
      for (let i = 0; i < COUNT; i++) {
        const p = PALETTE[Math.floor(Math.random() * PALETTE.length)];
        particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.6,
          vy: (Math.random() - 0.5) * 0.6,
          r:  Math.random() * 2.5 + 1.5,
          color: p.color,
          glow:  p.glow,
          alpha: Math.random() * 0.4 + 0.55, // 0.55–0.95
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      // Connection lines — blue-tinted, semi-transparent
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const d  = Math.sqrt(dx * dx + dy * dy);
          if (d < MAX_DIST) {
            const opacity = 0.18 * (1 - d / MAX_DIST);
            ctx.beginPath();
            ctx.strokeStyle = `rgba(96,165,250,${opacity})`;
            ctx.lineWidth = 0.7;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      // Particles with glow
      for (const p of particles) {
        // Outer glow halo
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        gradient.addColorStop(0, p.glow.replace(/[\d.]+\)$/, `${(p.alpha * 0.45).toFixed(2)})`));
        gradient.addColorStop(1, "rgba(0,0,0,0)");
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        // Bright core dot
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color + Math.round(p.alpha * 255).toString(16).padStart(2, "0");
        ctx.fill();

        // Move & bounce
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
      }

      raf = requestAnimationFrame(draw);
    }

    init();
    draw();

    const onResize = () => resize();
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 0 }}
    />
  );
}
