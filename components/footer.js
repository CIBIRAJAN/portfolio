/**
 * @file footer.js
 * @description Global Footer Web Component
 * @module components/footer
 * 
 * COMMANDS:
 * - render(): Renders the launch (CTA) section and the main footer.
 * - initScrollToTop(): Sets up display and behavior for the "scroll to top" button.
 */

class GlobalFooter extends HTMLElement {
    constructor() {
        super();
        this.supabase = null;
    }

    async connectedCallback() {
        const fallbacks = this.getFallbackLinks();
        this.render(fallbacks);
        
        try {
            // Wait max 2 seconds for Supabase in background
            const dbLoaded = await Promise.race([
                this.waitForSupabase(),
                new Promise(resolve => setTimeout(() => resolve(false), 2000))
            ]);
            
            if (dbLoaded !== false && this.supabase) {
                const { data: links, error } = await this.supabase
                    .from('footer_links')
                    .select('*')
                    .order('created_at', { ascending: true });

                if (!error && links && links.length > 0) {
                    const navLinks = links.filter(l => l.type === 'nav');
                    const finalLinks = [...links];
                    
                    if (navLinks.length === 0) {
                        finalLinks.unshift(
                            { title: 'HOME', url: 'index.html#hero', type: 'nav' },
                            { title: 'PROJECTS', url: 'index.html#projects', type: 'nav' },
                            { title: 'JOURNEY', url: 'index.html#workethic', type: 'nav' },
                            { title: 'IDENTITY', url: 'pages/about-us.html', type: 'nav' }
                        );
                    }
                    
                    // Check if social links actually changed before re-rendering
                    const currentSocial = fallbacks.filter(l => l.type === 'social');
                    const newSocial = finalLinks.filter(l => l.type === 'social');
                    
                    const changed = currentSocial.length !== newSocial.length || 
                        newSocial.some((link, i) => link.url !== currentSocial[i].url || 
                                                 link.title !== currentSocial[i].title || 
                                                 link.icon !== currentSocial[i].icon);
                    
                    if (changed) {
                        this.render(finalLinks);
                    }
                }
            }
        } catch (error) {
            console.warn('Footer background load failed:', error);
        }
    }

    getFallbackLinks() {
        return [
            { title: 'HOME', url: 'index.html#hero', type: 'nav' },
            { title: 'PROJECTS', url: 'index.html#projects', type: 'nav' },
            { title: 'JOURNEY', url: 'index.html#workethic', type: 'nav' },
            { title: 'IDENTITY', url: 'pages/about-us.html', type: 'nav' },
            { title: 'GitHub', url: 'https://github.com/CIBIRAJAN', icon: '🐙', type: 'social' },
            { title: 'LinkedIn', url: 'https://linkedin.com/in/cibirajan-visvanathan-14b35224a/', icon: 'in', type: 'social' },
            { title: 'Twitter', url: 'https://twitter.com/_cibirajan', icon: '𝕏', type: 'social' },
            { title: 'Email', url: 'mailto:vcibirajan@gmail.com', icon: '📧', type: 'social' }
        ];
    }

    async waitForSupabase() {
        return new Promise((resolve) => {
            const check = () => {
                if (window.supabase) {
                    this.supabase = window.supabase.createClient(
                        'https://kfcqfaqkxbsvjatzjxfd.supabase.co',
                        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtmY3FmYXFreGJzdmphdHpqeGZkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM3NDg4ODksImV4cCI6MjA4OTMyNDg4OX0.ReAzLZ_uxSeXoNIIA0oTSnjdvNjP48HxpMA_X6BpXbs'
                    );
                    resolve(true);
                } else {
                    setTimeout(check, 50);
                }
            };
            check();
        });
    }

    renderLoading() {
        const pathPrefix = this.getPathPrefix();
        this.innerHTML = `
            <footer class="footer-modern">
                <div class="footer-container">
                    <p style="text-align: center; opacity: 0.5;">Loading footer...</p>
                </div>
            </footer>
        `;
    }

