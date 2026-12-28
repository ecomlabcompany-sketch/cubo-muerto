import './style.css';
import { Screen } from './core/screen';
import { attachDebug } from './debug/panel';
import { serve } from './render/workshop';
import { App } from './ui/app';

if (typeof document === 'undefined') serve(); // sin página: es uno de los hilos que dibujan
else {
  const app = new App(new Screen(document.getElementById('game') as HTMLCanvasElement));

  // El modo depuración viaja en el mismo archivo, pero solo se crea si la dirección lo pide.
  if (new URLSearchParams(location.search).get('debug') === '1') attachDebug(app);

  app.loop.start();
}
