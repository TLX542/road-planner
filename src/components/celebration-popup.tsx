"use client";

import { useEffect, useRef } from "react";

type CelebrationPopupProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  body: string;
  closeLabel?: string;
};

// Small, dependency-free confetti burst painted on a canvas once when the
// popup mounts.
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
      canvas.width = Math.max(canvas.offsetWidth, 1);
      canvas.height = Math.max(canvas.offsetHeight, 1);
    };
    resize();
    window.addEventListener("resize", resize);

    const colors = ["#2563eb", "#16a34a", "#ea580c", "#7c3aed", "#d946ef", "#f59e0b"];
    const particles = Array.from({ length: 110 }, () => {
      // Spread the burst across the whole width so confetti fills the screen,
      // starting low and shooting upward so it rains back down over the text.
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const speed = 5 + Math.random() * 10;
      return {
        x: Math.random() * canvas.width,
        y: canvas.height * 0.8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 80 + Math.random() * 90,
        maxLife: 0,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.3,
      };
    });
    // Track each particle's full lifespan so the fade plays out smoothly over
    // the whole flight instead of snapping at the very end.
    particles.forEach((p) => {
      p.maxLife = p.life;
    });

    let active = true;
    const tick = () => {
      if (!active) {
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let alive = 0;
      for (const particle of particles) {
        if (particle.life <= 0) {
          continue;
        }

        alive += 1;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += 0.17; // gentler gravity, longer float
        particle.vx *= 0.96; // light air resistance
        particle.rotation += particle.rotationSpeed;
        particle.life -= 1;

        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rotation);
        ctx.globalAlpha = Math.min(1, particle.life / particle.maxLife);
        ctx.fillStyle = particle.color;
        ctx.fillRect(
          -particle.size / 2,
          -particle.size / 2,
          particle.size,
          particle.size,
        );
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
