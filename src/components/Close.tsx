import { PHONE_DISPLAY, PHONE_HREF } from '../data';
import { scrollTo } from '../lib/motion';
import { Tear, useScene } from './shared';

export default function Close() {
  const ref = useScene<HTMLElement>('close');
  return (
    <section id="close" ref={ref} className="close">
      <Tear fill="#C7431A" seed={34} />
      <div className="close-front">
        <h2>Come hungry</h2>
        <p>Kitchen open till eleven, seven days.</p>
        <a className="close-call" href={PHONE_HREF}>Call the pass <b>{PHONE_DISPLAY}</b></a>
      </div>
      <img className="close-flat gl-off" src="/pizza.webp" alt="" />
      <footer>
        <span>CraveHub</span>
        <span>All prices in US dollars</span>
        <a href="#hero" onClick={(e) => { e.preventDefault(); scrollTo('#hero'); }}>Back to the top</a>
      </footer>
    </section>
  );
}
