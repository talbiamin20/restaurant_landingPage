import Hero from './components/Hero';
import Fresh from './components/Fresh';
import Gallery from './components/Gallery';
import Menu from './components/Menu';

export default function App() {
  return (
    <>
      <Hero />
      <Fresh />
      {/* Between the plates and the menu, on the ink Fresh's ticker ends on:
          you see the room, then you order. */}
      <Gallery />
      <Menu />
    </>
  );
}
