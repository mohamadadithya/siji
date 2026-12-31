import { mount } from 'svelte';
import '../global.css';
import TowerTrial from './TowerTrial.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('Element #app not found');

export default mount(TowerTrial, { target });
