/**
 * @file customers.js
 * @description "Who I build for" section: the real users of each project
 * @module sections/customers
 * 
 * COMMANDS:
 * - render(): Renders the audience cards marquee.
 * - initSwipe(): Enables card-swiping interaction for touch devices.
 */

class CustomerReviews extends HTMLElement {
    connectedCallback() {
        try { localStorage.removeItem('portfolio_reviews'); } catch (e) {}
        this.render(this.getAudiences());
    }

    // Who each project is built for. No invented names or quotes: each card
    // describes the real users of a project and what it does for them.
    getAudiences() {
        return [
            {
                audience: 'Insurance agents',
                text: 'Every month an agent rings dozens of clients about the same dues. AgentGo reads the due-list PDF and makes those reminder calls in Tamil or English, so the agent only follows up where a person is needed.',
                project: 'AgentGo', initials: 'AG', stack: 'Voice AI · Flutter',
                id: 'c3bac5f9-b445-44b2-ba85-f2afbb101e39', bg_class: 'bg-lime', tilt_class: 'tilt-left'
            },
            {
                audience: 'People who watch the markets',
                text: 'I built this one for myself first: a single screen that checks 40-odd stocks and coins with RSI, MACD and volume, and tells me which three are worth opening a chart for.',
                project: 'Market Analyser', initials: 'MA', stack: 'pandas · FastAPI',
                id: 'market-analyser', bg_class: 'bg-dark', tilt_class: 'tilt-right'
            },
            {
                audience: 'Small farmers',
                text: 'Enter your location, soil and land size and get a weather outlook, the crops that suit the field and a rough cost-and-profit estimate, with a chatbot for the follow-up questions.',
                project: 'AI Agriculture', initials: 'AI', stack: 'ML · Forecasting',
                id: 'a83c2fb4-7251-496a-8361-e15345953677', bg_class: 'bg-cream', tilt_class: 'tilt-left'
            },
            {
                audience: 'Self-taught developers',
                text: 'Learning alone, the hard part is knowing what to do today. Kordexa sits inside your coding agent and hands you one topic, one thing to build and a few sourced links every morning.',
                project: 'Kordexa', initials: 'KX', stack: 'Node.js · AI agents',
                id: 'kordexa', bg_class: 'bg-lime', tilt_class: 'tilt-right'
            },
            {
                audience: 'Commission-based crypto teams',
                text: 'They were running accounts, coin prices, salaries and expenses across spreadsheets. EarnTrack keeps it all in one place and works out the profit on its own.',
                project: 'EarnTrack', initials: 'ET', stack: 'Next.js · Supabase',
                id: '996db255-8b74-42cb-b76d-73a4e36cd701', bg_class: 'bg-dark', tilt_class: 'tilt-left'
            },
            {
                audience: 'Doctors screening for heart risk',
                text: 'My final-year project: 13 routine clinical values in, an early-risk flag out, and the decision path shown so a doctor can see exactly why.',
                project: 'Cardio Forecasting', initials: 'CF', stack: 'Python · Decision Tree',
                id: '846cd90b-c500-4e9a-8405-7cf56de13ea1', bg_class: 'bg-cream', tilt_class: 'tilt-right'
            },
            {
                audience: 'Riders without the app',
                text: 'Book a vehicle from any phone browser, nothing to install: see what is nearby, confirm with an OTP, and both rider and owner get the booking.',
                project: 'Transport Booking', initials: 'TB', stack: 'PHP · MySQL',
                id: 'dda4236c-73cb-430f-831a-41b840d7aed6', bg_class: 'bg-lime', tilt_class: 'tilt-left'
            }
        ];
    }

    render(items) {
        const pathPrefix = this.getPathPrefix();
        const getGlassProps = (bgClass) => {
            if (bgClass === 'bg-lime') {
                return 'background-opacity="0.55" brightness="92" saturation="1.5"';
            } else if (bgClass === 'bg-dark') {
                return 'background-opacity="0.85" brightness="25" saturation="1.1"';
            }
            return 'background-opacity="0.45" brightness="85" saturation="1.3"';
        };

        const cards = items.map(item => `
            <glass-surface class="customer-card audience-card ${item.bg_class} ${item.tilt_class}" border-radius="32" width="450" height="auto" ${getGlassProps(item.bg_class)}>
                <a class="audience-inner" href="${pathPrefix}projects/project-detail.html?id=${item.id}">
                    <div class="audience-for">Built for</div>
                    <div class="audience-name">${item.audience}</div>
                    <p class="review-text audience-text">${item.text}</p>
                    <div class="customer-meta">
                        <span class="audience-mark">${item.initials}</span>
                        <div>
                            <div class="customer-name">${item.project}</div>
                            <div class="customer-role">${item.stack}</div>
                        </div>
                        <span class="audience-arrow" aria-hidden="true">→</span>
                    </div>
                </a>
            </glass-surface>
        `).join('');

        this.innerHTML = `
            <section class="section section-customers" id="customers">
                <div class="section-header text-center">
                    <span class="section-label">Who I build for</span>
                    <h2 class="section-title">Built for <em>real</em> people</h2>
                    <p class="section-subtitle">No testimonials here yet. Just the people each project is meant to help, and what it actually does for them.</p>
                </div>

                <div class="marquee-ticker">
                    <div class="ticker-track">
                        ${cards}
                        ${cards} <!-- Duplicate for marquee -->
                    </div>
                </div>
            </section>
        `;
        this.initSwipe();
    }

    initSwipe() {
        const track = this.querySelector('.ticker-track');
        if (track && window.innerWidth < 768) {
            let startX = 0;
            let currentX = 0;
            let isSwiping = false;

            track.addEventListener('touchstart', (e) => {
                const topCard = track.lastElementChild; 
                if (!topCard) return;
                startX = e.touches[0].clientX;
                isSwiping = true;
                topCard.style.transition = 'none';
            }, { passive: true });

            track.addEventListener('touchmove', (e) => {
                if (!isSwiping) return;
                const topCard = track.lastElementChild;
                currentX = e.touches[0].clientX - startX;
                const rotate = currentX / 10;
                topCard.style.transform = `translateX(${currentX}px) rotate(${rotate}deg)`;
            }, { passive: true });

            track.addEventListener('touchend', () => {
                if (!isSwiping) return;
                isSwiping = false;
                const topCard = track.lastElementChild;
                if (!topCard) return;

                topCard.style.transition = 'transform 0.5s cubic-bezier(0.17, 0.67, 0.83, 0.67), opacity 0.3s ease';

                if (Math.abs(currentX) > 100) {
                    const direction = currentX > 0 ? 'swipe-right' : 'swipe-left';
                    topCard.classList.add(direction);
                    setTimeout(() => {
                        topCard.classList.remove(direction);
                        topCard.style.transform = '';
                        topCard.style.opacity = '1';
                        track.prepend(topCard);
                    }, 500);
                } else {
                    topCard.style.transform = '';
                }
                currentX = 0;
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
customElements.define('customer-reviews', CustomerReviews);
