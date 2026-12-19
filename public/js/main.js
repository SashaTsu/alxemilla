// public/js/main.js
import { changeLang } from './locale.js';
import { renderSidebar, renderRoute, navigate, updateNavCurrent } from './views.min.js';

if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

// Set on /admin after an admin signs in. Only then do public pages load the
// Firebase SDK (to show the "add product" link); ordinary visitors never do.
const ADMIN_FLAG = 'alxemilla:admin';
function hasAdminFlag() {
  try {
    return localStorage.getItem(ADMIN_FLAG) === '1';
  } catch {
    return false;
  }
}
function setAdminFlag(on) {
  try {
    if (on) localStorage.setItem(ADMIN_FLAG, '1');
    else localStorage.removeItem(ADMIN_FLAG);
  } catch {
    // ignore (private mode)
  }
}

const isAdminPage = () => location.pathname === '/admin';

window.navigate = navigate;

function setLanguage(lang) {
  changeLang(lang);
  renderSidebar();
  if (isAdminPage()) return;
  renderRoute(location.pathname, history.state || {});
}

function closeMenu() {
  document.getElementById('sidebar')?.classList.remove('show');
  document.getElementById('burger')?.setAttribute('aria-expanded', 'false');
}

function setupBurger() {
  const burger = document.getElementById('burger');
  const sidebar = document.getElementById('sidebar');
  if (!burger || !sidebar) return;
  burger.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = sidebar.classList.toggle('show');
    burger.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (e) => {
    if (!sidebar.contains(e.target) && !burger.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('show')) {
      closeMenu();
      burger.focus();
    }
  });
}

// One delegated handler for in-app links, buttons that navigate and the
// language switcher (no inline onclick, so the CSP can forbid inline scripts).
function setupDelegatedClicks() {
  document.addEventListener('click', (e) => {
    const langButton = e.target.closest('[data-lang]');
    if (langButton) {
      setLanguage(langButton.dataset.lang);
      return;
    }

    const navButton = e.target.closest('button[data-nav-to]');
    if (navButton) {
      closeMenu();
      navigate(navButton.dataset.navTo);
      return;
    }

    const link = e.target.closest('a[data-nav]');
    if (!link || e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    closeMenu();
    navigate(link.getAttribute('href'));
  });
}

function loadAuth(onUser) {
  import('./firebase.js').then(({ auth, onAuthStateChanged }) => {
    onAuthStateChanged(auth, onUser);
  });
}

function init() {
  renderSidebar();
  setupBurger();
  setupDelegatedClicks();

  if (isAdminPage()) {
    const params = new URLSearchParams(location.search);
    Promise.all([import('./firebase.js'), import('./admin.js')]).then(
      ([{ auth, onAuthStateChanged }]) => {
        onAuthStateChanged(auth, async (user) => {
          let isAdmin = false;
          if (user) {
            const token = await user.getIdTokenResult();
            isAdmin = token.claims.admin === true;
          }
          setAdminFlag(isAdmin);
          window.currentUser = user;
          renderSidebar();
          if (user) window.renderAdminForm(params.get('id'));
          else window.renderLogin();
        });
      },
    );
  } else {
    renderRoute(location.pathname, history.state || {});

    if (hasAdminFlag()) {
      const start = () =>
        loadAuth((user) => {
          if (!user) setAdminFlag(false);
          window.currentUser = user;
          renderSidebar();
        });
      if ('requestIdleCallback' in window) window.requestIdleCallback(start);
      else window.addEventListener('load', start, { once: true });
    }
  }

  window.addEventListener('popstate', (e) => {
    if (isAdminPage()) return location.reload();
    renderRoute(location.pathname, e.state || {});
    updateNavCurrent();
    window.scrollTo(0, 0);
  });
}

init();
