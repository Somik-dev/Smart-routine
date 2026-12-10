"use client";

import { ArrowUpRight, ExternalLink, GraduationCap, MapPin } from "lucide-react";
import type { PortalPage } from "./college-header";
import { useHomepageContent } from "./use-homepage-content";

export default function CollegeFooter({ onNavigate }: { onNavigate: (page: PortalPage) => void }) {
  const content = useHomepageContent();

  return <footer className="guest-site-footer">
    <div className="guest-footer-main">
      <div className="portal-width guest-footer-grid">
        <div className="guest-footer-brand">
          <button type="button" onClick={() => onNavigate("home")} aria-label={`${content.brand.collegeName} হোম`}>
            <span><GraduationCap size={24}/></span><strong>{content.footer.collegeName}</strong>
          </button>
          <p>{content.brand.subtitle}</p>
        </div>
        <nav className="guest-footer-links" aria-label="একাডেমিক সেবা">
          <h3>একাডেমিক সেবা</h3>
          <button type="button" onClick={() => onNavigate("routine")}>ক্লাস রুটিন <ArrowUpRight size={14}/></button>
          <button type="button" onClick={() => onNavigate("exam-routine")}>পরীক্ষার রুটিন <ArrowUpRight size={14}/></button>
          <button type="button" onClick={() => onNavigate("student-lookup")}>ফলাফল খুঁজুন <ArrowUpRight size={14}/></button>
        </nav>
        <nav className="guest-footer-links" aria-label="কলেজের তথ্য">
          <h3>কলেজের তথ্য</h3>
          <button type="button" onClick={() => onNavigate("announcements")}>নোটিশ ও ঘোষণা <ArrowUpRight size={14}/></button>
          <button type="button" onClick={() => onNavigate("student-lookup")}>শিক্ষার্থী তথ্য <ArrowUpRight size={14}/></button>
          <button type="button" onClick={() => onNavigate("student-login")}>লগইন <ArrowUpRight size={14}/></button>
        </nav>
        <div className="guest-footer-contact">
          <h3>যোগাযোগ</h3>
          <p><MapPin size={17}/> কুড়িগ্রাম সরকারি কলেজ, কুড়িগ্রাম</p>
          <a href="https://kurigramgc.college.gov.bd/" target="_blank" rel="noopener noreferrer">{content.footer.officialLabel}<ExternalLink size={14}/></a>
        </div>
      </div>
      <div className="portal-width guest-footer-bottom">
        <span>© {new Date().getFullYear()} · {content.footer.collegeName}</span>
        <span>{content.footer.timezone}</span>
      </div>
    </div>
  </footer>;
}
