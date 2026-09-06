if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
// public/js/main.js
import { t, changeLang } from './locale.js';
import {
  renderSidebar,
  renderProductList,
  showProduct,
  renderOrderForm,
  renderAbout,
  renderDelivery,
} from './views.min.js';

function scrollToTop() {
  window.scrollTo(0, 0);
}
window.scrollToTop = scrollToTop;

// Делает функции доступными в HTML
window.renderProductList = renderProductList;
window.showProduct = showProduct;
window.renderOrderForm = renderOrderForm;
window.renderAbout = renderAbout;
window.renderDelivery = renderDelivery;
window.setLanguage = (lang) => {
  changeLang(lang);
  renderSidebar();
  const state = window.currentView;
  if (!state) {
    renderProductList(null, false);
    scrollToTop();
    return;
  }
  switch (state.name) {
    case 'list':
      renderProductList(state.category, false);
      break;
    case 'product':
      showProduct(state.id);
      break;
    case 'order':
      renderOrderForm(state.id, state.size, state.color, state.preorder);
      break;
    case 'about':
      renderAbout();
      break;
    default:
      renderProductList(null, false);
  }
  scrollToTop();
};

function setupBurger() {
  const burger = document.getElementById('burger');
  const sidebar = document.getElementById('sidebar');
  if (!burger || !sidebar) return;
  burger.addEventListener('click', (e) => {
    e.stopPropagation();
    sidebar.classList.toggle('show');
  });
  document.addEventListener('click', (e) => {
    if (!sidebar.contains(e.target) && !burger.contains(e.target)) {
      sidebar.classList.remove('show');
    }
  });
  sidebar
    .querySelectorAll('a')
    .forEach((link) =>
      link.addEventListener('click', () => sidebar.classList.remove('show')),
    );
}

function init() {
  renderSidebar();
  setupBurger();

  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);

  // Auth is required before the admin panel renders, but it must not delay the
  // public storefront or the first product image request.
  if (path === '/admin') {
    Promise.all([import('./firebase.js'), import('./admin.js')]).then(
      ([{ auth, onAuthStateChanged }]) => {
        onAuthStateChanged(auth, (user) => {
          window.currentUser = user;
          renderSidebar();
          const prodId = params.get('id');
          if (user) window.renderAdminForm(prodId);
          else window.renderLogin();
        });
      },
    );
  } else {
    renderRoute(path);

    const loadAuth = () => {
      import('./firebase.js').then(({ auth, onAuthStateChanged }) => {
        onAuthStateChanged(auth, (user) => {
          window.currentUser = user;
          renderSidebar();
        });
      });
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(loadAuth);
    else window.addEventListener('load', loadAuth, { once: true });
  }

  function renderRoute(routePath) {
    // Просмотр товара
    if (routePath.startsWith('/product/')) {
      showProduct(routePath.split('/product/')[1]);
      return;
    }

    // Оформление заказа
    if (routePath.startsWith('/order/')) {
      const state = window.history.state || {};
      renderOrderForm(
        routePath.split('/order/')[1],
        state.size,
        state.color,
        state.preorder,
      );
      return;
    }

    // О нас
    if (routePath === '/about') {
      renderAbout();
      return;
    }
    // Доставка
    if (routePath === '/delivery') {
      renderDelivery();
      return;
    }

    // Главная
    renderProductList(null, false);
  }

  window.addEventListener('popstate', (e) => {
    renderSidebar();
    const state = e.state;
    if (!state) return renderProductList(null, false);
    switch (state.name) {
      case 'list':
        renderProductList(state.category, false);
        break;
      case 'product':
        showProduct(state.id);
        break;
      case 'order':
        renderOrderForm(state.id, state.size, state.color, state.preorder);
        break;
      case 'about':
        renderAbout();
        break;
      case 'delivery':
        window.renderDelivery();
        break;
      default:
        renderProductList(null, false);
    }
  });
}

init();
