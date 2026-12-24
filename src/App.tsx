import { useCallback, useEffect, useState } from 'react';
import Nav from './components/Nav';
import StageCanvas from './components/StageCanvas';
import Hero from './components/Hero';
import Slice from './components/Slice';
import Double from './components/Double';
import Room from './components/Room';
import Menu from './components/Menu';
import Close from './components/Close';
import Ticket from './components/Ticket';
import { startLoop } from './lib/motion';

export default function App() {
  const [ticketOpen, setTicketOpen] = useState(false);
  const close = useCallback(() => setTicketOpen(false), []);
  useEffect(startLoop, []);

  return (
    <>
      <div id="svh-probe" aria-hidden="true" />
      <a className="skip" href="#menu">Skip to the menu</a>
      <Nav onOrder={() => setTicketOpen(true)} />
      <StageCanvas />
      <main>
        <Hero />
        <Slice />
        <Double />
        <Room />
        <Menu />
        <Close />
      </main>
      <Ticket open={ticketOpen} onClose={close} />
    </>
  );
}
