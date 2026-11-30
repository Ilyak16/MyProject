/* ================================================================
   Задача 7.1: Точка входа приложения
   Vue 3 + Pinia + Vue Router + Axios
   ================================================================ */

import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { registerServiceWorker } from './pwa/registerServiceWorker';
import './style.css';

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);

app.mount('#app');

// Регистрация Service Worker (Задача 11.2)
registerServiceWorker();