    render(links) {
        const pathPrefix = this.getPathPrefix();
        const navLinks = links.filter(l => l.type === 'nav');
        const socialLinks = links.filter(l => l.type === 'social');

        const navHtml = navLinks.map(link => `
            <a href="${link.url.startsWith('http') ? link.url : pathPrefix + link.url}">${link.title}</a>
        `).join('');

        const socialHtml = socialLinks.map(link => {
            const svgIcons = {
                GitHub: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.81 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z"/></svg>',
                LinkedIn: '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.5c0-1.31-.02-3-1.83-3-1.83 0-2.11 1.43-2.11 2.9V21H9z"/></svg>',
                Twitter: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z"/></svg>',
                Email: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>'
            };
            const iconHtml = svgIcons[link.title]
                || (link.icon && link.icon.length > 2
                    ? `<img src="${link.icon.startsWith('http') ? link.icon : pathPrefix + link.icon}" alt="${link.title}" style="width: 20px; height: 20px;">`
                    : (link.icon || ''));
            
            return `
                <a href="${link.url}" class="social-circle" title="${link.title}" target="_blank">
                    ${iconHtml}
                </a>
            `;
        }).join('');

        this.innerHTML = `
    <div class="footer-wrap-container">
        <!-- ========== LAUNCH SECTION (CTA) ========== -->
        <section class="section section-launch" id="contact">
            <div class="launch-card-container">
                <div class="launch-content">
                    <span class="section-label" style="margin-bottom: 20px;">Say hello</span>
                    <h2 class="launch-title">Got data that needs answers?</h2>
                    <p class="launch-subtitle">Tell me what you're working on. Book a 30-minute call, or just email me at <a href="mailto:vcibirajan@gmail.com">vcibirajan@gmail.com</a>.</p>
                    <a href="https://cal.com/cibirajan-v/30min" target="_blank" class="btn-book">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                        Book a Call
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                    </a>
                </div>
                <div class="launch-visual">
                    <div class="launch-collage" aria-label="Screens from my projects">
                        <figure class="lc-shot lc-back"><img src="${pathPrefix}assets/images/projects/previews/kordexa/1.jpg" alt="Kordexa website" loading="lazy"></figure>
                        <figure class="lc-shot lc-front"><img src="${pathPrefix}assets/images/projects/previews/agentgo/3.jpg" alt="AgentGo AI call screen" loading="lazy"></figure>
                        <figure class="lc-phone"><img src="${pathPrefix}assets/images/projects/previews/market-analyser/1.jpg" alt="Market Analyser app" loading="lazy"></figure>
                        <span class="lc-note">real screens, not mockups</span>
                    </div>
                </div>
            </div>
        </section>

        <!-- ========== GLOBAL FOOTER ========== -->
        <footer class="footer-modern-light">
            <div class="footer-container">
                <!-- Left: Brand -->
                <div class="footer-brand-col">
                    <div class="footer-brand-large">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--accent-lime)" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
                        <span>Cibirajan</span>
                    </div>
                    <p class="footer-tagline">I turn raw data into things people use: models, dashboards, apps and the occasional voice agent.</p>
                </div>

                <!-- Center: Nav Grid -->
                <div class="footer-nav-grid">
                    <a href="${pathPrefix}index.html#hero" class="nav-grid-item">
                        <div class="nav-icon nav-num">01</div>
                        <div class="nav-text">
                            <span class="nav-title">Home</span>
                            <span class="nav-sub">Back to the top</span>
                        </div>
                    </a>
                    <a href="${pathPrefix}index.html#projects" class="nav-grid-item">
                        <div class="nav-icon nav-num">02</div>
                        <div class="nav-text">
                            <span class="nav-title">Projects</span>
                            <span class="nav-sub">Things I've built</span>
                        </div>
                    </a>
                    <a href="${pathPrefix}pages/blog.html" class="nav-grid-item">
                        <div class="nav-icon nav-num">03</div>
                        <div class="nav-text">
                            <span class="nav-title">Blog</span>
                            <span class="nav-sub">Notes from my projects</span>
                        </div>
                    </a>
                    <a href="${pathPrefix}pages/about-us.html" class="nav-grid-item">
                        <div class="nav-icon nav-num">04</div>
                        <div class="nav-text">
                            <span class="nav-title">About</span>
                            <span class="nav-sub">A bit about me</span>
                        </div>
                    </a>
                </div>

                <!-- Right: Socials -->
                <div class="footer-social-col">
                    <div class="footer-social-circles">
                        ${socialHtml}
                    </div>
                </div>
            </div>
            
            <div class="footer-bottom-line">
                <div class="footer-copyright-meta">
                    © 2026 Cibirajan. All rights reserved.
                </div>
            </div>
        </footer>
    </div>
    
    <!-- Scroll To Top Button -->
    <button class="scroll-top-btn" id="scrollTopBtn" aria-label="Scroll to top">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="18 15 12 9 6 15"></polyline>
            <polyline points="18 9 12 3 6 9"></polyline>
        </svg>
    </button>
        `;

        this.initButtons();
    }

    initButtons() {
        const scrollTopBtn = this.querySelector('#scrollTopBtn');
        if (scrollTopBtn) {
            window.addEventListener('scroll', () => {
                if (window.scrollY > 300) {
                    scrollTopBtn.classList.add('visible');
                } else {
                    scrollTopBtn.classList.remove('visible');
                }
            });

            scrollTopBtn.addEventListener('click', () => {
                window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                });
            });
        }
    }

    getPathPrefix() {
        const path = window.location.pathname;
        if (path.toLowerCase().includes('/projects/') || path.toLowerCase().includes('/pages/')) {
            return '../';
        }
        return '';
    }
}

customElements.define('global-footer', GlobalFooter);
