import * as ElementPlusIcons from '@element-plus/icons-vue';
import ElementPlus from 'element-plus';
import idLocale from 'element-plus/es/locale/lang/id';
import 'element-plus/dist/index.css';
import { createPinia } from 'pinia';
import { createApp } from 'vue';

import App from './App.vue';
import router from './router';
import './styles/main.scss';

// Bootstrap aplikasi CMS: Pinia, Router, Element Plus (locale Indonesia) & ikon global
// Hilangkan kata "Tahun" di header date picker ("2026 Tahun" -> "2026")
const id = { ...idLocale, el: { ...idLocale.el, datepicker: { ...idLocale.el.datepicker, year: '' } } };

const app = createApp(App);
for (const [name, comp] of Object.entries(ElementPlusIcons)) app.component(name, comp);
app.use(createPinia()).use(router).use(ElementPlus, { locale: id }).mount('#app');
