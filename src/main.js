import * as ElementPlusIcons from '@element-plus/icons-vue';
import ElementPlus from 'element-plus';
import id from 'element-plus/es/locale/lang/id';
import 'element-plus/dist/index.css';
import { createPinia } from 'pinia';
import { createApp } from 'vue';

import App from './App.vue';
import router from './router';
import './styles/main.scss';

// Bootstrap aplikasi CMS: Pinia, Router, Element Plus (locale Indonesia) & ikon global
const app = createApp(App);
for (const [name, comp] of Object.entries(ElementPlusIcons)) app.component(name, comp);
app.use(createPinia()).use(router).use(ElementPlus, { locale: id }).mount('#app');
