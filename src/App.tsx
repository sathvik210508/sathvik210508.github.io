import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Github,
  Linkedin,
  Menu,
  X,
  Code2,
  Sparkles,
  GraduationCap,
  Trophy
} from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import DeveloperCharacter from "./components/DeveloperCharacter";
import TechSpheres from "./components/TechSpheres";

gsap.registerPlugin(ScrollTrigger);

const NAV_ITEMS = ["Home", "About", "Projects", "Experience", "Skills", "Contact"];

const projects = [
  {
    number: "01",
    name: "Skill Intelligence Platform",
    type: "Academia × Industry",
    description:
      "A platform concept for skill mapping, internships and placement collaboration.",
    stack: ["React", "Node.js", "MongoDB"],
    accent: "blue"
  },
  {
    number: "02",
    name: "REPLATE",
    type: "Social Impact",
    description:
      "A smart food redistribution platform connecting surplus food with communities.",
    stack: ["MERN", "Express", "Node.js"],
    accent: "mint"
  },
  {
    number: "03",
    name: "AI Coal Mine Governance System",
    type: "AI × Mine Safety & Governance",
    description:
      "An AI-powered coal mine governance and compliance monitoring platform designed to improve mine safety, streamline statutory compliance, and support intelligent decision-making.",
    stack: ["Artificial Intelligence", "Full-Stack Development", "Mine Safety"],
    accent: "violet",
    github: "https://github.com/sathvik210508/SIH26024-AI-coal-mine-governance-system"
  }
];

const technologies = [
  { name: "C++", icon: "cplusplus/cplusplus-original" },
  { name: "Python", icon: "python/python-original" },
  { name: "Java", icon: "java/java-original" },
  { name: "JavaScript", icon: "javascript/javascript-original" },
  { name: "React", icon: "react/react-original" },
  { name: "Node.js", icon: "nodejs/nodejs-original" },
  { name: "Express", icon: "express/express-original" },
  { name: "MongoDB", icon: "mongodb/mongodb-original" },
  { name: "MySQL", icon: "mysql/mysql-original" },
  { name: "Git", icon: "git/git-original" },
  { name: "GitHub", icon: "github/github-original" },
  { name: "HTML5", icon: "html5/html5-original" },
  { name: "CSS3", icon: "css3/css3-original" },
  { name: "TensorFlow", icon: "tensorflow/tensorflow-original" }
];

