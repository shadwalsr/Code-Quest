import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import DashDomeField from "./DashDomeField.jsx";
import "./HeroSection.css";

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

export default function HeroSection() {
  const rootRef = useRef(null);
  const wordmarkRef = useRef(null);
  const hairlineRef = useRef(null);
  const navRef = useRef(null);
  const titleRef = useRef(null);
  const subRef = useRef(null);
  const ctaRef = useRef(null);
  const discoverRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const canAnimate =
      typeof Element !== "undefined" &&
      typeof Element.prototype.animate === "function" &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function";

    if (!canAnimate) {
      root.classList.remove("intro");
      return undefined;
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches) {
      root.classList.remove("intro");
      return undefined;
    }

    let cancelled = false;
    const activeAnimations = [];

    const handleMotionChange = (e) => {
      if (e.matches) {
        cancelled = true;
        activeAnimations.forEach((anim) => anim.cancel());
        root.classList.remove("intro");
      }
    };
    motionQuery.addEventListener("change", handleMotionChange);

    root.classList.add("intro");

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) {
        root.classList.remove("intro");
      }
    }, 2400);

    const fadeUp = (el, delay, duration = 680, yOffset = 16) => {
      if (!el) return null;
      const anim = el.animate(
        [
          { opacity: 0, transform: `translateY(${yOffset}px)` },
          { opacity: 1, transform: "translateY(0px)" },
        ],
        {
          delay,
          duration,
          easing: EASE_OUT,
          fill: "both",
        }
      );
      activeAnimations.push(anim);
      return anim;
    };

    const startEntrance = () => {
      if (cancelled) return;

      fadeUp(wordmarkRef.current, 180, 660, 14);
      fadeUp(hairlineRef.current, 290, 650, 12);
      fadeUp(navRef.current, 360, 660, 14);
      fadeUp(titleRef.current, 480, 720, 18);
      fadeUp(subRef.current, 600, 680, 16);
      fadeUp(ctaRef.current, 720, 680, 16);
      fadeUp(discoverRef.current, 830, 640, 14);

      Promise.allSettled(activeAnimations.map((a) => a.finished)).then(() => {
        if (cancelled) return;
        window.clearTimeout(safetyTimer);
        root.classList.remove("intro");
        activeAnimations.forEach((a) => a.cancel());
      });
    };

    const rafId = window.requestAnimationFrame(() => {
      if (!cancelled) startEntrance();
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimer);
      motionQuery.removeEventListener("change", handleMotionChange);
      activeAnimations.forEach((anim) => anim.cancel());
      root.classList.remove("intro");
    };
  }, []);

  return (
    <section
      ref={rootRef}
      className="rp-hero-root"
      aria-label="Real Paper introduction"
    >
      <div className="rp-dome-haze" aria-hidden="true" />
      <DashDomeField
        dashColor="#f2f2f2"
        midColor="#8a8a8f"
        horizonColor="#3a3a3f"
        glowIntensity={1}
        waveSpeed={1}
        domeHeight={1}
      />

      <header className="rp-masthead">
        <a
          ref={wordmarkRef}
          href="#top"
          aria-label="Real Paper home"
          className="rp-wordmark"
        >
          <svg
            className="rp-wordmark-svg"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M14 2.5L23.5 6.3V13.4C23.5 19.1 19.4 23.7 14 25.5C8.6 23.7 4.5 19.1 4.5 13.4V6.3L14 2.5Z"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M10.2 14.2L12.9 16.9L18.2 11.4"
              stroke="#ffffff"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="rp-wordmark-text">Real Paper</span>
        </a>

        <div ref={hairlineRef} className="rp-hairline" aria-hidden="true" />

        <nav ref={navRef} className="rp-nav" aria-label="Primary navigation">
          <a href="#verify" className="rp-nav-link">
            Verify
          </a>
          <a href="#platform" className="rp-nav-link">
            Platform
          </a>
          <Link to="/login" className="rp-nav-link">
            Issuer Login
          </Link>
        </nav>
      </header>

      <div className="rp-spacer" aria-hidden="true" />

      <div className="rp-hero-copy">
        <h1 ref={titleRef} className="rp-hero-title">
          <span className="l">
            <span className="li">Every certificate</span>
          </span>
          <span className="l">
            <span className="li">verified in seconds.</span>
          </span>
        </h1>

        <p ref={subRef} className="rp-hero-sub">
          {"Signed\u00A0in\u00A0AWS\u00A0KMS. Checked\u00A0in\u00A0seconds."}
        </p>

        <a ref={ctaRef} href="#verify" className="rp-cta">
          Verify a certificate
        </a>

        <a ref={discoverRef} href="#platform" className="rp-discover">
          <span>Discover the platform</span>
          <svg
            className="rp-discover-arrow"
            viewBox="0 0 11 12.6"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M5.5 .4V12M1 7.5L5.5 12L10 7.5"
              stroke="currentColor"
              strokeWidth="1.45"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      </div>

      <div className="rp-bottom-spacer" aria-hidden="true" />
    </section>
  );
}
