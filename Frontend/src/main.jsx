// src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from './store/store';
import App from './App';
import './index.css';

// Capture JWT token from OAuth redirect hash (#token=...) for cross-origin deployments
if (window.location.hash.startsWith('#token=')) {
    const oauthToken = decodeURIComponent(window.location.hash.slice('#token='.length));
    if (oauthToken) {
        localStorage.setItem('auth_token', oauthToken);
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

// Attach Bearer token to API requests when third-party cookies are blocked cross-origin
const originalFetch = window.fetch.bind(window);
const apiOrigin = import.meta.env.VITE_API_URL || '';
window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    const isApiCall = url.startsWith('/api/') || (apiOrigin && url.startsWith(apiOrigin));
    const isAdminOrManager = url.includes('/api/v1/admin') || url.includes('/api/v1/manager');
    const token = localStorage.getItem(isAdminOrManager ? 'admin_token' : 'auth_token');
    if (isApiCall && token) {
        const headers = new Headers(init.headers || (typeof input !== 'string' ? input.headers : undefined));
        if (!headers.has('Authorization')) {
            headers.set('Authorization', `Bearer ${token}`);
        }
        return originalFetch(input, { ...init, headers });
    }
    return originalFetch(input, init);
};

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <Provider store={store}>
            <PersistGate loading={<div className="min-h-screen flex items-center justify-center">Loading...</div>} persistor={persistor}>
                <BrowserRouter>
                    <App />
                </BrowserRouter>
            </PersistGate>
        </Provider>
    </React.StrictMode>
);