export default function App() {
  const rootRef = useRef<HTMLElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // Real synchronized loading progress tracking
  const [fontsReady, setFontsReady] = useState(false);
  const [charReady, setCharReady] = useState(false);
  const [spheresReady, setSpheresReady] = useState(false);
  const [texturesRatio, setTexturesRatio] = useState(0);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [loaderExiting, setLoaderExiting] = useState(false);
  const [loaderRemoved, setLoaderRemoved] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const handleCharReady = useCallback(() => setCharReady(true), []);
  const handleSpheresReady = useCallback(() => setSpheresReady(true), []);
  const handleTextureProgress = useCallback((loaded: number, total: number) => {
    setTexturesRatio(total > 0 ? loaded / total : 1);
  }, []);

  // Track fonts readiness
  useEffect(() => {
    let active = true;
    const done = () => {
      if (active) setFontsReady(true);
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(done).catch(done);
    } else {
      done();
    }
    // Safety timeout so external CDN delays never block the portfolio
    const fallback = window.setTimeout(() => {
      if (!active) return;
      setFontsReady(true);
      setCharReady(true);
      setSpheresReady(true);
      setTexturesRatio(1);
    }, 3600);

    return () => {
      active = false;
      window.clearTimeout(fallback);
    };
  }, []);

  // Compute real target progress (weights sum to 100)
  const targetProgress = Math.min(
    100,
    Math.round(
      (fontsReady ? 20 : 0) +
        (charReady ? 25 : 0) +
        (spheresReady ? 20 : 0) +
        texturesRatio * 35
    )
  );

  // Smooth damped interpolation for loader percentage & graceful exit
  const progressValueRef = useRef(0);
  const loaderMountRef = useRef(performance.now());
  useEffect(() => {
    if (loaderRemoved) return;

    let raf = 0;

    const step = (now: number) => {
      const elapsed = now - loaderMountRef.current;
      const diff = targetProgress - progressValueRef.current;
      if (Math.abs(diff) < 0.25) {
        progressValueRef.current = targetProgress;
      } else {
        progressValueRef.current += diff * 0.14;
      }

      const rounded = Math.min(100, Math.round(progressValueRef.current));
      setDisplayProgress(rounded);

      if (rounded >= 100 && targetProgress >= 100 && elapsed > 520) {
        setLoaderExiting(true);
        window.setTimeout(() => {
          setLoaderRemoved(true);
          ScrollTrigger.refresh();
        }, 620);
        return;
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [targetProgress, loaderRemoved]);

  // Lock page scroll while loader or mobile menu is open
  useEffect(() => {
    const locked = !loaderRemoved || mobileMenuOpen;
    document.body.style.overflow = locked ? "hidden" : "";
    if (locked) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [loaderRemoved, mobileMenuOpen]);

  // Dynamic loading phase text
  const loadingStage =
    displayProgress < 30
      ? "INITIALIZING 3D CHARACTER"
      : displayProgress < 65
        ? "LOADING TECH TOOLKIT"
        : displayProgress < 96
          ? "PREPARING TYPOGRAPHY"
          : "EXPERIENCE READY";

  // Setup Lenis smooth scrolling + ScrollTrigger synchronization
  useEffect(() => {
    if (!rootRef.current) return;

    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const lenis = new Lenis({
      lerp: prefersReduced ? 1 : 0.085,
      smoothWheel: !prefersReduced
    });
    lenisRef.current = lenis;

    const onLenisScroll = ({ progress }: { progress: number }) => {
      ScrollTrigger.update();
      setScrolled(window.scrollY > 40);
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }
    };
    lenis.on("scroll", onLenisScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // Smooth anchor navigation via Lenis
    const anchors = Array.from(
      rootRef.current.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')
    );
    const onAnchorClick = (event: MouseEvent) => {
      const target = (event.currentTarget as HTMLAnchorElement).getAttribute("href");
      if (!target || target === "#") return;
      const el = document.querySelector(target);
      if (el) {
        event.preventDefault();
        setMobileMenuOpen(false);
        lenis.scrollTo(el as HTMLElement, { offset: -20, duration: 1.1 });
      }
    };
    anchors.forEach((a) => a.addEventListener("click", onAnchorClick));

    const ctx = gsap.context(() => {
      if (prefersReduced) return;

      // Project card subtle 3D tilt hover
      gsap.utils.toArray<HTMLElement>(".project-card").forEach((card) => {
        card.addEventListener("pointermove", (event) => {
          const rect = card.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;

          gsap.to(card, {
            rotateY: x * 5.5,
            rotateX: -y * 5.5,
            transformPerspective: 950,
            duration: 0.35,
            ease: "power2.out"
          });
        });

        card.addEventListener("pointerleave", () =>
          gsap.to(card, {
            rotateX: 0,
            rotateY: 0,
            duration: 0.55,
            ease: "power3.out"
          })
        );
      });

      // Scroll-triggered reveals across all sections
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((element) => {
        gsap.from(element, {
          y: 44,
          opacity: 0,
          duration: 0.85,
          ease: "power3.out",
          scrollTrigger: {
            trigger: element,
            start: "top 88%",
            once: true
          }
        });
      });

      // Staggered cards inside project list & stats & contact cards
      gsap.from(".stat", {
        y: 26,
        opacity: 0,
        duration: 0.65,
        stagger: 0.1,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".stat-grid",
          start: "top 86%",
          once: true
        }
      });

      gsap.from(".timeline-item", {
        y: 30,
        opacity: 0,
        duration: 0.72,
        stagger: 0.14,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".timeline",
          start: "top 86%",
          once: true
        }
      });

      gsap.from(".contact-card", {
        y: 24,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".contact-details",
          start: "top 90%",
          once: true
        }
      });

      gsap.to(".orbit-note", {
        y: -12,
        duration: 3.1,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut"
      });

      gsap.to(".art-orbit", {
        rotate: 335,
        duration: 20,
        repeat: -1,
        ease: "none"
      });

      gsap.to(".intro-strip b", {
        rotate: 180,
        duration: 3,
        stagger: 0.25,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut"
      });
    }, rootRef);

    return () => {
      anchors.forEach((a) => a.removeEventListener("click", onAnchorClick));
      gsap.ticker.remove(tick);
      lenis.off("scroll", onLenisScroll);
      ctx.revert();
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Trigger hero entrance AFTER the loader finishes so the user actually sees it!
  useEffect(() => {
    if (!loaderExiting || !rootRef.current) return;
    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".hero-copy > *", {
        y: 36,
        opacity: 0,
        duration: 0.9,
        stagger: 0.09
      })
        .from(
          ".hero-frame-tag, .scene-label, .orbit-note, .float-pill, .scene-caption, .scroll-cue",
          {
            y: 18,
            opacity: 0,
            duration: 0.72,
            stagger: 0.08
          },
          "-=0.58"
        )
        .from(
          ".hero-bottom-bar",
          {
            y: 14,
            opacity: 0,
            duration: 0.65
          },
          "-=0.4"
        );
    }, rootRef);

    return () => ctx.revert();
  }, [loaderExiting]);

  return (
    <main ref={rootRef}>
      {/* Synchronized Loader */}
      {!loaderRemoved && (
        <div
          className={`site-loader ${loaderExiting ? "is-exiting" : ""}`}
          role="status"
          aria-live="polite"
        >
          <div className="loader-brand">
            s<span>K</span>
            <i>.</i>
          </div>

          <div className="loader-center">
            <p className="loader-stage">{loadingStage}</p>
            <div className="loader-number">
              <span>{displayProgress}</span>
              <small>%</small>
            </div>
            <div className="loader-track">
              <span style={{ transform: `scaleX(${displayProgress / 100})` }} />
            </div>
            <div className="loader-meta">
              <span>SYNCING ASSETS</span>
              <span>
                {Math.round(texturesRatio * technologies.length)}/{technologies.length} LOGOS
              </span>
            </div>
          </div>

          <span className="loader-corner">SATHVIK KIRAN · DEVELOPER PORTFOLIO</span>
        </div>
      )}

      {/* Ambient Atmospheric Gradients */}
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      {/* Persistent Seated 3D Developer Character visible throughout the entire site */}
      <DeveloperCharacter onReady={handleCharReady} />

      {/* Fixed Header with Scroll Progress Indicator */}
      <header className={`nav-wrap ${scrolled ? "is-scrolled" : ""}`}>
        <div className="scroll-progress-track" aria-hidden="true">
          <div ref={progressBarRef} className="scroll-progress-fill" />
        </div>

        <a className="brand" href="#home" aria-label="Sathvik home">
          s<span>K</span>
          <i>.</i>
        </a>

        <nav className="desktop-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <a key={item} href={`#${item.toLowerCase()}`}>
              {item}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <a
            className="icon-link"
            href="https://github.com/sathvik210508"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub"
          >
            <Github size={18} />
          </a>

          <a
            className="icon-link"
            href="https://www.linkedin.com/in/sathvik-kiran-bangaru-571226394/"
            target="_blank"
            rel="noreferrer"
            aria-label="LinkedIn"
          >
            <Linkedin size={18} />
          </a>

          <a className="resume-button" href="#contact">
            Let's talk <ArrowUpRight size={15} />
          </a>
        </div>

        <button
          className="mobile-menu"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {/* Mobile Navigation Drawer */}
      <div
        className={`mobile-drawer ${mobileMenuOpen ? "is-open" : ""}`}
        aria-hidden={!mobileMenuOpen}
      >
        <nav className="mobile-drawer-nav" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item, idx) => (
            <a
              key={item}
              href={`#${item.toLowerCase()}`}
              style={{ transitionDelay: `${idx * 45}ms` }}
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>0{idx + 1}</span>
              {item}
              <ArrowUpRight size={18} />
            </a>
          ))}
        </nav>
        <div className="mobile-drawer-footer">
          <a
            href="https://github.com/sathvik210508"
            target="_blank"
            rel="noreferrer"
          >
            <Github size={16} /> GitHub
          </a>
          <a
            href="https://www.linkedin.com/in/sathvik-kiran-bangaru-571226394/"
            target="_blank"
            rel="noreferrer"
          >
            <Linkedin size={16} /> LinkedIn
          </a>
        </div>
      </div>

      {/* HERO SECTION — Editorial composition inspired by Ref 1, keeping midnight colors */}
      <section className="hero section-shell" id="home">
        <div className="hero-top-meta">
          <div className="hero-frame-tag">
            <span className="status-dot" />
            AI & Data Science Undergraduate
          </div>
          <div className="scene-label">
            CREATIVE ENGINEERING <span>— 01</span>
          </div>
        </div>

        <div className="hero-stage-grid">
          <div className="hero-copy">
            <p className="hero-kicker">
              <span className="eyebrow-line" />
              HELLO, I'M
            </p>

            <h1>
              Sathvik
              <br />
              <span>Kiran.</span>
            </h1>

            <h2>
              Building ideas into <em>digital experiences.</em>
            </h2>

            <p className="hero-description">
              Aspiring software engineer exploring full-stack development,
              AI/ML and creative ways to solve real-world problems.
            </p>

            <div className="hero-buttons">
              <a className="button button-dark" href="#projects">
                Explore my work <ArrowRight size={17} />
              </a>

              <a className="button button-light" href="#about">
                More about me
              </a>
            </div>
          </div>

          <div className="hero-visual">
            <div className="orbit-note">
              <Sparkles size={14} /> THINK. BUILD. ITERATE.
            </div>

            <span className="float-pill pill-code">
              <Code2 size={14} /> building cool things
            </span>

            <span className="float-pill pill-ai">
              ✧ curious about AI
            </span>

            <div className="scene-caption">
              Curiosity in motion
              <span>Code • Create • Repeat</span>
            </div>
          </div>
        </div>

        <div className="hero-bottom-bar">
          <div className="hero-footnote">
            <span>BASED IN INDIA</span>
            <span className="footnote-divider">/</span>
            <span>AVAILABLE FOR LEARNING & COLLABORATION</span>
          </div>

          <a className="scroll-cue" href="#about">
            <span>SCROLL TO EXPLORE</span>
            <ArrowDown size={14} />
          </a>
        </div>
      </section>

      <section className="intro-strip">
        <span>CODE WITH PURPOSE</span>
        <b>✳</b>
        <span>DESIGN WITH INTENT</span>
        <b>✳</b>
        <span>BUILD FOR IMPACT</span>
        <b>✳</b>
        <span>STAY CURIOUS</span>
      </section>

      <section className="about section-shell section-pad" id="about">
        <div className="section-heading reveal">
          <p className="section-index">01 / ABOUT</p>
          <h2>
            Curious mind.
            <br />
            <span>Builder's mindset.</span>
          </h2>
        </div>

        <div className="about-content reveal">
          <p className="large-copy">
            I'm a B.Tech student in{" "}
            <strong>Artificial Intelligence & Data Science</strong> at CBIT,
            Hyderabad. I enjoy turning ideas into useful digital products
            through code, experimentation and collaboration.
          </p>

          <div className="stat-grid">
            <div className="stat">
              <GraduationCap />
              <strong>8.44</strong>
              <span>CGPA · update if changed</span>
            </div>

            <div className="stat">
              <Trophy />
              <strong>SIH</strong>
              <span>College-level selection</span>
            </div>

            <div className="stat">
              <Code2 />
              <strong>100+</strong>
              <span>LeetCode · update count</span>
            </div>
          </div>

          <p className="small-copy">
            My interests span software engineering, full-stack development
            and applied AI. I'm focused on learning deeply, shipping projects
            and becoming a stronger engineer.
          </p>
        </div>
      </section>

      <section className="projects section-pad" id="projects">
        <div className="section-shell">
          <div className="section-heading reveal">
            <p className="section-index">02 / SELECTED WORK</p>
            <h2>
              Ideas made <span>tangible.</span>
            </h2>
            <p className="heading-aside">
              A selection of things I've been building and exploring.
            </p>
          </div>

          <div className="project-list">
            {projects.map((project) => (
              <article
                className={`project-card ${project.accent} reveal`}
                key={project.number}
              >
                <div className="project-number">
                  {project.number} <span>— {project.type}</span>
                </div>

                <div className="project-art">
                  <div className="art-orbit" />
                  <div className="art-core">
                    <Code2 size={48} />
                  </div>
                  <span className="art-index">{project.number}</span>
                </div>

                <div className="project-info">
                  <h3>{project.name}</h3>
                  <p>{project.description}</p>

                  <div className="tag-row">
                    {project.stack.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>

                  <a
                    href={project.github ?? "https://github.com/sathvik210508"}
                    target="_blank"
                    rel="noreferrer"
                    className="project-link"
                  >
                    View project <ArrowUpRight size={16} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SKILLS — Realistic 3D Ceramic Technology Spheres inspired by Ref 3 */}
      <section className="skills section-shell section-pad" id="skills">
        <div className="section-heading reveal">
          <p className="section-index">03 / TOOLKIT</p>
          <h2>
            Tools I use to
            <br />
            <span>make things happen.</span>
          </h2>
        </div>

        <div className="skill-area reveal">
          <p className="skill-kicker">TECHNOLOGIES & AREAS</p>

          <div className="tech-stage">
            <div className="tech-watermark" aria-hidden="true">
              MY TECHSTACK
            </div>
            <TechSpheres
              technologies={technologies}
              onReady={handleSpheresReady}
              onTextureProgress={handleTextureProgress}
            />
          </div>

          <div className="tech-pill-strip" aria-label="Technology names">
            {technologies.map((tech) => (
              <span key={tech.name}>{tech.name}</span>
            ))}
          </div>

          <p className="tech-hint">MOVE OR CLICK · EXPLORE THE 3D TOOLKIT</p>
        </div>
      </section>

      <section className="experience section-pad" id="experience">
        <div className="section-shell">
          <div className="section-heading reveal">
            <p className="section-index">04 / EXPERIENCE & EDUCATION</p>
            <h2>
              Learning by <span>doing.</span>
            </h2>
          </div>

          <div className="timeline reveal">
            <div className="timeline-item">
              <span className="timeline-date">2026</span>
              <div>
                <h3>Smart India Hackathon</h3>
                <p>
                  Worked on an academia–industry skill mapping and
                  collaboration platform; advanced through the college-level
                  selection process.
                </p>
              </div>
              <span className="timeline-type">HACKATHON</span>
            </div>

            <div className="timeline-item">
              <span className="timeline-date">2025 — PRESENT</span>
              <div>
                <h3>B.Tech — AI & Data Science</h3>
                <p>
                  Chaitanya Bharathi Institute of Technology (CBIT), Hyderabad.
                </p>
              </div>
              <span className="timeline-type">EDUCATION</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="contact section-shell section-pad" id="contact">
        <p className="section-index reveal">05 / GET IN TOUCH</p>

        <div className="contact-main reveal">
          <div className="contact-heading">
            <h2>
              Have an idea?
              <br />
              <span>Let's build it.</span>
            </h2>
            <p className="contact-name">Sathvik Kiran</p>
          </div>

          <div className="contact-details">
            <a href="mailto:sathvik210508@gmail.com" className="contact-card">
              <span>EMAIL</span>
              <strong>sathvik210508@gmail.com</strong>
              <ArrowUpRight />
            </a>

            <a href="tel:+918500981991" className="contact-card">
              <span>PHONE</span>
              <strong>+91 8500981991</strong>
              <ArrowUpRight />
            </a>

            <a
              href="https://www.linkedin.com/in/sathvik-kiran-bangaru-571226394/"
              target="_blank"
              rel="noreferrer"
              className="contact-card"
            >
              <span>LINKEDIN</span>
              <strong>Connect with me</strong>
              <ArrowUpRight />
            </a>

            <a
              href="https://github.com/sathvik210508"
              target="_blank"
              rel="noreferrer"
              className="contact-card"
            >
              <span>GITHUB</span>
              <strong>sathvik210508</strong>
              <ArrowUpRight />
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <a className="brand" href="#home">
            s<span>K</span>
            <i>.</i>
          </a>

          <span>DESIGNED & BUILT BY SATHVIK KIRAN</span>

          <div>
            <a
              href="https://github.com/sathvik210508"
              target="_blank"
              rel="noreferrer"
            >
              GITHUB
            </a>
            <a
              href="https://www.linkedin.com/in/sathvik-kiran-bangaru-571226394/"
              target="_blank"
              rel="noreferrer"
            >
              LINKEDIN
            </a>
          </div>

          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </main>
  );
}
