/**
 * @file project-dynamic.js
 * @description Keeps static project case study pages in sync with data/projects.json
 * (hero image, title, tech pills). No database is used.
 */

(async function() {
    try {
        let currentLink = window.location.pathname;
        if (currentLink.startsWith('/')) currentLink = currentLink.substring(1);
        const fileName = currentLink.split('/').pop().replace(/\.html$/, '');
        if (!fileName || fileName === 'project-detail') return;

        const res = await fetch('../data/projects.json', { cache: 'no-cache' });
        const projects = await res.json();
        const project = projects.find(p => p.link && p.link.replace(/\.html$/, '').endsWith(fileName));
        if (project) updatePage(project);
    } catch (err) {
        console.warn('Dynamic project loader failed:', err);
    }

    function updatePage(project) {
        const heroImg = document.querySelector('.project-showcase-img');
        if (heroImg && project.image) {
            heroImg.src = project.image.startsWith('http') ? project.image : '../' + project.image;
        }

        const titleEl = document.querySelector('.project-display-title');
        if (titleEl && project.title) {
            titleEl.innerText = project.title;
        }

        const techContainer = document.querySelector('.project-tech-pills');
        if (techContainer && Array.isArray(project.tech)) {
            techContainer.innerHTML = project.tech.map(t => `<span class="tech-pill-modern">${t}</span>`).join('');
        }
    }
})();
