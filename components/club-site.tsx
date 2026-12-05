'use client'

import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Menu, Share2, X } from 'lucide-react'

const introImage = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/02-introduction-ykeYVRAkDV2mDsBy8krtKDyMiGydXm.png'
const trainingImage = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/03-training-OwlegevnZspzMHZBd5Zn2e1Vfy9rzY.png'
const facilitiesImage = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/04-facilities-gEYpiEK8FjR6NzXXngEHtp5tGR5cGM.png'
const teamImage = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/07-team-footer-1CSV5NUGDeg1AYSFXlqrkgyz07luRV.png'

function Brand({ light = false }: { light?: boolean }) {
  return <a href="#top" className={`brand ${light ? 'brand-light' : ''}`} aria-label="LittleNinjaRox home"><span className="brand-mark">◉</span><span>LittleNinjaRox</span></a>
}
function ArrowButton({ href, children, light = false }: { href: string; children: React.ReactNode; light?: boolean }) {
  return <a className={`pill-button ${light ? 'pill-light' : ''}`} href={href}>{children}<span><ArrowUpRight size={17} /></span></a>
}
function CircleControls({ previous, next }: { previous: () => void; next: () => void }) {
  return <div className="controls"><button className="circle outline" onClick={previous} aria-label="Previous slide"><ArrowLeft /></button><button className="circle dark" onClick={next} aria-label="Next slide"><ArrowRight /></button></div>
}
function PhotoCrop({ image, className = '', label }: { image: string; className?: string; label: string }) {
  return <div role="img" aria-label={label} className={`photo-crop ${className}`} style={{ backgroundImage: `url("${image}")` }} />
}
function Header() {
  const [open, setOpen] = useState(false)
  return <header className="site-header"><Brand light /><nav className={`navigation ${open ? 'is-open' : ''}`} aria-label="Main navigation"><a onClick={() => setOpen(false)} href="#about">About us</a><a onClick={() => setOpen(false)} href="#facilities">Facilities</a><a onClick={() => setOpen(false)} href="#experience">Experience</a><a onClick={() => setOpen(false)} href="#membership">Membership</a></nav><div className="header-actions"><a className="nav-outline" href="#team">Our team <ArrowUpRight size={15}/></a><a className="nav-dark" href="mailto:hello@littleninjarox.com">Get in touch <ArrowUpRight size={15}/></a></div><button className="mobile-menu" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>{open ? <X/> : <Menu/>}</button></header>
}
function Hero() {
  return <section className="hero reveal" id="top"><Header/><div className="hero-content"><h1>Refresh, Relax, and Rediscover{' '}<br/>Life’s Simple Pleasures</h1><p>Rediscover the beauty in life’s simplest pleasures, and let every moment here<br className="desktop-only"/> remind you of the joy of true relaxation.</p><ArrowButton href="#training" light>Join our course</ArrowButton></div><a href="#membership" className="hero-note">Find your<br/><strong>place to play</strong><span>Explore membership <ArrowUpRight size={15}/></span></a></section>
}
function Introduction() {
  return <section id="about" className="intro section-pad reveal"><div className="intro-photo"><PhotoCrop image={introImage} className="intro-athlete" label="Tennis player holding a racket"/><span className="tag tag-white intro-tag">Outdoor area</span><div className="intro-caption">Versatile space for a wide<br/> range of activities <a href="#facilities" aria-label="Explore facilities" className="circle dark"><ArrowUpRight/></a></div></div><div className="intro-copy"><span className="tag">Sports center</span><h2>Welcome to LittleNinjaRox, where we inspire athletes and fitness enthusiasts to reach new heights.</h2><ArrowButton href="mailto:hello@littleninjarox.com">Get in touch</ArrowButton></div><div className="intro-side"><div className="intro-side-photo"><PhotoCrop image={introImage} className="intro-balls" label="Tennis balls above a net"/><span className="tag tag-white intro-tag">Indoor</span><span className="side-label">Tennis court</span></div><p>Explore the ideal space to play, train, and reach new heights. Where passion meets.</p></div></section>
}
const slides = [
  { tag: 'Training', title: 'We provide premium courts for both individual and group training', description: 'Our advanced sports facilities boast diverse courts and fields for every athlete.' },
  { tag: 'Competition', title: 'Find your next challenge on courts made for every level', description: 'Meet your match and bring your best game to our vibrant sporting community.' },
  { tag: 'Friendly match', title: 'Good games are even better when shared with friends', description: 'Make time to play, connect, and enjoy every moment on court.' },
]
function Training() {
  const [slide, setSlide] = useState(0)
  const [copied, setCopied] = useState(false)
  function share() { if (navigator.share) { navigator.share({ title: 'LittleNinjaRox', url: window.location.href }).catch(() => {}) } else if (navigator.clipboard) { navigator.clipboard.writeText(window.location.href).then(() => setCopied(true)).catch(() => setCopied(false)) } }
  return <section id="training" className="training section-pad reveal"><div className="training-top"><span className="round-logo">◉</span></div><div className="training-layout"><div className="training-left"><div className="tags">{['Competition', 'Training', 'Friendly match'].map((item) => <button key={item} className={`tag ${slides[slide].tag === item ? 'selected' : ''}`} onClick={() => setSlide(slides.findIndex((s) => s.tag === item))}>{item}</button>)}</div><h2>Discover Excellence<br/> in Courts, Fields,<br/> and Beyond</h2><div className="refer-card"><strong>Refer a friend</strong><div><button onClick={share}><Share2 size={15}/>{copied ? 'Link copied' : 'Share link'}</button><span className="avatar-stack"><i>J</i><i>M</i><i>A</i><i>K</i></span></div></div></div><div><div className="training-card"><div className="training-image"><PhotoCrop image={trainingImage} className="training-photo" label="Athlete relaxing on a tennis court"/></div><div className="training-copy"><h3>{slides[slide].title}</h3><p>{slides[slide].description}</p><ArrowButton href="mailto:hello@littleninjarox.com?subject=Book%20a%20court">Book a Court</ArrowButton><span className="slide-count">{slide + 1} <em>/</em> {slides.length}</span></div></div><CircleControls previous={() => setSlide((slide + slides.length - 1) % slides.length)} next={() => setSlide((slide + 1) % slides.length)}/></div></div></section>
}
const facilities = [
  { label: 'Athletes zone', title: 'State-of-the-Art Courts and Fields for All Athletes', className: 'facility-one' },
  { label: 'Training Ground', title: 'Top-Tier Sports Facilities for Training', className: 'facility-two' },
  { label: 'Versatile Sports', title: 'Space to Move, Train and Play Your Way', className: 'facility-three' },
  { label: 'Tennis court', title: 'Courts Made for Your Best Game', className: 'facility-four' },
  { label: 'Community', title: 'Make Every Match a Memorable One', className: 'facility-one' },
]
function Facilities() {
  const rail = useRef<HTMLDivElement>(null)
  const scroll = (direction: number) => rail.current?.scrollBy({ left: direction * (rail.current.clientWidth / 2), behavior: 'smooth' })
  return <section id="facilities" className="facilities reveal"><div className="facilities-heading"><span className="tag">Facilities</span><h2>Explore Our Facilities</h2></div><div className="facility-rail" ref={rail}>{facilities.map((item, i) => <article className="facility-card" key={`${item.label}-${i}`}><PhotoCrop image={facilitiesImage} className={item.className} label={item.label}/><span className="tag tag-white facility-tag">{item.label}</span><div className="facility-info"><span className="tag tag-white">Play ground</span><a href="mailto:hello@littleninjarox.com?subject=Facilities" className="circle dark" aria-label={`Ask about ${item.label}`}><ArrowUpRight size={18}/></a><h3>{item.title}</h3></div></article>)}</div><div className="facilities-bottom"><p>Reserve a court for individual practice, team sessions, or<br className="desktop-only"/> personalized coaching to elevate your performance.</p><CircleControls previous={() => scroll(-1)} next={() => scroll(1)}/></div></section>
}
function Experience() {
 return <section id="experience" className="experience section-pad reveal"><h2>We aim to empower athletes<br className="desktop-only"/> by instilling confidence</h2><div className="experience-grid"><div className="experience-main"><img src="/tennis-detail.png" alt="Tennis ball balanced on a racket"/><div className="experience-overlay"><span className="tag tag-white">Our approach</span><h3>Experience</h3><p>Our coaching staff has over 12<br/> years of experience</p></div><a className="circle light-circle" href="#team" aria-label="Meet the coaches"><ArrowUpRight/></a></div><div className="experience-small"><div className="stat-card"><span className="stat-ring">12<span>years</span></span><h3>Comprehensive<br/> Solutions</h3></div><div className="detail-card"><PhotoCrop image={facilitiesImage} className="facility-four" label="Tennis court"/><span>Attention<br/> to Details</span></div><p className="experience-message">Providing <mark>specialized</mark> training to help athletes reach peak <mark>performance</mark> and transform their potential</p></div></div></section>
}
function Membership() {
 return <section id="membership" className="membership section-pad reveal"><h2>Find the Perfect Plan for Your<br className="desktop-only"/> Athletic Journey</h2><div className="plans"><article className="plan plan-terracotta"><span className="plan-badge">Popular</span><span className="plan-recommend">Recommended by<br/> our coaches</span><div className="plan-center"><span className="tag tag-white">1 Year Expiry</span><h3>6 Season<br/> Package</h3><p>Individualized Training</p><div className="price"><strong>$49</strong><span>/6 month only</span></div></div><a className="circle light-circle" href="mailto:hello@littleninjarox.com?subject=6%20Season%20Package" aria-label="Enquire about six season package"><ArrowUpRight/></a></article><article className="plan plan-photo"><span className="plan-badge">Best Seller</span><span className="plan-recommend">Recommended by<br/> our coaches</span><div className="plan-center"><span className="tag tag-white">1 Year Expiry</span><h3>12 Season<br/> Package</h3><p>Individualized Training</p><div className="price"><strong>$99</strong><span>/12 month only</span></div></div><a className="circle light-circle" href="mailto:hello@littleninjarox.com?subject=12%20Season%20Package" aria-label="Enquire about twelve season package"><ArrowUpRight/></a></article></div></section>
}
const coaches = [ {name:'Alex Josh', role:'Tennis Coach', pos:'coach-one'}, {name:'Jenny Wilson', role:'Badminton Coach', pos:'coach-two'}, {name:'Robert Fox', role:'Golf Coach', pos:'coach-three'}, {name:'Jacob Jones', role:'Tennis Coach', pos:'coach-four'} ]
function Team() {
 const rail = useRef<HTMLDivElement>(null)
 return <section id="team" className="team reveal"><div className="team-heading"><h2>Meet the dedicated team</h2><p>Our top-tier sports facilities feature a range of courts and fields</p></div><div className="team-rail" ref={rail}>{coaches.slice(0,2).map(c => <Coach key={c.name} {...c}/>)}<div className="community-card"><p>Join our community<br/> of athletes.</p><a href="mailto:hello@littleninjarox.com?subject=Join%20LittleNinjaRox">Join Now <ArrowUpRight size={18}/></a></div>{coaches.slice(2).map(c => <Coach key={c.name} {...c}/>)}</div><div className="team-controls"><CircleControls previous={() => rail.current?.scrollBy({left:-300,behavior:'smooth'})} next={() => rail.current?.scrollBy({left:300,behavior:'smooth'})}/></div></section>
}
function Coach({name, role, pos}:{name:string;role:string;pos:string}) { return <article className="coach-card"><PhotoCrop image={teamImage} className={pos} label={`${name}, ${role}`}/><div><h3>{name}</h3><p>{role}</p></div></article> }
function Footer() {
 return <footer className="footer" id="contact"><div className="footer-main"><div className="footer-brand"><Brand/><h2><mark>Your Play,</mark> Your Way-<br/> Modern <mark>Sports Facilities</mark><br/> for Every Passion</h2></div><div><h3>Facilities</h3><a href="#facilities">Tennis Courts</a><a href="#facilities">Basketball Courts</a><a href="#facilities">Football Field</a><a href="#facilities">Swimming Pool</a><a href="#facilities">Gym &amp; Fitness Center</a><a href="#facilities">Multi-purpose Hall</a></div><div><h3>About</h3><a href="#about">Our Mission</a><a href="#experience">Vision</a><a href="#team">Community</a></div><div><h3>Social</h3><a className="social" href="https://instagram.com">Instagram</a><a className="social" href="https://facebook.com">Facebook</a><a className="social" href="https://linkedin.com">Linkedin</a><a className="social" href="https://youtube.com">Youtube</a></div><div className="footer-join"><h3>Join us</h3><p>Ready to find your place to play?</p><a className="footer-cta" href="mailto:hello@littleninjarox.com?subject=Join%20LittleNinjaRox">START MOVING <span><ArrowRight size={19}/></span></a></div></div><div className="footer-bottom"><span>Privacy Policy &nbsp; Terms</span><span>All rights reserved © 2026</span></div></footer>
}
export function ClubSite() { return <main className="site-shell"><Hero/><Introduction/><Training/><Facilities/><Experience/><Membership/><Team/><Footer/></main> }
