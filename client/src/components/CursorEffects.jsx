import { useEffect, useRef, useState } from "react";

const INTERACTIVE_SELECTOR = [
  "a",
  "button",
  "label",
  "input",
  "select",
  "textarea",
  "[role='button']",
  "[role='menuitem']",
  "[role='tab']",
  ".landing-feature-card",
  ".landing-step-card",
  ".landing-tech-pills span",
  ".stat"
].join(", ");

export default function CursorEffects() {
  const [active, setActive] = useState(false);
  const [pointerMode, setPointerMode] = useState(false);
  const glowRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    const prefersFine = window.matchMedia?.("(pointer: fine)").matches;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!prefersFine || prefersReduced) return;

    let rx = -240;
    let ry = -240;
    let tx = -240;
    let ty = -240;
    let rafId = 0;

    const animate = () => {
      rx += (tx - rx) * 0.17;
      ry += (ty - ry) * 0.17;
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${rx - 220}px, ${ry - 220}px, 0)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      }
      rafId = window.requestAnimationFrame(animate);
    };

    const onMove = (event) => {
      tx = event.clientX;
      ty = event.clientY;
      setActive(true);
      setPointerMode(Boolean(event.target?.closest?.(INTERACTIVE_SELECTOR)));
    };

    const onLeave = () => {
      setActive(false);
      setPointerMode(false);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      <div
        ref={glowRef}
        className={`global-cursor-glow ${active ? "active" : ""}`}
        aria-hidden="true"
      />
      <div
        ref={ringRef}
        className={`global-cursor-ring ${active ? "active" : ""} ${pointerMode ? "pointer" : ""}`}
        aria-hidden="true"
      />
    </>
  );
}
