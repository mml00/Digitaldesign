import { Nav, Hero, Trailer, Formats, Posters } from "./components/sections.jsx";
import Interlude, { INTERLUDES } from "./components/Interlude.jsx";
import Tracks, { Footer } from "./components/Tracks.jsx";
import Lightbox from "./components/Lightbox.jsx";

export default function App() {
  return (
    <>
      <Nav />
      <Hero />
      <Interlude data={INTERLUDES[0]} />
      <Trailer />
      <Interlude data={INTERLUDES[1]} />
      <Formats />
      <Interlude data={INTERLUDES[2]} />
      <Posters />
      <Interlude data={INTERLUDES[3]} />
      <Tracks />
      <Footer />
      <Lightbox />
    </>
  );
}
