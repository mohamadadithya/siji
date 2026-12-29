import { mount } from 'svelte';
import App from './App.svelte';
import './global.css';

const target = document.getElementById('app');
if (!target) throw new Error('Elemen #app tidak ditemukan');

export default mount(App, { target });
