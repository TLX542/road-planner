"use client";

import { useEffect, useRef } from "react";

type CelebrationPopupProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  body: string;
  closeLabel?: string;
};

// Full-screen, dependency-free confetti that keeps raining down for a few
// seconds instead of a quick single burst — painted once when the popup
// mounts. Covers the whole viewport so it isn't trapped inside the modal.
function ConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      return;
    }

    const resize = () => {
      canvas.width = Math.ceil(Math.max(canvas.offsetWidth, 1));
      canvas.height = Math.ceil(Math.max(canvas.offsetHeight, 1));
    };
    resize();
    window.addEventListener("resize", resize);

    const colors = ["#2563eb", "#16a34a", "#ea580c", "#7c3aed", "#d946ef", "#f59e0b"];
    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      life: number;
      maxLife: number;
      rotation: number;
      rotationSpeed: number;
      flutter: number;
      flutterSpeed: number;
    }> = [];
    let startTime: number | null = null;
    const emitDurationMs = 1600; // keep spawning new confetti for this long
    let active = true;

    const spawn = () => {
      return {
        x: Math.random() * canvas.width,
        y: -Math.random() * 60, // start above the screen so it falls into view
        vx: (Math.random() - 0.5) * 1.2, // gentle horizontal drift
        vy: 1.6 + Math.random() * 2.2, // falling speed
        size: 3.5 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 140 + Math.random() * 100,
        maxLife: 0,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.25,
        flutter: Math.random() * Math.PI * 2,
        flutterSpeed: 0.05 + Math.random() * 0.1,
      };
    };

    particles.push(spawn());
    particles[0].maxLife = particles[0].life;

    const tick = (time: number) => {
      if (!active) {
        return;
      }

      if (startTime === null) {
        startTime = time;
      }
      const elapsed = time - startTime;

      // Keep spawning confetti during the emission window so it rains
      // continuously instead of popping once and vanishing.
      if (elapsed < emitDurationMs && Math.random() < 0.55) {
        const p = spawn();
        p.maxLife = p.life;
        particles.push(p);
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let alive = 0;
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        alive += 1;
        p.x += p.vx + Math.sin(p.flutter) * 0.6;
        p.y += p.vy;
        p.vy += 0.12; // gentle gravity
        p.rotation += p.rotationSpeed;
        p.flutter += p.flutterSpeed;
        p.life -= 1;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.min(1, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }

      if (alive > 0) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas ref={canvasRef} className="celebrationConfetti" aria-hidden="true" />
  );
}

// Shown once, when the very last unvisited agency gets marked as visited —
// the road trip's screen prep is done.
export function CelebrationPopup({
  open,
  onClose,
  title,
  body,
  closeLabel = "Un peu de repos maintenant !",
}: CelebrationPopupProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="commentModalBackdrop" onClick={onClose}>
      <div
        className="celebrationPopup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebrationTitle"
        onClick={(event) => event.stopPropagation()}
      >
        <ConfettiCanvas />
        <div className="celebrationBody">
          <h2 id="celebrationTitle">{title}</h2>
          <p id="celebrationBody">{body}</p>
          <button type="button" className="celebrationClose" onClick={onClose} autoFocus>
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
