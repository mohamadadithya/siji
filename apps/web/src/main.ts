import { mount } from 'svelte';
import App from './App.svelte';
import './global.css';
import { hostPath } from './lib/routes';
import Host from './screens/Host.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('Elemen #app tidak ditemukan');

export default mount(location.pathname === hostPath ? Host : App, { target });
