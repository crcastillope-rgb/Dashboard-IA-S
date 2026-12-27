import { render } from 'preact';
import './estilos/base.css';
import './estilos/armazon.css';
import './estilos/piezas.css';
import './estilos/graficos.css';
import './estilos/vistas.css';
import './estilos/imprimir.css';
import { iniciarEstado } from './estado.ts';
import { App } from './App.tsx';

iniciarEstado();
const raiz = document.getElementById('app')!;
raiz.textContent = '';
render(<App />, raiz);
