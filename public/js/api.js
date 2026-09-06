// public/js/api.js
const LOCAL_API = 'http://localhost:5001/knitting-shop-7526c/europe-west1';
export const API = window.location.hostname === 'localhost' ? LOCAL_API : '';

let productsRequest;
const productRequests = new Map();

async function fetchAllProducts() {
  if (!productsRequest) {
    productsRequest = fetch(`${API}/getProducts`)
      .then((res) => {
        if (!res.ok) throw new Error(res.statusText);
        return res.json();
      })
      .catch((error) => {
        productsRequest = undefined;
        throw error;
      });
  }
  return productsRequest;
}

export async function fetchProducts(category = null) {
  const all = await fetchAllProducts();
  return category ? all.filter((p) => p.category === category) : all;
}

export async function fetchProduct(id) {
  if (!productRequests.has(id)) {
    const request = fetch(`${API}/getProduct?id=${encodeURIComponent(id)}`)
      .then((res) => {
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(res.statusText);
        return res.json();
      })
      .catch((error) => {
        productRequests.delete(id);
        throw error;
      });
    productRequests.set(id, request);
  }
  return productRequests.get(id);
}

export async function submitOrder(data) {
  const res = await fetch(`${API}/createOrder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function addOrUpdateProduct(product) {
  const { auth } = await import('./firebase.js');
  if (!auth.currentUser) throw new Error('Не авторизован');
  const token = await auth.currentUser.getIdToken();
  const res = await fetch(`${API}/addOrUpdateProduct`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(product),
  });
  if (!res.ok) throw new Error(await res.text());
  const result = await res.json();
  productsRequest = undefined;
  productRequests.clear();
  return result;
}
