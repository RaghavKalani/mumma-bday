import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight, RotateCcw, X } from "lucide-react";
import { birthdayData } from "./data/birthdayData";
import { birthdayAstronomy } from "./services/astronomy";
import StarField from "./components/StarField";
import "./styles/global.css";

const AstronomyScene = lazy(() => import("./components/AstronomyScene"));

const scrollTo = (id) => {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

const CELEBRATION_DURATION_MS = 5500;

function Reveal({ children, className = "", delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.75, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function FavouriteChild() {
  const [attempts, setAttempts] = useState(0);
  const [resolved, setResolved] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const arenaRef = useRef(null);

  const messages = [
    "Are you sure?",
    "Wrong button.",
    "Mumma. Please.",
    "You really thought I'd let you click this?",
    "Okay... we both know the answer.",
  ];

  const dodge = () => {
    const next = attempts + 1;
    setAttempts(next);
    const arena = arenaRef.current?.getBoundingClientRect();
    if (!arena) return;
    const rangeX = Math.max(35, arena.width * 0.28);
    const rangeY = 86;
    const seed = next * 1.618;
    setPosition({
      x: Math.sin(seed) * rangeX,
      y: Math.cos(seed) * rangeY,
    });
  };

  if (resolved) {
    return (
      <Reveal className="choice-result" delay={0.1}>
        <p className="eyebrow">Correct</p>
        <h2>I knew you'd make the right choice. <span aria-hidden="true">❤️</span></h2>
        <button className="text-button" onClick={() => scrollTo("questions")}>
          Continue <ArrowRight size={16} />
        </button>
      </Reveal>
    );
  }

  return (
    <Reveal>
      <p className="eyebrow">Okay, first things first</p>
      <h2 className="section-heading">Who is your favourite child?</h2>
      <p className="attempt-message" aria-live="polite">
        {attempts ? messages[Math.min(attempts - 1, messages.length - 1)] : "Choose carefully."}
      </p>
      <div className="choice-arena" ref={arenaRef}>
        <motion.button
          className="choice-button brother-button"
          type="button"
          animate={{ x: position.x, y: position.y }}
          transition={{ type: "spring", stiffness: 520, damping: 28 }}
          onPointerDown={(event) => {
            event.preventDefault();
            dodge();
          }}
          onClick={dodge}
        >
          {birthdayData.brotherName}
        </motion.button>
        <button className="choice-button" type="button" onClick={() => setResolved(true)}>
          {birthdayData.favouriteChild}
        </button>
      </div>
    </Reveal>
  );
}

function PersonalQuestions() {
  const [date, setDate] = useState(birthdayData.birthDate);
  const [place, setPlace] = useState(
    `${birthdayData.birthPlace.city}, ${birthdayData.birthPlace.state}, ${birthdayData.birthPlace.country}`,
  );
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <Reveal className="questions-done">
        <p className="eyebrow">Good.</p>
        <h2>Now let's go back to the beginning.</h2>
        <button className="text-button" onClick={() => scrollTo("birthday-intro")}>
          Continue <ArrowRight size={16} />
        </button>
      </Reveal>
    );
  }

  return (
    <Reveal>
      <p className="eyebrow">Now, a few important questions</p>
      <form
        className="question-form"
        onSubmit={(event) => {
          event.preventDefault();
          setDone(true);
        }}
      >
        <label>
          <span>When were you born?</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          <span>Where were you born?</span>
          <input value={place} onChange={(e) => setPlace(e.target.value)} />
        </label>
        <button className="primary-button" type="submit">That’s right <ArrowRight size={17} /></button>
      </form>
    </Reveal>
  );
}

function Memories() {
  const memories = birthdayData.memories;
  const [index, setIndex] = useState(0);
  const [stageWidth, setStageWidth] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const draggedClickRef = useRef(false);
  const closeButtonRef = useRef(null);

  const wrapIndex = (value) => (value + memories.length) % memories.length;
  const move = (direction) => setIndex((current) => wrapIndex(current + direction));

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const observer = new ResizeObserver(([entry]) => setStageWidth(entry.contentRect.width));
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: "350px" });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isNearViewport) return;
    [-1, 1].forEach((delta) => {
      const image = new window.Image();
      image.src = memories[wrapIndex(index + delta)].image;
    });
  }, [index, isNearViewport, memories]);

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const previousFocus = document.activeElement;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setLightboxOpen(false);
      if (event.key === "ArrowLeft") move(-1);
      if (event.key === "ArrowRight") move(1);
    };
    window.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [lightboxOpen]);

  const handlePointerDown = (event) => {
    if (event.button !== 0 || event.target.closest(".photo-carousel-controls")) return;
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, moved: false };
    event.target.closest(".photo-carousel-card")?.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const offset = event.clientX - drag.startX;
    if (Math.abs(offset) > 5) drag.moved = true;
    if (drag.moved) setDragOffset(offset);
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved) {
      draggedClickRef.current = true;
      const threshold = Math.max(42, stageWidth * 0.12);
      const offset = event.clientX - drag.startX;
      if (Math.abs(offset) > threshold) move(offset < 0 ? 1 : -1);
      window.setTimeout(() => {
        draggedClickRef.current = false;
      }, 0);
    }
    dragRef.current = null;
    setDragOffset(0);
  };

  const handlePointerCancel = () => {
    dragRef.current = null;
    setDragOffset(0);
  };

  const handlePhotoClick = (delta) => {
    if (draggedClickRef.current) return;
    if (delta === 0) setLightboxOpen(true);
    else move(delta);
  };

  const currentMemory = memories[index];

  return (
    <section className="memories-section" id="memories">
      <Reveal className="memory-intro">
        <p className="eyebrow">Then the universe did something</p>
        <h2>The universe was doing its thing...<br /><em>and then there was you.</em></h2>
      </Reveal>
      <div
        className="photo-carousel"
        role="region"
        aria-roledescription="carousel"
        aria-label="Family photo carousel"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          }
        }}
      >
        <div className="photo-carousel-stage" ref={stageRef}>
          {[-1, 0, 1].map((delta) => {
            const memory = memories[wrapIndex(index + delta)];
            return (
              <motion.button
                className={`photo-carousel-card ${delta === 0 ? "is-current" : "is-neighbor"} photo-accent-${wrapIndex(index + delta) % 6}`}
                type="button"
                key={memory.image}
                aria-label={delta === 0 ? `Open ${memory.caption}` : `Show ${memory.caption}`}
                onClick={() => handlePhotoClick(delta)}
                initial={false}
                animate={{
                  x: -stageWidth * 0.25 + delta * stageWidth * 0.25 + dragOffset,
                  y: "-50%",
                  scale: delta === 0 ? 1.08 : 0.94,
                  opacity: delta === 0 ? 1 : 0.82,
                }}
                transition={{
                  duration: dragRef.current?.moved ? 0 : 0.45,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <img src={memory.image} alt={memory.caption} loading="lazy" draggable="false" />
                {delta === 0 && <span className="photo-open-hint">Tap to enlarge</span>}
              </motion.button>
            );
          })}
        </div>
        <div className="photo-carousel-controls">
          <button type="button" className="carousel-arrow" aria-label="Previous photo" onClick={() => move(-1)}>
            <ChevronLeft size={20} />
          </button>
          <p className="photo-counter" aria-live="polite">
            {String(index + 1).padStart(2, "0")} <span>/</span> {String(memories.length).padStart(2, "0")}
          </p>
          <button type="button" className="carousel-arrow" aria-label="Next photo" onClick={() => move(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {lightboxOpen && (
        <div className="photo-lightbox" onClick={() => setLightboxOpen(false)}>
          <div
            className="photo-lightbox-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Family photo viewer"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              ref={closeButtonRef}
              type="button"
              className="lightbox-close"
              aria-label="Close photo viewer"
              onClick={() => setLightboxOpen(false)}
            >
              <X size={22} />
            </button>
            <button type="button" className="lightbox-arrow lightbox-previous" aria-label="Previous photo" onClick={() => move(-1)}>
              <ChevronLeft size={24} />
            </button>
            <figure className="lightbox-photo">
              <img src={currentMemory.image} alt={currentMemory.caption} />
            </figure>
            <button type="button" className="lightbox-arrow lightbox-next" aria-label="Next photo" onClick={() => move(1)}>
              <ChevronRight size={24} />
            </button>
            <p className="lightbox-counter">
              {String(index + 1).padStart(2, "0")} / {String(memories.length).padStart(2, "0")}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

function CelebrationParticles({ phase, started, reducedMotion }) {
  const canvasRef = useRef(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    if (!started || !canvasRef.current) return undefined;
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    if (!context) return undefined;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      canvas.width = Math.round(bounds.width * pixelRatio);
      canvas.height = Math.round(bounds.height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const width = () => canvas.width / pixelRatio;
    const height = () => canvas.height / pixelRatio;
    const colors = ["#f6a6c1", "#f47c6c", "#e85d5d", "#ffd85a", "#ffb45c", "#7ec8f5", "#5b8def", "#b9a7e8", "#9ed9c0", "#303746"];
    const count = reducedMotion ? 18 : 84;
    const particles = Array.from({ length: count }, (_, index) => {
      const fromLeft = index % 2 === 0;
      const origin = fromLeft ? 0.08 : 0.92;
      const angle = fromLeft
        ? -1.35 + Math.random() * 1.15
        : -3.0 + Math.random() * 1.15;
      const speed = reducedMotion ? 2 + Math.random() * 2 : 4.5 + Math.random() * 4.5;
      return {
        x: width() * origin,
        y: height() * (0.66 + Math.random() * 0.16),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 6,
        aspect: 0.55 + Math.random() * 1.1,
        shape: Math.random() < 0.22 ? "square" : "strip",
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.24,
        color: colors[index % colors.length],
        phase: Math.random() * Math.PI * 2,
      };
    });

    let frame;
    const startTime = performance.now();
    const draw = (now) => {
      const age = (now - startTime) / 1000;
      const transforming = phaseRef.current === "transform";
      const transitionProgress = transforming ? Math.min((now - startTime - (reducedMotion ? 950 : CELEBRATION_DURATION_MS)) / (reducedMotion ? 1000 : 4800), 1) : 0;
      context.clearRect(0, 0, width(), height());
      particles.forEach((particle) => {
        const drag = transforming ? (reducedMotion ? 0.9 : 0.982) : 0.993;
        particle.vx *= drag;
        particle.vy = particle.vy * drag + (transforming ? 0.025 : 0.14);
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.rotation += particle.spin * (transforming ? 0.35 : 1);
        const shrink = 1 - transitionProgress * 0.88;
        const alpha = Math.max(0, (1 - age / (reducedMotion ? 2.2 : 7.4)) * (1 - transitionProgress * 0.88));
        if (alpha <= 0) return;
        context.save();
        context.globalAlpha = alpha;
        context.translate(particle.x, particle.y);
        context.rotate(particle.rotation);
        context.fillStyle = particle.color;
        if (transitionProgress > 0.55) {
          context.shadowColor = particle.color;
          context.shadowBlur = 4;
          context.beginPath();
          context.arc(0, 0, Math.max(0.7, particle.size * shrink * 0.3), 0, Math.PI * 2);
          context.fill();
        } else {
          const pulse = reducedMotion ? 1 : 0.86 + Math.sin(now / 310 + particle.phase) * 0.14;
          const particleWidth = particle.size * shrink * pulse * particle.aspect;
          const particleHeight = particle.size * shrink * (particle.shape === "square" ? 1 : 0.62);
          context.fillRect(-particleWidth / 2, -particleHeight / 2, particleWidth, particleHeight);
        }
        context.restore();
      });

      if (age < (reducedMotion ? 2.2 : 7.4)) {
        frame = requestAnimationFrame(draw);
      } else {
        context.clearRect(0, 0, width(), height());
      }
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [started, reducedMotion]);

  return <canvas ref={canvasRef} className="opening-particles" aria-hidden="true" />;
}

export default function App() {
  const [started, setStarted] = useState(false);
  const [openingPhase, setOpeningPhase] = useState("date");
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    document.documentElement.classList.toggle("has-started", started);
  }, [started]);

  useEffect(() => {
    const durations = prefersReducedMotion
      ? { date: 550, celebration: 950, transform: 1000 }
      : { date: 1100, celebration: CELEBRATION_DURATION_MS, transform: 4000 };
    const nextPhase = { date: "celebration", celebration: "transform", transform: "ready" }[openingPhase];
    if (!nextPhase) return undefined;
    const timer = window.setTimeout(() => setOpeningPhase(nextPhase), durations[openingPhase]);
    return () => window.clearTimeout(timer);
  }, [openingPhase, prefersReducedMotion]);

  return (
    <main>
      <section className={`opening opening-${openingPhase}`} id="opening">
        <StarField count={95} />
        <CelebrationParticles
          phase={openingPhase}
          started={openingPhase === "celebration" || openingPhase === "transform"}
          reducedMotion={Boolean(prefersReducedMotion)}
        />
        {(openingPhase === "celebration" || openingPhase === "transform") && (
          <div className={`opening-balloons ${openingPhase === "transform" ? "balloons-fading" : ""}`} aria-hidden="true">
            {openingPhase === "celebration" && (
              <>
                <span className="party-popper popper-left" />
                <span className="party-popper popper-right" />
              </>
            )}
            {[8, 21, 35, 51, 66, 79, 91].map((left, index) => (
              <span
                className={`balloon balloon-${index % 7}`}
                style={{ "--balloon-left": `${left}%`, "--balloon-delay": `${index * 0.16}s`, "--balloon-duration": `${5.6 + (index % 3) * 0.45}s` }}
                key={left}
              />
            ))}
          </div>
        )}
        {!started && (
          <AnimatePresence mode="wait">
            {openingPhase === "date" && (
              <motion.div
                className="opening-content opening-date-stage"
                key="date"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.35 } }}
                transition={{ duration: 0.8 }}
              >
                <p className="opening-date">29 · 11 · 1980</p>
              </motion.div>
            )}
            {openingPhase === "celebration" && (
              <motion.div
                className="opening-content birthday-cheer"
                key="birthday"
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 1.02, y: -8, transition: { duration: 0.65 } }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="eyebrow">Today is all about you</p>
                <h1>Happy Birthday,<br />Mumma!</h1>
              </motion.div>
            )}
            {(openingPhase === "transform" || openingPhase === "ready") && (
              <motion.div
                className={`opening-content ${started ? "opening-compact" : ""}`}
                key="final-opening"
                initial={openingPhase === "ready" ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.95, staggerChildren: 0.22, delayChildren: 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                <motion.p
                  className="opening-date"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.8, delay: 0.1 }}
                >
                  29 · 11 · 1980
                </motion.p>
                <motion.h1
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, delay: 0.55 }}
                >
                  The day you arrived.
                </motion.h1>
                {!started && (
                  <>
                    <motion.div
                      className="opening-copy"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.9, delay: 1.15 }}
                    >
                      <p>I made you something.</p>
                    </motion.div>
                    <motion.button
                      className="begin-button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.9, delay: 1.7 }}
                      onClick={() => {
                        setStarted(true);
                        setTimeout(() => scrollTo("favourite"), 350);
                      }}
                    >
                      Begin <ArrowDown size={16} />
                    </motion.button>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        )}
        {started && (
          <motion.div
            className="opening-content opening-compact"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.15 }}
          >
            <p className="opening-date">29 · 11 · 1980</p>
            <h1>The day you arrived.</h1>
          </motion.div>
        )}
      </section>

      <section className="favourite-section section-dark" id="favourite">
        <StarField count={55} />
        <FavouriteChild />
      </section>

      <section className="questions-section section-dark" id="questions">
        <StarField count={40} />
        <PersonalQuestions />
      </section>

      <section className="birthday-intro section-dark" id="birthday-intro">
        <Reveal>
          <p className="opening-date">29 November 1980</p>
          <h2>Somewhere in Saharanpur,<br />a new story had just begun.</h2>
          <button className="text-button" onClick={() => scrollTo("astronomy")}>
            Let's see what the sky was doing <ArrowDown size={16} />
          </button>
        </Reveal>
      </section>

      <section className="astronomy-section" id="astronomy">
        <div className="astronomy-heading">
          <p className="eyebrow">Where the planets were</p>
          <h2>{birthdayAstronomy.date}</h2>
          <p>{birthdayAstronomy.place}</p>
        </div>
        <Suspense fallback={<div className="scene-loading">Setting the sky in place...</div>}>
          <AstronomyScene />
        </Suspense>
        <div className="astronomy-facts">
          <div>
            <span>Moon</span>
            <strong>{birthdayAstronomy.moonPhase}</strong>
          </div>
          <p>{birthdayAstronomy.illumination} from our perspective.</p>
        </div>
        <p className="astronomy-scale-note">Distances are visually compressed for clarity.</p>
        <p className="astronomy-disclaimer">
          <strong>The universe on the day you arrived.</strong>
          <em>{birthdayAstronomy.date} — the planets, the stars, and a moment in time.</em>
        </p>
        <button className="text-button" onClick={() => scrollTo("memories")}>
          Continue to the memories <ArrowDown size={16} />
        </button>
      </section>

      <Memories />

      <section className="letter-section section-dark" id="letter">
        <Reveal className="letter">
          <p className="eyebrow">A letter, just in case</p>

<h2>Dear Mumma,</h2>

<p>
I don't really know how to fit everything I want to say into a few paragraphs.
</p>

<p>
You've been there for me through more things than I probably realize,
and somehow, through all of it, you've always made things feel a little easier.
</p>

<p>
There are so many little things you do that I probably don't say thank you for enough the things you remember, the things you worry about,
the things you do without ever expecting anything in return.
</p>

<p>
I think that's what makes you so special.
It's not just the big things.
It's all the small, everyday things that make a place feel like home.
</p>

<p>
I've grown up a lot since you first became my mom,
but one thing that hasn't changed is how lucky I feel to have you.
</p>

<p>
I may not always say it,
and I definitely don't say it as often as I should,
but I love you more than I could ever put into a website.
</p>

<p>
So today, I just wanted to make you something
that you could look back at and know that you are loved,
appreciated,
and very, very important to me.
</p>

<p>
Happy Birthday, Mumma.
</p>

<p>
Here's to you and to all the years, memories, laughs, arguments, and moments
that made me who I am.
</p>

<p className="signature">— Raghav</p>
          <button className="text-button" onClick={() => scrollTo("final")}>
            One more thing <ArrowDown size={16} />
          </button>
        </Reveal>
      </section>

      <section className="final-section section-dark" id="final">
        <StarField count={80} />
        <Reveal className="final-content">
          <p className="eyebrow">Today, and always</p>
          <h2>Happy Birthday, Mumma!</h2>
          <p className="final-date">29 · 11 · 1980 → forever</p>
          <p className="final-note">Made with love,<br />and a questionable amount of JavaScript.</p>
          <button className="text-button replay" onClick={() => scrollTo("opening")}>
            <RotateCcw size={15} /> Replay
          </button>
        </Reveal>
      </section>
    </main>
  );
}
