"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useSiteImages } from "./use-site-images";
import { useHomepageContent } from "./use-homepage-content";
import { useGetAnnouncementsQuery } from "@/lib/store/api";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays, Clock3, ExternalLink, FileText,
  Megaphone, Users,
} from "lucide-react";
import { bangladeshNow, DAYS, minutes, type ClassEntry, type Teacher } from "@/lib/models";
import type { PortalPage } from "./college-header";

type Page = PortalPage;
const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);
const bdDate = (date: Date) => new Intl.DateTimeFormat("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(date);
gsap.registerPlugin(useGSAP, ScrollTrigger);

export default function Landing({
  classes, teachers, publicStats, role, onNavigate,
}: {
  classes: ClassEntry[];
  teachers: Teacher[];
  publicStats?: { classes: number; teachers: number; today: number };
  role?: string;
  onAdminForm?: (form: "teacher" | "department_head") => void;
  onNavigate: (page: Page) => void;
}) {
  const picture = useSiteImages();
  const content = useHomepageContent();
  const { data: announcements = [] } = useGetAnnouncementsQuery();
  const [slideIndex, setSlideIndex] = useState(0);
  const [valueIndex, setValueIndex] = useState(0);
  const prefersReducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const landingRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => setSlideIndex((current) => (current + 1) % 3), 7000);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);
  useGSAP(() => {
    if (prefersReducedMotion) return;
    const intro = gsap.timeline();
    intro.fromTo(".portal-hero-slide.active img", { scale: 1.035, x: 24 }, {
      scale: 1,
      x: 0,
      duration: 0.95,
      ease: "power2.out",
      clearProps: "transform",
    }, 0);
    intro.fromTo(".portal-hero-content > *", { autoAlpha: 0, x: -24 }, {
      autoAlpha: 1,
      x: 0,
      duration: 0.58,
      stagger: 0.09,
      ease: "power2.out",
      clearProps: "all",
    }, 0.08);
  }, { scope: heroRef, dependencies: [slideIndex, prefersReducedMotion], revertOnUpdate: true });
  useGSAP(() => {
    if (prefersReducedMotion || !landingRef.current) return;
    const root = landingRef.current;
    const media = gsap.matchMedia(root);
    const animateRevealTargets = (isMobile: boolean) => {
      root.querySelectorAll<HTMLElement>("[data-gsap-reveal]").forEach((element) => {
        const direction = isMobile
          ? element.dataset.gsapMobileDirection ?? element.dataset.gsapDirection
          : element.dataset.gsapDirection;
        const distance = isMobile ? 30 : 42;
        const start = direction === "top" ? { y: -distance } : { x: direction === "left" ? -distance : distance };
        gsap.fromTo(element, { autoAlpha: 0, ...start }, {
          autoAlpha: 1,
          x: 0,
          y: 0,
          duration: 0.72,
          ease: "power3.out",
          scrollTrigger: {
            trigger: element,
            start: "top 86%",
            toggleActions: "restart none restart reset",
          },
        });
      });
    };
    media.add("(max-width: 700px)", () => animateRevealTargets(true));
    media.add("(min-width: 701px)", () => animateRevealTargets(false));
    return () => media.revert();
  }, { scope: landingRef, dependencies: [prefersReducedMotion], revertOnUpdate: true });
  const notices = announcements.slice(0, 3);
  const now = bangladeshNow();
  const today = classes.filter((entry) => entry.day === now.day).sort((a, b) => a.start.localeCompare(b.start));
  const next = today.find((entry) => minutes(entry.end) > now.minute);
  const todayCount = publicStats?.today ?? today.length;
  const classCount = publicStats?.classes ?? classes.length;
  const teacherCount = publicStats?.teachers ?? teachers.length;
  const slides = [
    { image: picture("homeHero"), text: content.hero.slides[0] },
    { image: picture("heroSecond"), text: content.hero.slides[1] },
    { image: picture("heroThird"), text: content.hero.slides[2] },
  ];
  const explore = [
    { label: content.explore.tabCampus, title: content.explore.academicTitle, body: content.explore.academicBody, route: "routine" as Page, image: picture("campus") },
    { label: content.explore.tabExams, title: content.explore.examTitle, body: content.explore.examBody, route: "exam-routine" as Page, image: picture("storyOne") },
    { label: "ফলাফল", title: "ফলাফল খুঁজুন", body: "প্রকাশিত পরীক্ষার ফলাফল ও নিজের একাডেমিক তথ্য খুঁজুন।", route: "student-lookup" as Page, image: picture("galleryOne") },
    { label: content.explore.tabCommunity, title: content.explore.studentTitle, body: content.explore.studentBody, route: "student-lookup" as Page, image: picture("storyTwo") },
  ];
  const featuredImages = ["about", "campus", "storyOne", "storyTwo", "galleryOne", "galleryTwo"] as const;
  const galleryImages = ["galleryOne", "galleryTwo", "galleryThree", "galleryFour", "galleryFive", "gallerySix", "gallerySeven"] as const;
  const valueImages = ["valueOne", "valueTwo", "valueThree", "valueFour", "valueFive"] as const;

  return <div className="landing-portal" ref={landingRef}>
    <div className="portal-notice-strip">
      <div className="portal-width">
        <span className="portal-notice-label"><Bell size={14}/>{content.news.eyebrow}</span>
        <p>{notices[0]?.title ?? content.hero.updatingLabel}</p>
        <button onClick={() => onNavigate("announcements")}>{content.news.allLabel} <ArrowUpRight size={15}/></button>
      </div>
    </div>

    <main className="portal-width portal-main">
      <section className="portal-hero" ref={heroRef} aria-roledescription="carousel" aria-label={content.hero.slideLabel}>
        {slides.map((slide, index) => <div className={`portal-hero-slide ${slideIndex === index ? "active" : ""}`} key={slide.image.key} aria-hidden={slideIndex !== index}>
          <img loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} decoding="async" width={1600} height={900} src={slide.image.url} alt={slide.image.alt}/>
        </div>)}
        <div className="portal-hero-shade"/>
        <div className="portal-hero-content">
          <span className="portal-eyebrow">{content.hero.eyebrow}</span>
          <h1>{slides[slideIndex].text.title}</h1>
          <p>{slides[slideIndex].text.description}</p>
          <div className="portal-hero-actions">
            <button className="portal-button-primary" onClick={() => onNavigate("routine")}><CalendarDays size={17}/>{content.hero.primaryLabel}</button>
            <button className="portal-button-secondary" onClick={() => onNavigate("exam-routine")}><FileText size={17}/>{content.navigation.exams}</button>
          </div>
        </div>
        <div className="portal-hero-bottom">
          <div className="portal-hero-slide-count"><strong>0{slideIndex + 1}</strong><span>/ 03</span></div>
          <div className="portal-hero-dots" role="tablist" aria-label={content.hero.slideLabel}>{slides.map((slide, index) => <button type="button" key={slide.image.key} role="tab" aria-selected={slideIndex === index} aria-label={`${index + 1} নম্বর ছবি`} onClick={() => setSlideIndex(index)}><span/></button>)}</div>
          <span className="portal-hero-date">{DAYS[now.day]} · {bdDate(new Date())}</span>
        </div>
      </section>

      <section className="portal-about-section">
        <SideReveal className="portal-about-images" direction="left">
          <img loading="lazy" decoding="async" className="portal-about-main-image" src={picture("about").url} alt={picture("about").alt}/>
          <img loading="lazy" decoding="async" className="portal-about-detail-image" src={picture("learning").url} alt={picture("learning").alt}/>
          <span className="portal-photo-caption">{content.about.eyebrow}</span>
        </SideReveal>
        <SideReveal className="portal-about-copy" direction="right">
          <span className="portal-overline">{content.about.eyebrow}</span>
          <h2>{content.about.title}</h2>
          <p>{content.about.body}</p>
          <div className="portal-purpose-grid">
            <article><span>01</span><h3>{content.about.purposeTitle}</h3><p>{content.about.purposeBody}</p></article>
            <article><span>02</span><h3>{content.about.promiseTitle}</h3><p>{content.about.promiseBody}</p></article>
          </div>
          <a className="portal-text-link" href="https://kurigramgc.college.gov.bd/" target="_blank" rel="noopener noreferrer">{content.about.linkLabel}<ArrowUpRight size={17}/></a>
        </SideReveal>
      </section>

      <section className="portal-stat-band" aria-label={content.stats.eyebrow}>
        <SideReveal className="portal-stat-intro" direction="left"><span>{content.stats.eyebrow}</span><h2>{content.stats.title}</h2></SideReveal>
        <SideReveal className="portal-stat-list" direction="right">
          <div><CalendarDays size={21}/><span>{content.stats.classesLabel}</span><strong>{bn(classCount)}</strong></div>
          <div><Users size={21}/><span>{content.stats.teachersLabel}</span><strong>{bn(teacherCount)}</strong></div>
          <div><Clock3 size={21}/><span>{content.stats.todayLabel}</span><strong>{bn(todayCount)}</strong></div>
        </SideReveal>
      </section>

      <section className="portal-campus-section">
        <SideReveal className="portal-campus-visual" direction="left">
          <img loading="lazy" decoding="async" className="portal-campus-main-image" src={picture("campus").url} alt={picture("campus").alt}/>
          <div className="portal-campus-note"><Clock3 size={18}/><span><small>{content.hero.liveLabel}</small><strong>{DAYS[now.day]} · {bn(todayCount)} {content.hero.scheduledLabel}</strong></span></div>
        </SideReveal>
        <SideReveal className="portal-campus-copy" direction="right">
          <span className="portal-overline">{content.campus.eyebrow}</span>
          <h2>{content.campus.title}</h2>
          <p>{content.campus.body}</p>
          <div className="portal-next-class"><small>{next ? content.hero.nextLabel : content.planner.title}</small><strong>{next ? `${next.start} · ${next.title}` : publicStats && !classes.length ? content.hero.updatingLabel : content.hero.noNextLabel}</strong></div>
          <button className="portal-text-link" onClick={() => onNavigate("announcements")}>{content.campus.linkLabel}<ArrowUpRight size={17}/></button>
        </SideReveal>
      </section>

      <section className="portal-feature-section">
        <SideReveal className="portal-section-heading" direction="left"><div><span className="portal-overline">{content.featuresSection.eyebrow}</span><h2>{content.featuresSection.title}</h2></div><button className="portal-text-link" onClick={() => onNavigate("announcements")}>{content.news.allLabel}<ArrowUpRight size={17}/></button></SideReveal>
        <div className="portal-feature-grid">{content.features.map((feature, index) => {
          const image = picture(featuredImages[index]);
          const direction = index % 3 === 1 ? "top" : index % 3 === 0 ? "left" : "right";
          return <article className="portal-feature-card" key={index} data-gsap-reveal data-gsap-direction={direction} data-gsap-mobile-direction={index % 2 === 0 ? "left" : "right"}>
            <img loading="lazy" decoding="async" src={image.url} alt={image.alt}/>
            <div><span>{feature.eyebrow}</span><h3>{feature.title}</h3><p>{feature.body}</p></div>
          </article>;
        })}</div>
      </section>

      <section className="portal-values-section">
        <SideReveal className="portal-values-heading" direction="left"><span className="portal-overline">{content.values.eyebrow}</span><h2>{content.values.title}</h2><p>{content.values.intro}</p></SideReveal>
        <SideReveal className="portal-values-carousel" direction="right">
          <div className="portal-values-visual"><img loading="lazy" decoding="async" src={picture(valueImages[valueIndex]).url} alt={picture(valueImages[valueIndex]).alt}/><span>0{valueIndex + 1} <i>/ 05</i></span></div>
          <div className="portal-values-copy"><span className="portal-values-kicker">{content.values.eyebrow}</span><h3>{content.values.items[valueIndex].title}</h3><p>{content.values.items[valueIndex].body}</p><div className="portal-values-controls"><button type="button" aria-label="আগের মূল্যবোধ" onClick={() => setValueIndex((index) => (index + valueImages.length - 1) % valueImages.length)}><ArrowLeft size={19}/></button><div role="tablist" aria-label={content.values.title}>{content.values.items.map((item, index) => <button type="button" role="tab" aria-selected={index === valueIndex} aria-label={item.title} key={item.title} onClick={() => setValueIndex(index)}><span/></button>)}</div><button type="button" aria-label="পরের মূল্যবোধ" onClick={() => setValueIndex((index) => (index + 1) % valueImages.length)}><ArrowRight size={19}/></button></div></div>
        </SideReveal>
      </section>

      <section className="portal-quote-section">
        <img loading="lazy" decoding="async" src={picture("quote").url} alt={picture("quote").alt} data-gsap-reveal data-gsap-direction="left"/><div className="portal-quote-shade"/>
        <SideReveal direction="right"><span className="portal-quote-mark">“</span><span className="portal-overline">{content.quote.eyebrow}</span><blockquote>{content.quote.body}</blockquote><span className="portal-quote-attribution">{content.quote.attribution}</span></SideReveal>
      </section>

      <section className="portal-stories-section">
        <SideReveal className="portal-section-heading" direction="left"><div><span className="portal-overline">{content.stories.eyebrow}</span><h2>{content.stories.title}</h2></div></SideReveal>
        <SideReveal className="portal-story-grid" direction="right">
          <motion.article className="portal-story-card" whileHover={prefersReducedMotion ? undefined : { y: -5 }} transition={{ duration: 0.22, ease: "easeOut" }}><img loading="lazy" decoding="async" src={picture("storyOne").url} alt={picture("storyOne").alt}/><div><span>{content.stories.eyebrow}</span><h3>{content.stories.firstTitle}</h3><p>{content.stories.firstBody}</p><button className="portal-text-link" onClick={() => onNavigate("announcements")}>{content.news.allLabel}<ArrowUpRight size={17}/></button></div></motion.article>
          <motion.article className="portal-story-card" whileHover={prefersReducedMotion ? undefined : { y: -5 }} transition={{ duration: 0.22, ease: "easeOut" }}><img loading="lazy" decoding="async" src={picture("storyTwo").url} alt={picture("storyTwo").alt}/><div><span>{content.stories.secondEyebrow}</span><h3>{content.stories.secondTitle}</h3><p>{content.stories.secondBody}</p><button className="portal-text-link" onClick={() => onNavigate("student-lookup")}>{content.explore.actionLabel}<ArrowUpRight size={17}/></button></div></motion.article>
        </SideReveal>
      </section>

      <section className="portal-explore-section">
        <SideReveal className="portal-section-heading" direction="left"><div><span className="portal-overline">{content.explore.eyebrow}</span><h2>{content.explore.title}</h2></div></SideReveal>
        <SideReveal className="portal-path-grid" direction="right">{explore.map((item, index) => <motion.article className="portal-path-card" key={item.label} whileHover={prefersReducedMotion ? undefined : { y: -5 }} transition={{ duration: 0.22, ease: "easeOut" }}>
          <img loading="lazy" decoding="async" src={item.image.url} alt={item.image.alt}/><div><span>0{index + 1} · {item.label}</span><h3>{item.title}</h3><p>{item.body}</p><button className="portal-text-link" onClick={() => onNavigate(item.route)}>{content.explore.actionLabel}<ArrowUpRight size={17}/></button></div>
        </motion.article>)}</SideReveal>
      </section>

      <section className="portal-planner-section">
        <SideReveal className="portal-planner-heading" direction="left"><span className="portal-overline">{content.planner.title}</span><h2>{content.planner.detail}</h2><button className="portal-text-link" onClick={() => onNavigate("dashboard")}>{content.planner.buttonLabel}<ArrowUpRight size={17}/></button></SideReveal>
        <SideReveal className="portal-planner-list" direction="right">{today.length ? today.slice(0, 4).map((entry: ClassEntry) => <article key={entry.id}><span>{entry.start}</span><div><strong>{entry.title}</strong><small>{entry.room} · {teachers.find((teacher) => teacher.id === entry.teacherId)?.name ?? ""}</small></div><Clock3 size={17}/></article>) : <div className="portal-planner-empty"><Megaphone size={23}/><p>{content.hero.noNextLabel}</p></div>}</SideReveal>
      </section>

      <section className="portal-photo-wall" aria-label={content.gallery.title}>
        <SideReveal className="portal-photo-wall-heading" direction="left"><span className="portal-overline">{content.gallery.eyebrow}</span><h2>{content.gallery.title}</h2></SideReveal>
        <SideReveal className="portal-photo-wall-grid" direction="right">{galleryImages.map((key, index) => { const image = picture(key); return <img loading="lazy" decoding="async" className={`portal-gallery-image gallery-${index + 1}`} src={image.url} alt={image.alt} key={`${key}-${index}`}/>; })}</SideReveal>
      </section>

      <section className="portal-news-section">
        <SideReveal className="portal-section-heading" direction="left"><div><span className="portal-overline">{content.news.eyebrow}</span><h2>{content.news.title}</h2></div><button className="portal-text-link" onClick={() => onNavigate("announcements")}>{content.news.allLabel}<ArrowUpRight size={17}/></button></SideReveal>
        <SideReveal className="portal-news-list" direction="right">{notices.length ? notices.map((notice) => {
          const created = new Date(notice.createdAt);
          return <article className="portal-news-item" key={notice.id}><span className="portal-news-index"><FileText size={20}/></span><div><span>{notice.category} · {Number.isNaN(created.getTime()) ? "" : bdDate(created)}</span><h3>{notice.title}</h3></div><ArrowUpRight size={19}/></article>;
        }) : <div className="portal-news-empty"><strong>{content.news.emptyTitle}</strong><p>{content.news.emptyBody}</p></div>}</SideReveal>
      </section>

      <section className="portal-cta-section">
        <img loading="lazy" decoding="async" src={picture("closing").url} alt={picture("closing").alt} data-gsap-reveal data-gsap-direction="left"/><div className="portal-cta-shade"/>
        <SideReveal className="portal-cta-copy" direction="right"><span>{content.cta.eyebrow}</span><h2>{content.cta.title}</h2><p>{content.cta.body}</p><div><button className="portal-button-primary" onClick={() => onNavigate("routine")}><CalendarDays size={17}/>{content.cta.routineLabel}</button><button className="portal-button-secondary" onClick={() => onNavigate("announcements")}><Bell size={17}/>{content.cta.announcementsLabel}</button></div></SideReveal>
      </section>

      {role !== "guest" && <footer className="portal-footer">
        <span>{content.footer.collegeName}</span><span>{content.footer.timezone}</span>
        <a href="https://kurigramgc.college.gov.bd/" target="_blank" rel="noopener noreferrer">{content.footer.officialLabel}<ExternalLink size={13}/></a>
      </footer>}
    </main>
  </div>;
}

function SideReveal({
  children,
  className,
  direction,
}: {
  children: ReactNode;
  className?: string;
  direction: "left" | "right";
}) {
  return <div
    className={className}
    data-gsap-reveal
    data-gsap-direction={direction}
  >{children}</div>;
}
